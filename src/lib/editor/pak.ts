import JSZip from 'jszip';
import { SKU_EP133 } from '~/lib/constants';
import { extractPcmFromWav, parseWavMetadata } from '~/lib/exporters/utils';
import { loadEditorBase } from './doc';
import { MAX_SLOT, MAX_STORAGE_BYTES } from './kit';

export type PakProject = {
  projectId: number;
  data: Uint8Array;
};

export type PakSound = {
  slot: number;
  name: string;
  pcm: Uint8Array;
  channels: number;
  sampleRate: number;
  settings: Record<string, string | number>;
};

export type Pak = {
  projects: PakProject[];
  sounds: PakSound[];
  createdAt: string | null;
};

const HEADER_SIZE = 12;
const SMPL_SIZE = 36;
const PROJECT_NAME = /^\/?projects\/P(\d{2})\.tar$/;
const SOUND_NAME = /^\/?sounds\/(\d{3}) (.*)\.wav$/i;
const SETTING_NAME = /^(sound|envelope|time|sample)\.[a-z]+$/;

function createChunk(id: string, data: Uint8Array) {
  const chunk = new Uint8Array(8 + data.length + (data.length % 2));
  chunk.set(new TextEncoder().encode(id));
  new DataView(chunk.buffer).setUint32(4, data.length, true);
  chunk.set(data, 8);
  return chunk;
}

export function getSoundSettings(meta: Record<string, unknown>) {
  const settings: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (
      SETTING_NAME.test(key) &&
      (typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value)))
    ) {
      settings[key] = value;
    }
  }
  return settings;
}

function createWav({ pcm, channels, sampleRate, settings }: PakSound) {
  const format = new DataView(new ArrayBuffer(16));
  format.setUint16(0, 1, true);
  format.setUint16(2, channels, true);
  format.setUint32(4, sampleRate, true);
  format.setUint32(8, sampleRate * channels * 2, true);
  format.setUint16(12, channels * 2, true);
  format.setUint16(14, 16, true);

  const sampler = new DataView(new ArrayBuffer(SMPL_SIZE));
  sampler.setUint32(12, Number(settings['sound.rootnote'] ?? 60), true);

  const encoder = new TextEncoder();
  const info = createChunk('TNGE', encoder.encode(`${JSON.stringify(settings)}\0`));
  const list = new Uint8Array(4 + info.length);
  list.set(encoder.encode('INFO'));
  list.set(info, 4);

  const chunks = [
    createChunk('fmt ', new Uint8Array(format.buffer)),
    createChunk('smpl', new Uint8Array(sampler.buffer)),
    createChunk('LIST', list),
    createChunk('data', pcm),
  ];
  const size = chunks.reduce((sum, chunk) => sum + chunk.length, HEADER_SIZE);
  const result = new Uint8Array(size);
  result.set(encoder.encode('RIFF'));
  new DataView(result.buffer).setUint32(4, size - 8, true);
  result.set(encoder.encode('WAVE'), 8);
  let offset = HEADER_SIZE;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

export async function createPak(
  projects: PakProject[],
  sounds: PakSound[],
  deviceVersion: string,
  onProgress: (percent: number) => void,
) {
  const zip = new JSZip();
  const options = { createFolders: false };

  for (const { projectId, data } of projects) {
    zip.file(`/projects/P${String(projectId).padStart(2, '0')}.tar`, data, options);
  }
  for (const sound of sounds) {
    const slot = String(sound.slot).padStart(3, '0');
    const name = sound.name.replace(/[/\\]/g, '_').trim() || 'sample';
    zip.file(`/sounds/${slot} ${name}.wav`, createWav(sound), options);
  }
  const meta = {
    info: 'teenage engineering - pak file',
    pak_version: 1,
    pak_type: 'user',
    pak_release: '1.2.0',
    device_name: 'EP-133',
    device_sku: SKU_EP133,
    device_version: deviceVersion,
    generated_at: new Date().toISOString(),
    author: 'computer',
  };
  zip.file('/meta.json', JSON.stringify(meta, null, 2), options);

  return zip.generateAsync(
    { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 1 } },
    ({ percent }) => onProgress(percent),
  );
}

function readSound(slot: number, name: string, wav: Uint8Array): PakSound {
  const meta = parseWavMetadata(wav);
  const pcm = extractPcmFromWav(wav);
  if (
    meta.format !== 's16' ||
    meta.channels < 1 ||
    meta.channels > 2 ||
    meta.samplerate < 1 ||
    pcm.length === 0 ||
    pcm.length % (meta.channels * 2) !== 0
  ) {
    throw new Error(`Sample ${slot} (${name}) has a format that cannot be restored.`);
  }
  return {
    slot,
    name,
    pcm,
    channels: meta.channels,
    sampleRate: meta.samplerate,
    settings: getSoundSettings(meta.teMeta ?? { 'sound.rootnote': meta.rootNote }),
  };
}

export async function readPak(file: File): Promise<Pak> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer());
  } catch {
    throw new Error('This is not a valid .pak file.');
  }

  const metaFile = zip.file('/meta.json') ?? zip.file('meta.json');
  const meta = metaFile ? JSON.parse(await metaFile.async('text')) : null;
  if (meta?.device_sku !== SKU_EP133 && meta?.base_sku !== SKU_EP133) {
    throw new Error('This backup was not made with an EP-133.');
  }

  const projects: PakProject[] = [];
  const sounds: PakSound[] = [];
  for (const entry of Object.values(zip.files)) {
    const project = entry.name.match(PROJECT_NAME);
    const sound = entry.name.match(SOUND_NAME);
    if (project) {
      const projectId = Number(project[1]);
      const data = await entry.async('uint8array');
      if (projectId < 1 || projectId > 9 || loadEditorBase(data).archive.entries.length === 0) {
        throw new Error(`Project ${projectId} in this file cannot be restored.`);
      }
      projects.push({ projectId, data });
    } else if (sound) {
      const slot = Number(sound[1]);
      if (slot < 1 || slot > MAX_SLOT || sounds.some((other) => other.slot === slot)) {
        throw new Error(`Sample slot ${slot} in this file is invalid.`);
      }
      sounds.push(readSound(slot, sound[2], await entry.async('uint8array')));
    }
  }

  if (projects.length === 0 && sounds.length === 0) {
    throw new Error('This file contains no projects or samples.');
  }
  if (sounds.reduce((sum, { pcm }) => sum + pcm.length, 0) > MAX_STORAGE_BYTES) {
    throw new Error('The samples in this file do not fit on the device.');
  }

  return {
    projects: projects.sort((a, b) => a.projectId - b.projectId),
    sounds: sounds.sort((a, b) => a.slot - b.slot),
    createdAt: typeof meta?.generated_at === 'string' ? meta.generated_at : null,
  };
}
