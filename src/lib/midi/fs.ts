import {
  TE_SYSEX_FILE,
  TE_SYSEX_FILE_FILE_TYPE_FILE,
  TE_SYSEX_FILE_INIT_FLAG_WRITE,
  TE_SYSEX_FILE_PUT_FLAGS_PROJECT,
  TE_SYSEX_FILE_PUT_FLAGS_SOUND,
} from './constants';
import { sendSysexToDevice } from './device';
import {
  buildSysExDeleteFileRequest,
  buildSysExFileGetMetadataRequest,
  buildSysExFileInitRequest,
  buildSysExFileListRequest,
  buildSysExFileSetMetadataRequest,
  buildSysExGetFileDataRequest,
  buildSysExGetFileInitRequest,
  buildSysExPutFileDataRequest,
  buildSysExPutFileInitRequest,
  parseGetMetadataResponse,
  parseSysExFileListResponse,
  parseSysExGetFileDataResponse,
  parseSysexGetFileInitResponse,
} from './fsSysex';
import { noteTransfer } from './transferRest';
import { TEFile, TEFileNode, TESoundMetadata } from './types';
import { crc32, sanitizeBrokenJson } from './utils';

const MAX_RESPONSE_LENGTH = 4 * 1024 * 1024;
const DEFAULT_DEVICE_CHUNK_SIZE = 512;
const WRITE_TIMEOUT_MS = 20_000;
const PUT_FRAME_OVERHEAD = 18;

const RELIST_MS = 60_000;

let lastListedAt = Number.NEGATIVE_INFINITY;
const soundMetadataCache = new Map<number, { fileSize: number; meta: TESoundMetadata }>();
const fileNodesCache: Record<string, TEFileNode> = {};

export async function getFile(
  nodeId: number,
  progressCallback?: (bytesRead: number, totalBytes: number) => void,
): Promise<TEFile> {
  const offset = 0;
  const options = null;
  const chunks = [];
  let bytesRead = 0;
  let pageIndex = 0;

  const initResponseRaw = await sendSysexToDevice(
    TE_SYSEX_FILE,
    buildSysExGetFileInitRequest(nodeId, offset, options),
  );

  noteTransfer();

  if (!initResponseRaw) {
    throw new Error('Failed to get file init response from device');
  }

  const initResponse = parseSysexGetFileInitResponse(initResponseRaw.rawData);
  const totalRemaining = initResponse.fileSize - offset;

  while (bytesRead < totalRemaining) {
    const chunkResponseRaw = await sendSysexToDevice(
      TE_SYSEX_FILE,
      buildSysExGetFileDataRequest(pageIndex),
    );
    noteTransfer();

    if (!chunkResponseRaw) {
      throw new Error('Failed to get file data response from device');
    }

    const chunkResponse = parseSysExGetFileDataResponse(chunkResponseRaw.rawData);
    if (chunkResponse.page !== pageIndex) {
      throw new Error(`Unexpected page number ${chunkResponse.page}, expected ${pageIndex}`);
    }

    if (chunkResponse.data.byteLength === 0) {
      break;
    }

    chunks.push(chunkResponse.data);

    bytesRead += chunkResponse.data.byteLength;
    progressCallback?.(bytesRead, totalRemaining);
    pageIndex = chunkResponse.nextPage;
  }

  if (bytesRead < totalRemaining) {
    throw new Error(`Incomplete file: got ${bytesRead} of ${totalRemaining} bytes`);
  }

  const length = chunks.reduce((acc, buf) => acc + buf.length, 0);
  const combined = new Uint8Array(length);
  let bufOffset = 0;

  for (const buf of chunks) {
    combined.set(buf, bufOffset);
    bufOffset += buf.length;
  }

  return {
    name: initResponse.fileName,
    size: initResponse.fileSize,
    data: combined,
    crc32: crc32(combined),
  };
}

export async function getFileList(): Promise<TEFileNode[]> {
  await sendSysexToDevice(TE_SYSEX_FILE, buildSysExFileInitRequest(4 * 1024 * 1024, 0));

  const list = await getFileListInternal();
  lastListedAt = performance.now();
  return list;
}

