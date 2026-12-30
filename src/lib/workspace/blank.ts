import { GROUPS } from '~/lib/constants';
import {
  ArchiveEntry,
  createFileEntry,
  createFolderEntry,
  parseArchive,
  serializeArchive,
} from '~/lib/editor/archive';
import { getPadFileName } from '~/lib/editor/pads';
import { decodePattern, encodePattern, PatternDialect } from '~/lib/editor/patterns';
import { FADER_COUNT, FADER_DEFAULT } from '~/lib/editor/projectSettings';
import { SCENES_SIZE } from '~/lib/editor/scenes';

const PAD_COUNT = 12;
const PAD_SIZE = 27;
const SETTINGS_SIZE = 224;
const EFFECTS_SIZE = 160;
const TAIL_SIZE = 1024;
const DEFAULT_BPM = 120;
const HALF = 0.5;
const PATTERN_NAME = /^patterns\/([abcd])(\d{2})$/;

function createPad() {
  const data = new Uint8Array(PAD_SIZE);
  new DataView(data.buffer).setFloat32(12, DEFAULT_BPM, true);
  data[16] = 100;
  data[20] = 255;
  data[24] = 60;
  return data;
}

function createSettings() {
  const data = new Uint8Array(SETTINGS_SIZE);
  const view = new DataView(data.buffer);
  view.setFloat32(4, DEFAULT_BPM, true);
  for (let index = 0; index < GROUPS.length * FADER_COUNT; index++) {
    view.setFloat32(24 + index * 4, FADER_DEFAULT, true);
  }
  data[221] = 4;
  return data;
}

function createEffects() {
  const data = new Uint8Array(EFFECTS_SIZE);
  const view = new DataView(data.buffer);
  data[4] = 1;
  for (let offset = 8; offset < 144; offset += 4) {
    view.setFloat32(offset, HALF, true);
  }
  view.setFloat32(148, HALF, true);
  for (let index = 0; index < GROUPS.length; index++) {
    view.setUint16(152 + index * 2, index === 0 ? 0x0600 : 0x8000, true);
  }
  return data;
}

function createScenes() {
  const data = new Uint8Array(SCENES_SIZE);
  data.set([4, 4], 5);
  for (let scene = 0; scene < 99; scene++) {
    const pattern = scene === 0 ? 1 : 0;
    data.set([pattern, pattern, pattern, pattern, 4, 4], 7 + scene * 6);
  }
  data[604] = 1;
  data[612] = 1;
  data[613] = 1;
  return data;
}

export function completeProject(bytes: Uint8Array | null) {
  const archive = bytes ? parseArchive(bytes) : { entries: [], tail: new Uint8Array(TAIL_SIZE) };
  const existing = new Map(
    archive.entries.map((entry) => [entry.name.replace(/\/$/, ''), entry] as const),
  );
  const added: ArchiveEntry[] = [];
  const addFile = (name: string, data: Uint8Array) => {
    if (!existing.has(name)) {
      added.push(createFileEntry(name, data));
    }
  };
  const addFolder = (name: string) => {
    if (!existing.has(name)) {
      added.push(createFolderEntry(name));
    }
  };

  addFile('fx_settings', createEffects());
  addFolder('pads');
  for (const { id } of GROUPS) {
    addFolder(`pads/${id}`);
    for (let pad = 0; pad < PAD_COUNT; pad++) {
      addFile(getPadFileName(id, pad), createPad());
    }
  }
  addFolder('patterns');
  if (!existing.has('scenes')) {
    const pattern = archive.entries.find(({ name, isFile }) => isFile && PATTERN_NAME.test(name));
    const decoded = pattern && decodePattern(pattern.body.slice(0, pattern.size));
    const dialect: PatternDialect = decoded?.dialect ?? 'compact';
    for (const { id } of GROUPS) {
      addFile(`patterns/${id}01`, encodePattern({ dialect, bars: 1, events: [] }));
    }
    addFile('scenes', createScenes());
  }
  addFile('settings', createSettings());

  if (bytes && added.length === 0) {
    return bytes;
  }
  const entries = [...archive.entries, ...added].sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  return serializeArchive({ entries, tail: archive.tail });
}

export function isEmptyProject(bytes: Uint8Array) {
  return !parseArchive(bytes).entries.some(({ isFile }) => isFile);
}
