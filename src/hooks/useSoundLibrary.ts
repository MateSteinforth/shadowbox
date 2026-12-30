import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAtom, useAtomValue } from 'jotai';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { droppedBackupFileAtom } from '~/atoms/droppedProjectFile';
import { soundLibraryAtom } from '~/atoms/editor';
import { workspaceSourceAtom } from '~/atoms/workspace';
import { SKU_EP133 } from '~/lib/constants';
import { getSoundIdFromNode, listSamples, loadSound } from '~/lib/editor/samples';
import { store } from '~/lib/store';
import { WORKSPACE_KEY } from '~/lib/workspace/save';
import { Sound } from '~/types/types';
import useDevice from './useDevice';

const BATCH_SIZE = 10;

export const SOUND_NODES_KEY = ['sound-nodes'];
export const SAMPLE_USAGE_KEY = ['sample-usage'];

function useSoundLibrary({ shouldLoadNames }: { shouldLoadNames: boolean }) {
  const { device } = useDevice();
  const droppedBackupFile = useAtomValue(droppedBackupFileAtom);
  const [library, setLibrary] = useAtom(soundLibraryAtom);
  const [nameError, setNameError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const workspaceSource = useAtomValue(workspaceSourceAtom);
  const isWorkspace = !!workspaceSource;
  const isAvailable = isWorkspace || (!!device && !droppedBackupFile);

  const { data: nodes = null, error } = useQuery({
    queryKey: [...SOUND_NODES_KEY, workspaceSource ?? device?.serial],
    queryFn: listSamples,
    enabled: isAvailable,
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    networkMode: 'always',
    retry: false,
  });

  useEffect(() => {
    let isCancelled = false;
    if (!nodes || !shouldLoadNames) {
      return;
    }

    const load = async () => {
      let batch: Sound[] = [];
      const flush = () => {
        const sounds = Object.fromEntries(batch.map((sound) => [sound.id, sound]));
        batch = [];
        setLibrary((current) => ({ ...current, ...sounds }));
      };

      try {
        for (const node of nodes) {
          if (isCancelled) {
            break;
          }
          if (!store.get(soundLibraryAtom)[getSoundIdFromNode(node)]) {
            batch.push(await loadSound(node));
          }
          if (batch.length >= BATCH_SIZE) {
            flush();
          }
        }
      } catch (err) {
        if (!isCancelled) {
          setNameError(err instanceof Error ? err.message : String(err));
        }
      }
      if (batch.length > 0 && !isCancelled) {
        flush();
      }
    };
    load();

    return () => {
      isCancelled = true;
    };
  }, [nodes, shouldLoadNames]);

  const loadedCount = useMemo(
    () => (nodes ?? []).filter((node) => library[getSoundIdFromNode(node)]).length,
    [nodes, library],
  );
  const usedBytes = useMemo(
    () => (nodes ?? []).reduce((sum, node) => sum + node.fileSize, 0),
    [nodes],
  );

  const applyChanges = async (added: Sound[], removed: number[]) => {
    setLibrary((current) => {
      const next = { ...current };
      for (const id of removed) {
        delete next[id];
      }
      for (const sound of added) {
        next[sound.id] = sound;
      }
      return next;
    });
    for (const id of [...removed, ...added.map((sound) => sound.id)]) {
      queryClient.removeQueries({ queryKey: ['waveform', id] });
    }
    queryClient.invalidateQueries({ queryKey: SAMPLE_USAGE_KEY });
    queryClient.invalidateQueries({ queryKey: WORKSPACE_KEY });
    await queryClient.invalidateQueries({ queryKey: SOUND_NODES_KEY });
  };

  return {
    nodes,
    library,
    loadedCount,
    usedBytes,
    error: error?.message ?? nameError,
    isAvailable,
    canWrite: isWorkspace || (isAvailable && device?.sku === SKU_EP133),
    applyChanges,
  };
}

export default useSoundLibrary;