async function getFileListInternal(
  nodeId: number = 0,
  filesList: TEFileNode[] = [],
  path = '/',
): Promise<TEFileNode[]> {
  let page = 0;

  while (true) {
    const fileListResponse = await sendSysexToDevice(
      TE_SYSEX_FILE,
      buildSysExFileListRequest(page, nodeId),
    );

    if (!fileListResponse || !fileListResponse.rawData || fileListResponse.rawData.length < 2) {
      break;
    }

    const pageNumber = ((fileListResponse.rawData[0] << 8) | fileListResponse.rawData[1]) & 0xffff;
    if (pageNumber !== page) {
      throw new Error(`Unexpected page ${pageNumber}, expected ${page}`);
    }

    page += 1;

    const payload = fileListResponse?.rawData.slice(2);
    const list = parseSysExFileListResponse(payload);
    if (list.length === 0) {
      break;
    }

    for (const entry of list) {
      const filePath = path === '/' ? `${path}${entry.fileName}` : `${path}/${entry.fileName}`;
      const fileType = entry.flags & TE_SYSEX_FILE_FILE_TYPE_FILE ? 'file' : 'folder';

      const item = {
        ...entry,
        fileName: filePath,
        fileType,
      } as const;

      fileNodesCache[filePath] = item;
      filesList.push(item);

      if (fileType === 'folder' && path !== '/projects') {
        await getFileListInternal(entry.nodeId, filesList, filePath);
      }
    }
  }

  return filesList;
}

export async function getFileMetadata<T extends Record<string, any>>(
  nodeId: number,
  pages: string[] | null = null,
) {
  const result: T = {} as T;

  for (const pageSelector of pages || [null]) {
    let metadataStr = '';
    let page = 0;

    while (true) {
      const response = await sendSysexToDevice(
        TE_SYSEX_FILE,
        buildSysExFileGetMetadataRequest(nodeId, page, pageSelector),
      );

      if (!response || response?.rawData.byteLength <= 2) {
        break;
      }

      const parsed = parseGetMetadataResponse(response.rawData);
      if (parsed.page !== page) {
        throw new Error(`unexpected page ${parsed.page}, expected ${page}`);
      }

      page += 1;
      metadataStr += parsed.metadata;

      if (response.rawData.slice(-1)[0] === 0) {
        break;
      }
    }

    try {
      Object.assign(result, JSON.parse(sanitizeBrokenJson(metadataStr)));
    } catch (err) {
      throw new Error(`Could not parse ${metadataStr}: ${(err as Error).message}`);
    }
  }
  return result;
}

export async function getSoundMetadata({ nodeId, fileSize }: TEFileNode) {
  const cached = soundMetadataCache.get(nodeId);
  if (cached?.fileSize === fileSize) {
    return cached.meta;
  }
  const meta = await getFileMetadata<TESoundMetadata>(nodeId);
  soundMetadataCache.set(nodeId, { fileSize, meta });
  return meta;
}

export function forgetSoundMetadata() {
  soundMetadataCache.clear();
}

export async function getFileNodeByPath(path: string) {
  if (fileNodesCache[path]) {
    return fileNodesCache[path];
  }

  if (performance.now() - lastListedAt < RELIST_MS) {
    return null;
  }

  const filesList = await getFileList();

  return filesList.find((file) => file.fileName === path) || null;
}

export async function listSoundNodes() {
  const getSounds = () =>
    Object.values(fileNodesCache).filter((node) => /^\/sounds\/\d{3}\.pcm$/.test(node.fileName));

  if (getSounds().length === 0) {
    await getFileList();
  }

  return getSounds().sort((a, b) => a.fileName.localeCompare(b.fileName));
}

export function resetFileCache() {
  forgetSoundMetadata();
  lastListedAt = Number.NEGATIVE_INFINITY;
  for (const key in fileNodesCache) {
    delete fileNodesCache[key];
  }
}

async function initFileWriteSession() {
  const response = await sendSysexToDevice(
    TE_SYSEX_FILE,
    buildSysExFileInitRequest(MAX_RESPONSE_LENGTH, TE_SYSEX_FILE_INIT_FLAG_WRITE),
  );

  if (!response || response.rawData.length < 5) {
    return DEFAULT_DEVICE_CHUNK_SIZE;
  }

  const { rawData } = response;
  const view = new DataView(rawData.buffer, rawData.byteOffset, rawData.byteLength);

  return view.getUint32(1) || DEFAULT_DEVICE_CHUNK_SIZE;
}

export function getPutPageSize(deviceChunkSize: number) {
  const available = deviceChunkSize - PUT_FRAME_OVERHEAD;

  if (available < 8) {
    throw new Error(`Unsupported device chunk size ${deviceChunkSize}`);
  }

  return available - Math.floor(available / 8);
}

