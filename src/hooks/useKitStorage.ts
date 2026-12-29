import { useEffect } from 'preact/hooks';
import { kitAtom } from '~/atoms/editor';
import { EMPTY_KIT } from '~/lib/editor/kit';
import { loadKitDraft, saveKitDraft } from '~/lib/editor/kitStorage';
import { store } from '~/lib/store';

const SAVE_DELAY_MS = 400;

function useKitStorage() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    loadKitDraft()
      .then((kit) => {
        if (kit && store.get(kitAtom) === EMPTY_KIT) {
          store.set(kitAtom, kit);
        }
      })
      .catch(console.warn);

    const unsubscribe = store.sub(kitAtom, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        saveKitDraft(store.get(kitAtom)).catch(console.warn);
      }, SAVE_DELAY_MS);
    });

    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);
}

export default useKitStorage;
