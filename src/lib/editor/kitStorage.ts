import { createDatabase } from '../database';
import { Kit } from './kit';

const DRAFT_KEY = 'draft';

const run = createDatabase('ep-kits', 'kits');

export async function loadKitDraft(): Promise<Kit | undefined> {
  const kit = await run<Kit | undefined>('readonly', (store) => store.get(DRAFT_KEY));
  return kit?.map((pad) => (pad ? { ...pad, gain: pad.gain ?? null, tune: pad.tune ?? 0 } : null));
}

export function saveKitDraft(kit: Kit) {
  return run('readwrite', (store) => store.put(kit, DRAFT_KEY));
}
