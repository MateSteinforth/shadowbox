import { useAtom, useSetAtom } from 'jotai';
import { useEffect, useState } from 'preact/hooks';
import { assignedSoundsAtom, soundLibraryAtom } from '~/atoms/editor';
import Dialog from '~/components/ui/Dialog';
import { getSoundIdFromNode, listSamples, loadSound } from '~/lib/editor/samples';
import { TEFileNode } from '~/lib/midi/types';
import { showToast } from '~/lib/toast';
import { Sound } from '~/types/types';

function SamplePicker({
  knownSounds,
  onPick,
  onClose,
}: {
  knownSounds: Map<number, Sound>;
  onPick: (sound: Sound) => void;
  onClose: () => void;
}) {
  const [nodes, setNodes] = useState<TEFileNode[] | null>(null);
  const [library, setLibrary] = useAtom(soundLibraryAtom);
  const setAssignedSounds = useSetAtom(assignedSoundsAtom);
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  const getSound = (id: number) => knownSounds.get(id) ?? library[id];

  useEffect(() => {
    let isCancelled = false;

    const load = async () => {
      try {
        const list = await listSamples();
        if (isCancelled) {
          return;
        }
        setNodes(list);

        for (const node of list) {
          if (isCancelled) {
            return;
          }
          if (!getSound(getSoundIdFromNode(node))) {
            const sound = await loadSound(node);
            setLibrary((current) => ({ ...current, [sound.id]: sound }));
          }
        }
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : String(err));
        }
      }
    };
    load();

    return () => {
      isCancelled = true;
    };
  }, []);

  const handlePick = async (node: TEFileNode) => {
    try {
      const sound = getSound(getSoundIdFromNode(node)) ?? (await loadSound(node));
      setAssignedSounds((current) => ({ ...current, [sound.id]: sound }));
      onPick(sound);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  const query = search.trim().toLowerCase();
  const visible = (nodes ?? []).filter((node) => {
    const id = getSoundIdFromNode(node);
    return !query || `${id} ${getSound(id)?.meta.name ?? ''}`.toLowerCase().includes(query);
  });
  const loadedCount = (nodes ?? []).filter((node) => getSound(getSoundIdFromNode(node))).length;

  return (
    <Dialog isOpen={true} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Choose a sample</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>
        <input
          type="search"
          className="input w-full"
          placeholder="Name or number"
          aria-label="Search samples"
          value={search}
          onInput={(event) => setSearch(event.currentTarget.value)}
        />
        {error && <p className="text-sm text-error">{error}</p>}
        <ul className="h-[50dvh] overflow-y-auto">
          {visible.map((node) => {
            const id = getSoundIdFromNode(node);
            return (
              <li key={id}>
                <button
                  type="button"
                  className="btn btn-ghost w-full justify-start gap-3 font-normal"
                  onClick={() => handlePick(node)}
                >
                  <span className="w-8 text-right tabular-nums opacity-70">{id}</span>
                  <span className="truncate">{getSound(id)?.meta.name ?? '...'}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {!error && (
          <p className="text-sm opacity-70">
            {nodes === null
              ? 'Loading sample list...'
              : loadedCount < nodes.length
                ? `Reading names: ${loadedCount} of ${nodes.length}`
                : `${nodes.length} samples on the device`}
          </p>
        )}
      </div>
    </Dialog>
  );
}

export default SamplePicker;
