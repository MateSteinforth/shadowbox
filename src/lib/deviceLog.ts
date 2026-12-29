const STORAGE_KEY = 'device-log';
const MAX_LINES = 2_000;
const PERSIST_MS = 1_000;
const SLOW_MS = 1_000;
const NOTES_FLUSH_MS = 1_000;

type Run = { key: string; from: number; to: number; count: number; total: number; max: number };

let lines: string[] = readStored();
let run: Run | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let notes: number[] = [];
const listeners = new Set<() => void>();

function readStored() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? stored.split('\n') : [];
  } catch {
    return [];
  }
}

function persist() {
  persistTimer = null;
  try {
    localStorage.setItem(STORAGE_KEY, lines.join('\n'));
  } catch {
    lines = lines.slice(-MAX_LINES / 4);
  }
}

function changed() {
  if (persistTimer === null) {
    persistTimer = setTimeout(persist, PERSIST_MS);
  }
  for (const listener of listeners) {
    listener();
  }
}

function getTime() {
  const now = new Date();
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  return `${date} ${time}.${pad(now.getMilliseconds(), 3)}`;
}

export function logDevice(text: string) {
  run = null;
  lines = [...lines, `${getTime()}  ${text.replace(/\s*\n\s*/g, ' | ')}`].slice(-MAX_LINES);
  changed();
}

export function logPage(key: string, page: number, ms: number) {
  if (ms >= SLOW_MS) {
    logDevice(`${key} page ${page} ok but slow, ${Math.round(ms)} ms`);
    return;
  }
  if (run?.key === key && page === run.to + 1) {
    const { from, count, total, max } = run;
    run = {
      key,
      from,
      to: page,
      count: count + 1,
      total: total + ms,
      max: Math.max(max, ms),
    };
    const average = Math.round(run.total / run.count);
    lines = [
      ...lines.slice(0, -1),
      `${getTime()}  ${key} pages ${from}-${page} ok, average ${average} ms, longest ${Math.round(run.max)} ms`,
    ];
    changed();
    return;
  }
  logDevice(`${key} page ${page} ok, ${Math.round(ms)} ms`);
  run = { key, from: page, to: page, count: 1, total: ms, max: ms };
}

export function logNote(note: number) {
  if (notes.length === 0) {
    setTimeout(() => {
      logDevice(`notes from device: ${notes.join(' ')}`);
      notes = [];
    }, NOTES_FLUSH_MS);
  }
  notes.push(note);
}

export function getDeviceLog() {
  return lines;
}

export function clearDeviceLog() {
  run = null;
  lines = [];
  changed();
}

export function watchDeviceLog(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function toText(value: unknown) {
  if (value instanceof Error) {
    return `${value.name}: ${value.message}`;
  }
  return typeof value === 'string' ? value : (JSON.stringify(value) ?? String(value));
}

export function startDeviceLog() {
  for (const level of ['error', 'warn'] as const) {
    const original = console[level].bind(console);
    console[level] = (...values: unknown[]) => {
      original(...values);
      logDevice(`${level}: ${values.map(toText).join(' ')}`);
    };
  }
  window.addEventListener('error', ({ message }) => logDevice(`error: ${message}`));
  window.addEventListener('unhandledrejection', ({ reason }) =>
    logDevice(`error: ${toText(reason)}`),
  );
  window.addEventListener('pagehide', () => {
    logDevice('page closed or reloaded');
    persist();
  });
  logDevice(`--- app opened, ${navigator.userAgent}`);
}
