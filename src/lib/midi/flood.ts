import { logDevice } from '../deviceLog';
import { showToast } from '../toast';

const NOTE_ON = 0x90;
const WINDOW_MS = 1_000;
const MAX_NOTES = 250;
const QUIET_MS = 1_500;
const MAX_WAIT_MS = 6_000;
const POLL_MS = 200;
const MESSAGE_EVERY_MS = 20_000;
const MESSAGE =
  'The EP-133 gets its own notes sent back by another program, over and over, which can freeze it. In Ableton Live or your DAW, turn off the MIDI output to the EP-133 or close the program.';

let windowStart = Number.NEGATIVE_INFINITY;
let noteCount = 0;
let lastFloodAt = Number.NEGATIVE_INFINITY;
let lastMessageAt = Number.NEGATIVE_INFINITY;
let port: MIDIInput | null = null;

function handleMessage({ data }: MIDIMessageEvent) {
  if (!data || (data[0] & 0xf0) !== NOTE_ON || data[2] === 0) {
    return;
  }
  const now = performance.now();
  if (now - windowStart > WINDOW_MS) {
    windowStart = now;
    noteCount = 0;
  }
  noteCount += 1;
  if (noteCount < MAX_NOTES) {
    return;
  }
  lastFloodAt = now;
  if (now - lastMessageAt > MESSAGE_EVERY_MS) {
    lastMessageAt = now;
    logDevice(`note flood: ${noteCount} notes in ${Math.round(now - windowStart)} ms`);
    showToast(MESSAGE, 'error');
  }
}

export function watchForFlood(input: MIDIInput | null) {
  port?.removeEventListener('midimessage', handleMessage);
  port = input;
  lastFloodAt = Number.NEGATIVE_INFINITY;
  lastMessageAt = Number.NEGATIVE_INFINITY;
  port?.addEventListener('midimessage', handleMessage);
}

export async function waitForFlood() {
  const startedAt = performance.now();
  while (performance.now() - lastFloodAt < QUIET_MS) {
    if (performance.now() - startedAt > MAX_WAIT_MS) {
      throw new Error(MESSAGE);
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}
