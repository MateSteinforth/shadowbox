import {
  TE_MIDI_ID_0,
  TE_SYSEX_FILE,
  TE_SYSEX_FILE_DELETE,
  TE_SYSEX_FILE_GET,
  TE_SYSEX_FILE_INIT,
  TE_SYSEX_FILE_LIST,
  TE_SYSEX_FILE_METADATA,
  TE_SYSEX_FILE_METADATA_SET,
  TE_SYSEX_FILE_PUT,
  TE_SYSEX_GREET,
} from './constants';
import { binToString, unpackInPlace } from './utils';

const MAX_BYTES = 96;

export function toHex(data: Uint8Array) {
  const text = Array.from(data.subarray(0, MAX_BYTES), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join(' ');
  return data.length > MAX_BYTES ? `${text} ... (${data.length} bytes)` : text;
}

function readText(data: Uint8Array) {
  return new TextDecoder().decode(data).split('\0')[0];
}

export function describeRequest(command: number, data: Uint8Array) {
  if (command === TE_SYSEX_GREET) {
    return { text: 'greet', page: null };
  }
  if (command !== TE_SYSEX_FILE) {
    return { text: `command ${command}`, page: null };
  }

  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const isData = data[1] === 1;
  switch (data[0]) {
    case TE_SYSEX_FILE_INIT:
      return { text: `init, flags ${data[1]}`, page: null };
    case TE_SYSEX_FILE_LIST:
      return { text: `list ${view.getUint16(3)}, page ${view.getUint16(1)}`, page: null };
    case TE_SYSEX_FILE_GET:
      return isData
        ? { text: 'read', page: view.getUint16(2) }
        : { text: `open ${view.getUint16(2)} for reading`, page: null };
    case TE_SYSEX_FILE_PUT:
      if (isData && data.length === 4) {
        return { text: 'finish writing', page: null };
      }
      return isData
        ? { text: 'write', page: view.getUint16(2) }
        : {
            text: `open ${view.getUint16(3)} for writing, ${view.getUint32(7)} bytes`,
            page: null,
          };
    case TE_SYSEX_FILE_DELETE:
      return { text: `delete ${view.getUint16(1)}`, page: null };
    case TE_SYSEX_FILE_METADATA:
      return data[1] === TE_SYSEX_FILE_METADATA_SET
        ? { text: `set ${view.getUint16(2)} ${readText(data.subarray(4))}`, page: null }
        : {
            text: `get ${view.getUint16(2)} ${readText(data.subarray(6))}`.trim(),
            page: null,
          };
    default:
      return { text: `file command ${data[0]}`, page: null };
  }
}

export function describeEvent(data: Uint8Array) {
  if (data[1] !== TE_MIDI_ID_0 || data[8] !== TE_SYSEX_FILE) {
    return toHex(data);
  }
  const text = binToString(unpackInPlace(data.slice(9, -1)));
  const json = text.match(/\{.*\}/)?.[0];
  return json ?? toHex(data);
}