async function putFile(
  nodeId: number,
  parentId: number,
  flags: number,
  fileName: string,
  data: Uint8Array,
  onPage: (bytesWritten: number) => void,
) {
  const pageSize = getPutPageSize(await initFileWriteSession());

  const response = await sendSysexToDevice(
    TE_SYSEX_FILE,
    buildSysExPutFileInitRequest(nodeId, parentId, flags, data.length, fileName),
    WRITE_TIMEOUT_MS,
  );

  noteTransfer();
  onPage(0);

  if (response && response.rawData.length >= 2) {
    const returnedId = (response.rawData[0] << 8) | response.rawData[1];
    if (returnedId !== nodeId) {
      throw new Error(`Device opened file ${returnedId} for writing, expected ${nodeId}`);
    }
  }

  let page = 0;

  for (let offset = 0; offset < data.length; offset += pageSize) {
    await sendSysexToDevice(
      TE_SYSEX_FILE,
      buildSysExPutFileDataRequest(page, data.subarray(offset, offset + pageSize)),
      WRITE_TIMEOUT_MS,
    );
    noteTransfer();
    onPage(Math.min(data.length, offset + pageSize));
    page += 1;
  }

  await sendSysexToDevice(
    TE_SYSEX_FILE,
    buildSysExPutFileDataRequest(page, new Uint8Array()),
    WRITE_TIMEOUT_MS,
  );
  onPage(data.length);
  await initFileWriteSession();
  noteTransfer();
}

export function putProjectArchive(
  nodeId: number,
  parentId: number,
  fileName: string,
  data: Uint8Array,
  assertHealthy: () => void = () => {},
) {
  return putFile(nodeId, parentId, TE_SYSEX_FILE_PUT_FLAGS_PROJECT, fileName, data, assertHealthy);
}

function getSoundPath(slot: number) {
  return `/sounds/${String(slot).padStart(3, '0')}.pcm`;
}

export async function refreshSoundNodes() {
  const folder = await getFileNodeByPath('/sounds');
  if (!folder) {
    throw new Error('The sample storage was not found on the device.');
  }

  for (const path in fileNodesCache) {
    if (path.startsWith('/sounds/')) {
      delete fileNodesCache[path];
    }
  }
  await sendSysexToDevice(TE_SYSEX_FILE, buildSysExFileInitRequest(MAX_RESPONSE_LENGTH, 0));
  await getFileListInternal(folder.nodeId, [], '/sounds');

  return listSoundNodes();
}

export async function setSoundMetadata(slot: number, metadata: Record<string, string | number>) {
  soundMetadataCache.delete(slot);
  await sendSysexToDevice(TE_SYSEX_FILE, buildSysExFileSetMetadataRequest(slot, metadata));
}

export async function putSound(
  slot: number,
  data: Uint8Array,
  metadata: Record<string, string | number>,
  onPage: (bytesWritten: number) => void,
) {
  const folder = await getFileNodeByPath('/sounds');
  if (!folder) {
    throw new Error('The sample storage was not found on the device.');
  }

  soundMetadataCache.delete(slot);
  const fileName = `${String(slot).padStart(3, '0')}.pcm`;
  await putFile(slot, folder.nodeId, TE_SYSEX_FILE_PUT_FLAGS_SOUND, fileName, data, onPage);
  await setSoundMetadata(slot, metadata);
}

export async function deleteSound(slot: number) {
  soundMetadataCache.delete(slot);
  await initFileWriteSession();
  await sendSysexToDevice(TE_SYSEX_FILE, buildSysExDeleteFileRequest(slot), WRITE_TIMEOUT_MS);
  delete fileNodesCache[getSoundPath(slot)];
}

export async function getActiveNode(nodeId: number) {
  const { active } = await getFileMetadata<{ active?: number }>(nodeId, ['active']);

  return active ?? null;
}

export async function setActiveNode(nodeId: number, activeNodeId: number) {
  await sendSysexToDevice(
    TE_SYSEX_FILE,
    buildSysExFileSetMetadataRequest(nodeId, { active: activeNodeId }),
    WRITE_TIMEOUT_MS,
  );

  const active = await getActiveNode(nodeId);
  if (active !== activeNodeId) {
    throw new Error(
      `Device did not change its selection (active ${active}, expected ${activeNodeId})`,
    );
  }
}
