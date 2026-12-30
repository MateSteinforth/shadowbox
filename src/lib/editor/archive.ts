const BLOCK = 512;
const NAME_SIZE = 100;
const MODE_OFFSET = 100;
const SIZE_OFFSET = 124;
const SIZE_LENGTH = 12;
const CHECKSUM_OFFSET = 148;
const CHECKSUM_LENGTH = 8;
const TYPE_OFFSET = 156;

export type ArchiveEntry = {
  name: string;
  isFile: boolean;
  header: Uint8Array;
  body: Uint8Array;
  size: number;
};

export type Archive = {
  entries: ArchiveEntry[];
  tail: Uint8Array;
};

function readText(bytes: Uint8Array, offset: number, length: number) {
  let text = '';
  for (let i = offset; i < offset + length && bytes[i] !== 0; i++) {
    text += String.fromCharCode(bytes[i]);
  }
  return text;
}

function writeText(bytes: Uint8Array, offset: number, text: string) {
  for (let i = 0; i < text.length; i++) {
    bytes[offset + i] = text.charCodeAt(i);
  }
}

function paddedSize(size: number) {
  return Math.ceil(size / BLOCK) * BLOCK;
}

function formatLike(value: number, original: string) {
  const octal = value.toString(8);
  const digits = original.trim();
  return digits.startsWith('0') ? octal.padStart(digits.length, '0') : octal;
}

function computeChecksum(header: Uint8Array) {
  return header.reduce(
    (sum, byte, index) =>
      sum + (index >= CHECKSUM_OFFSET && index < CHECKSUM_OFFSET + CHECKSUM_LENGTH ? 32 : byte),
    0,
  );
}

export function parseArchive(source: Uint8Array): Archive {
  const entries: ArchiveEntry[] = [];
  let offset = 0;

  while (offset + BLOCK <= source.length) {
    const header = source.slice(offset, offset + BLOCK);
    if (header.every((byte) => byte === 0)) {
      break;
    }

    const checksum = parseInt(readText(header, CHECKSUM_OFFSET, CHECKSUM_LENGTH).trim(), 8);
    if (checksum !== computeChecksum(header)) {
      throw new Error('The project archive is damaged (checksum).');
    }

    const size = parseInt(readText(header, SIZE_OFFSET, SIZE_LENGTH).trim() || '0', 8);
    const bodyStart = offset + BLOCK;
    const bodyEnd = bodyStart + paddedSize(size);
    if (bodyEnd > source.length) {
      throw new Error('The project archive is damaged (truncated).');
    }

    entries.push({
      name: readText(header, 0, NAME_SIZE),
      isFile: header[TYPE_OFFSET] === 0 || header[TYPE_OFFSET] === 48,
      header,
      body: source.slice(bodyStart, bodyEnd),
      size,
    });
    offset = bodyEnd;
  }

  return { entries, tail: source.slice(offset) };
}

export function serializeArchive({ entries, tail }: Archive) {
  const length = entries.reduce((sum, e) => sum + e.header.length + e.body.length, tail.length);
  const result = new Uint8Array(length);
  let offset = 0;

  for (const entry of entries) {
    result.set(entry.header, offset);
    offset += entry.header.length;
    result.set(entry.body, offset);
    offset += entry.body.length;
  }
  result.set(tail, offset);

  return result;
}

export function getEntryData(entry: ArchiveEntry) {
  return entry.body.slice(0, entry.size);
}

function buildEntry(template: ArchiveEntry, name: string, data: Uint8Array): ArchiveEntry {
  const header = template.header.slice();
  const originalSize = readText(header, SIZE_OFFSET, SIZE_LENGTH);
  const originalChecksum = readText(header, CHECKSUM_OFFSET, CHECKSUM_LENGTH);

  if (name !== template.name) {
    header.fill(0, 0, NAME_SIZE);
    writeText(header, 0, name);
  }

  header.fill(0, SIZE_OFFSET, SIZE_OFFSET + SIZE_LENGTH);
  writeText(header, SIZE_OFFSET, formatLike(data.length, originalSize));

  const checksum = formatLike(computeChecksum(header), originalChecksum);
  header.fill(32, CHECKSUM_OFFSET, CHECKSUM_OFFSET + CHECKSUM_LENGTH);
  writeText(header, CHECKSUM_OFFSET, checksum);
  header[CHECKSUM_OFFSET + checksum.length] = 0;

  const body = new Uint8Array(paddedSize(data.length));
  body.set(data);

  return { name, isFile: true, header, body, size: data.length };
}

function createEntry(name: string, data: Uint8Array, isFile: boolean): ArchiveEntry {
  const header = new Uint8Array(BLOCK);
  writeText(header, 0, name);
  writeText(header, MODE_OFFSET, isFile ? '0000644' : '0000755');
  if (data.length > 0) {
    writeText(header, SIZE_OFFSET, data.length.toString(8));
  }
  header.fill(32, CHECKSUM_OFFSET, CHECKSUM_OFFSET + CHECKSUM_LENGTH);
  header[TYPE_OFFSET] = isFile ? 48 : 53;
  const checksum = computeChecksum(header).toString(8);
  writeText(header, CHECKSUM_OFFSET, checksum);
  header[CHECKSUM_OFFSET + checksum.length] = 0;

  const body = new Uint8Array(paddedSize(data.length));
  body.set(data);
  return { name, isFile, header, body, size: data.length };
}

export function createFileEntry(name: string, data: Uint8Array) {
  return createEntry(name, data, true);
}

export function createFolderEntry(name: string) {
  return createEntry(name, new Uint8Array(), false);
}

export function replaceEntry(archive: Archive, name: string, data: Uint8Array): Archive {
  return {
    ...archive,
    entries: archive.entries.map((entry) =>
      entry.name === name ? buildEntry(entry, name, data) : entry,
    ),
  };
}

export function insertPatternEntry(archive: Archive, name: string, data: Uint8Array): Archive {
  const isPattern = (entry: ArchiveEntry) => entry.isFile && entry.name.startsWith('patterns/');
  const template = archive.entries.find(isPattern);
  if (!template) {
    throw new Error('The project has no patterns yet. Record one on the device first.');
  }

  const entries = [...archive.entries];
  const next = entries.findIndex((entry) => isPattern(entry) && entry.name > name);
  const position = next >= 0 ? next : entries.findLastIndex(isPattern) + 1;
  entries.splice(position, 0, buildEntry(template, name, data));

  return { ...archive, entries };
}
