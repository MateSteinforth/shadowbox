import { Group } from '~/types/types';
import { GROUPS } from '../constants';
import { withDevice } from '../editor/deviceLock';
import {
  MIDI_SYSEX_END,
  MIDI_SYSEX_START,
  MIDI_SYSEX_TE,
  TE_MIDI_ID_0,
  TE_MIDI_ID_1,
  TE_MIDI_ID_2,
  TE_SYSEX_FILE,
} from './constants';
import { getDeviceInputPort } from './device';
import { getActiveNode, setActiveNode } from './fs';
import { binToString, unpackInPlace } from './utils';

const PROJECTS_NODE = 2000;
const FIRST_PROJECT_NODE = 3000;
const PROJECT_NODE_SIZE = 1000;
const GROUP_NODE_SIZE = 100;
const FIRST_GROUP_OFFSET = 200;
const PROJECT_COUNT = 9;
const PAD_COUNT = 12;
const OWN_SELECTION_MS = 500;
const HEADER_LENGTH = 9;
const RESPONSE_FLAG_MASK = 0x60;
const RESPONSE_FLAG = 0x20;

export type DeviceCursor = {
  projectId: number;
  group: Group | null;
  pad: number | null;
};

export function parseCursorNode(nodeId: number): DeviceCursor | null {
  const projectIndex = Math.floor((nodeId - FIRST_PROJECT_NODE) / PROJECT_NODE_SIZE);
  if (projectIndex < 0 || projectIndex >= PROJECT_COUNT) {
    return null;
  }

  const projectId = projectIndex + 1;
  const offset = (nodeId - FIRST_PROJECT_NODE) % PROJECT_NODE_SIZE;
  if (offset === 0) {
    return { projectId, group: null, pad: null };
  }

  const group = GROUPS[Math.floor((offset - FIRST_GROUP_OFFSET) / GROUP_NODE_SIZE)];
  const pad = (offset % GROUP_NODE_SIZE) - 1;
  if (offset < FIRST_GROUP_OFFSET || !group || pad >= PAD_COUNT) {
    return null;
  }
  return { projectId, group: group.id, pad: pad < 0 ? null : pad };
}

function parseCursorMessage(data: Uint8Array) {
  const isFileMessage =
    data[0] === MIDI_SYSEX_START &&
    data[1] === TE_MIDI_ID_0 &&
    data[2] === TE_MIDI_ID_1 &&
    data[3] === TE_MIDI_ID_2 &&
    data[5] === MIDI_SYSEX_TE &&
    data[8] === TE_SYSEX_FILE &&
    data[data.length - 1] === MIDI_SYSEX_END;
  if (!isFileMessage || (data[6] & RESPONSE_FLAG_MASK) === RESPONSE_FLAG) {
    return null;
  }

  for (const start of [HEADER_LENGTH, HEADER_LENGTH + 1]) {
    const text = binToString(unpackInPlace(data.slice(start, -1)));
    const active = text.match(/"active"\s*:\s*(\d+)/);
    if (active) {
      return parseCursorNode(Number(active[1]));
    }
  }
  return null;
}

export function watchCursor(onChange: (cursor: DeviceCursor) => void) {
  const input = getDeviceInputPort();
  const handleMessage = ({ data }: MIDIMessageEvent) => {
    const cursor = data && parseCursorMessage(data);
    if (cursor) {
      onChange(cursor);
    }
  };
  input?.addEventListener('midimessage', handleMessage);

  return () => input?.removeEventListener('midimessage', handleMessage);
}

const selectedAt = new Map<Group, number>();
let wantedGroup: { projectId: number; group: Group } | null = null;

export function wasGroupJustSelected(group: Group) {
  const at = selectedAt.get(group);
  return !!wantedGroup || (at !== undefined && performance.now() - at < OWN_SELECTION_MS);
}

export async function selectGroupOnDevice(projectId: number, group: Group) {
  const isQueued = !!wantedGroup;
  wantedGroup = { projectId, group };
  if (isQueued) {
    return;
  }
  await withDevice(async () => {
    const wanted = wantedGroup;
    wantedGroup = null;
    if (!wanted) {
      return;
    }
    selectedAt.set(wanted.group, performance.now());
    const groupsNode =
      FIRST_PROJECT_NODE + (wanted.projectId - 1) * PROJECT_NODE_SIZE + GROUP_NODE_SIZE;
    const groupIndex = GROUPS.findIndex(({ id }) => id === wanted.group);
    await setActiveNode(groupsNode, groupsNode + (groupIndex + 1) * GROUP_NODE_SIZE);
    selectedAt.set(wanted.group, performance.now());
  });
}

export async function getSelectedNodes(projectNode: number) {
  const groupsNode = projectNode + GROUP_NODE_SIZE;
  const groupNode = await getActiveNode(groupsNode);
  const padNode = groupNode ? await getActiveNode(groupNode) : null;
  return { groupsNode, groupNode, padNode };
}

export async function restoreSelectedNodes({
  groupsNode,
  groupNode,
  padNode,
}: Awaited<ReturnType<typeof getSelectedNodes>>) {
  if (!groupNode) {
    return;
  }
  await setActiveNode(groupsNode, groupNode);
  if (padNode) {
    await setActiveNode(groupNode, padNode);
  }
}

export async function readCursor() {
  const projectNode = await getActiveNode(PROJECTS_NODE);
  const groupNode =
    projectNode === null ? null : await getActiveNode(projectNode + GROUP_NODE_SIZE);
  const padNode = groupNode === null ? null : await getActiveNode(groupNode);
  return padNode === null ? null : parseCursorNode(padNode);
}
