import { logDevice } from '../deviceLog';

const QUIET_MS = 1_000;
const MAX_WAIT_MS = 15_000;
const POLL_MS = 200;
const JITTER_MS = 1_500;
const MAX_OWN_IDS = 256;

const ownIds = new Set<number>();
let lastOtherAt = Number.NEGATIVE_INFINITY;

export function noteOwnRequest(id: number) {
  ownIds.delete(id);
  ownIds.add(id);
  if (ownIds.size > MAX_OWN_IDS) {
    const [oldest] = ownIds;
    ownIds.delete(oldest);
  }
}

export function noteUnclaimedAnswer(id: number) {
  if (ownIds.has(id)) {
    return false;
  }
  lastOtherAt = performance.now();
  return true;
}

export async function waitForOtherApps() {
  const startedAt = performance.now();
  let isLogged = false;

  while (performance.now() - lastOtherAt < QUIET_MS) {
    if (!isLogged) {
      logDevice('waiting: another app is talking to the device');
      isLogged = true;
    }
    if (performance.now() - startedAt > MAX_WAIT_MS) {
      throw new Error(
        'Another app is using the EP-133. Close other Shadowbox tabs and the EP Sample Tool, then try again.',
      );
    }
    const seenAt = lastOtherAt;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    if (performance.now() - lastOtherAt >= QUIET_MS) {
      await new Promise((resolve) => setTimeout(resolve, Math.random() * JITTER_MS));
      if (lastOtherAt === seenAt) {
        return;
      }
    }
  }
}
