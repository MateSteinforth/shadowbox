import {
  addNotes,
  EditorNote,
  getNotes,
  NoteLimits,
  PatternDoc,
  removeNotes,
  updateNotes,
} from './patterns';

export const GRID_OPTIONS = [
  { label: '1/4', ticks: 96 },
  { label: '1/8', ticks: 48 },
  { label: '1/16', ticks: 24 },
  { label: '1/32', ticks: 12 },
  { label: '1/8 triplet', ticks: 32 },
  { label: '1/16 triplet', ticks: 16 },
];
export const STRAIGHT = 50;
export const MAX_SWING = 75;

const HUMAN_TICKS = 5;
const HUMAN_VELOCITY = 12;
const DROP_CHANCE = 0.15;
const MOVE_CHANCE = 0.15;
const GHOST_SHARE = 0.25;
const FILL_STEP = 24;

export type QuantizeOptions = {
  grid: number;
  strength: number;
  swing: number;
};

export type ToolContext = {
  ids: Set<number> | null;
  grid: number;
  limits: NoteLimits;
  maxEvents: number;
};

export function getGridLabel(ticks: number) {
  return GRID_OPTIONS.find((option) => option.ticks === ticks)?.label ?? '';
}

export function canSwing(grid: number) {
  return grid === 12 || grid === 24 || grid === 48;
}

export function quantizeTick(tick: number, { grid, strength, swing }: QuantizeOptions) {
  const pair = grid * 2;
  const base = Math.floor(tick / pair) * pair;
  const offbeat = canSwing(grid) ? (pair * swing) / 100 : grid;
  const target = [base, base + offbeat, base + pair].reduce((best, candidate) =>
    Math.abs(candidate - tick) < Math.abs(best - tick) ? candidate : best,
  );
  return Math.round(tick + (target - tick) * strength);
}

function getTargets(pattern: PatternDoc, ids: Set<number> | null) {
  const notes = getNotes(pattern);
  return ids ? notes.filter((note) => ids.has(note.id)) : notes;
}

function getSlot({ pad, note, tick }: Pick<EditorNote, 'pad' | 'note' | 'tick'>) {
  return `${pad}-${note}-${tick}`;
}

function removeDoubles(pattern: PatternDoc, changed: Set<number>) {
  const kept = new Map<string, EditorNote>();
  const removed = new Set<number>();
  for (const note of getNotes(pattern)) {
    const slot = getSlot(note);
    const other = kept.get(slot);
    if (!other) {
      kept.set(slot, note);
      continue;
    }
    if (!changed.has(note.id) && !changed.has(other.id)) {
      continue;
    }
    const weaker = note.velocity > other.velocity ? other : note;
    removed.add(weaker.id);
    kept.set(slot, weaker === note ? other : note);
  }
  return removed.size > 0 ? removeNotes(pattern, removed) : pattern;
}

export function quantizeNotes(
  pattern: PatternDoc,
  ids: Set<number> | null,
  options: QuantizeOptions,
  limits: NoteLimits,
) {
  const changed = new Set(getTargets(pattern, ids).map(({ id }) => id));
  const moved = updateNotes(
    pattern,
    changed,
    ({ tick }) => ({ tick: quantizeTick(tick, options) % limits.length }),
    limits,
  );
  return removeDoubles(moved, changed);
}

function getRandom(from: number, to: number) {
  return from + Math.random() * (to - from);
}

export function humanizeNotes(pattern: PatternDoc, { ids, limits }: ToolContext) {
  return updateNotes(
    pattern,
    new Set(getTargets(pattern, ids).map(({ id }) => id)),
    ({ tick, velocity }) => ({
      tick: tick + Math.round(getRandom(-HUMAN_TICKS, HUMAN_TICKS)),
      velocity: velocity + Math.round(getRandom(-HUMAN_VELOCITY, HUMAN_VELOCITY)),
    }),
    limits,
  );
}

export function varyNotes(pattern: PatternDoc, { ids, grid, limits, maxEvents }: ToolContext) {
  const targets = getTargets(pattern, ids);
  if (targets.length === 0) {
    return pattern;
  }
  const taken = new Set(getNotes(pattern).map(getSlot));
  const steps = Math.floor(limits.length / grid);
  const dropped = new Set<number>();
  const moves = new Map<number, number>();

  for (const note of targets) {
    if (note.tick % limits.bar === 0) {
      continue;
    }
    const chance = Math.random();
    if (chance < DROP_CHANCE) {
      dropped.add(note.id);
    } else if (chance < DROP_CHANCE + MOVE_CHANCE) {
      const tick = note.tick + (Math.random() < 0.5 ? -grid : grid);
      const slot = getSlot({ ...note, tick });
      if (tick > 0 && tick < limits.length && !taken.has(slot)) {
        taken.add(slot);
        moves.set(note.id, tick);
      }
    }
  }

  const changed = updateNotes(
    removeNotes(pattern, dropped),
    new Set(targets.map(({ id }) => id)),
    ({ id, tick, velocity }) => ({
      tick: moves.get(id) ?? tick,
      velocity: velocity * getRandom(0.8, 1.15),
    }),
    limits,
  );

  const ghosts: Omit<EditorNote, 'id'>[] = [];
  const ghostCount = Math.min(
    Math.max(1, Math.round(targets.length * GHOST_SHARE)),
    maxEvents - changed.events.length,
  );
  for (let index = 0; index < ghostCount; index++) {
    const { pad, note } = targets[Math.floor(Math.random() * targets.length)];
    const tick = Math.floor(Math.random() * steps) * grid;
    const slot = getSlot({ pad, note, tick });
    if (!taken.has(slot)) {
      taken.add(slot);
      ghosts.push({ pad, note, tick, velocity: getRandom(35, 70), duration: grid });
    }
  }
  return addNotes(changed, ghosts, limits).pattern;
}

export function fillNotes(pattern: PatternDoc, { ids, limits, maxEvents }: ToolContext) {
  const targets = getTargets(pattern, ids);
  if (targets.length === 0) {
    return pattern;
  }
  const from = limits.length - Math.floor(limits.bar / 2);
  const replaced = new Set(targets.filter(({ tick }) => tick >= from).map(({ id }) => id));
  const base = removeNotes(pattern, replaced);
  const voices = [...new Map(targets.map((note) => [`${note.pad}-${note.note}`, note])).values()];
  const fill: Omit<EditorNote, 'id'>[] = [];
  let voice = voices[Math.floor(Math.random() * voices.length)];

  for (let tick = from; tick < limits.length; tick += FILL_STEP) {
    const progress = (tick - from) / (limits.length - from);
    if (Math.random() < 0.45) {
      voice = voices[Math.floor(Math.random() * voices.length)];
    }
    if (tick > from && Math.random() < 0.15) {
      continue;
    }
    const isRoll = progress >= 0.5 && Math.random() < 0.5;
    const duration = isRoll ? FILL_STEP / 2 : FILL_STEP;
    const velocity = 70 + progress * 50 + getRandom(-8, 8);
    for (let hit = tick; hit < tick + FILL_STEP; hit += duration) {
      fill.push({ pad: voice.pad, note: voice.note, tick: hit, velocity, duration });
    }
  }
  return addNotes(base, fill.slice(0, maxEvents - base.events.length), limits).pattern;
}
