import { Group } from '~/types/types';
import { GROUPS } from '../constants';
import { logDevice } from '../deviceLog';
import { getDeviceInputPort, getDeviceOutputPort } from './device';

const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;
const CONTROL_CHANGE = 0xb0;
const CLOCK = 0xf8;
const START = 0xfa;
const STOP = 0xfc;
const CLOCKS_PER_QUARTER = 24;
const TICKS_PER_CLOCK = 4;
const PREROLL_CLOCKS = 12;
const TICK_MS = 25;
const LOOKAHEAD_MS = 120;
const HIDDEN_LOOKAHEAD_MS = 1_800;
const FIRST_NOTE = 36;
const PADS_PER_GROUP = 12;
const NOTE_OFFSETS = [9, 10, 11, 6, 7, 8, 3, 4, 5, 0, 1, 2];

const OWN_NOTE_MS = 300;
const AFTER_STOP_MS = 3_000;

let lastNoteSentAt = Number.NEGATIVE_INFINITY;

export const CONTROLS = {
  VIBRATO: 1,
  EFFECT_X: 12,
  EFFECT_Y: 13,
  SUSTAIN: 64,
};

export function getPadNote(group: Group, pad: number) {
  const groupIndex = GROUPS.findIndex(({ id }) => id === group);
  return FIRST_NOTE + groupIndex * PADS_PER_GROUP + NOTE_OFFSETS[pad];
}

export function getPadFromNote(note: number) {
  const index = note - FIRST_NOTE;
  const group = GROUPS[Math.floor(index / PADS_PER_GROUP)];
  if (index < 0 || !group) {
    return null;
  }
  return { group: group.id, pad: NOTE_OFFSETS.indexOf(index % PADS_PER_GROUP) };
}

export function getMsSinceLastSentNote() {
  return performance.now() - lastNoteSentAt;
}

export function wasNoteJustSent() {
  return getMsSinceLastSentNote() < OWN_NOTE_MS;
}

export function sendNoteOn(note: number, velocity: number) {
  lastNoteSentAt = performance.now();
  getDeviceOutputPort()?.send([NOTE_ON, note, velocity]);
}

export function sendNoteOff(note: number) {
  getDeviceOutputPort()?.send([NOTE_OFF, note, 0]);
}

export function sendControl(control: number, value: number) {
  getDeviceOutputPort()?.send([CONTROL_CHANGE, control, value]);
}

export function createTransport(initialBpm: number) {
  let bpm = initialBpm;
  let timer: ReturnType<typeof setInterval> | null = null;
  let nextClockAt = 0;
  let clocksUntilStart: number | null = null;
  let clocksPlayed: number | null = null;

  const tick = () => {
    const output = getDeviceOutputPort();
    if (!output) {
      return;
    }

    const now = performance.now();
    const horizon = now + (document.hidden ? HIDDEN_LOOKAHEAD_MS : LOOKAHEAD_MS);
    const interval = 60_000 / (bpm * CLOCKS_PER_QUARTER);
    if (nextClockAt < now - LOOKAHEAD_MS) {
      nextClockAt = now;
    }

    while (nextClockAt < horizon) {
      if (clocksUntilStart === 0) {
        output.send([START], nextClockAt);
        clocksUntilStart = null;
        clocksPlayed = 0;
      } else if (clocksUntilStart !== null) {
        clocksUntilStart -= 1;
      }
      output.send([CLOCK], nextClockAt);
      nextClockAt += interval;
      if (clocksPlayed !== null) {
        clocksPlayed += 1;
      }
    }
  };

  const stop = () => {
    logDevice('stop');
    clocksUntilStart = null;
    clocksPlayed = null;
    const stopAt = Math.max(performance.now(), nextClockAt);
    getDeviceOutputPort()?.send([STOP], stopAt);
    return stopAt - performance.now() + AFTER_STOP_MS;
  };

  return {
    setBpm: (value: number) => {
      bpm = value;
    },
    start: () => {
      logDevice(`play, ${bpm} BPM`);
      if (timer === null) {
        clocksUntilStart = PREROLL_CLOCKS;
        nextClockAt = performance.now();
        timer = setInterval(tick, TICK_MS);
        document.addEventListener('visibilitychange', tick);
      } else {
        clocksUntilStart = 0;
      }
      tick();
    },
    getTicks: () => {
      if (clocksPlayed === null) {
        return null;
      }
      const interval = 60_000 / (bpm * CLOCKS_PER_QUARTER);
      const clocks = clocksPlayed - (nextClockAt - performance.now()) / interval;
      return Math.max(0, clocks * TICKS_PER_CLOCK);
    },
    dispose: () => {
      if (timer === null) {
        return 0;
      }
      const settleMs = stop();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      timer = null;
      return settleMs;
    },
  };
}

export type Transport = ReturnType<typeof createTransport>;

export function watchNotes(onNote: (note: number) => void) {
  const input = getDeviceInputPort();
  const handleMessage = ({ data }: MIDIMessageEvent) => {
    if (data && (data[0] & 0xf0) === NOTE_ON && data[2] > 0) {
      onNote(data[1]);
    }
  };
  input?.addEventListener('midimessage', handleMessage);

  return () => input?.removeEventListener('midimessage', handleMessage);
}
