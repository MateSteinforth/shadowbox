import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAtom } from 'jotai';
import { useState } from 'preact/hooks';
import { savingStatusAtom } from '~/atoms/editor';
import Icon from '~/components/Icon';
import useSamplePlayer from '~/hooks/useSamplePlayer';
import useSoundLibrary, { SAMPLE_USAGE_KEY } from '~/hooks/useSoundLibrary';
import { encodePcm } from '~/lib/editor/kit';
import { formatBytes, getSoundIdFromNode, loadWaveform } from '~/lib/editor/samples';
import { deleteSamples, findSampleUsage } from '~/lib/editor/soundWriter';
import { pcmToWavBlob } from '~/lib/pcmToWav';
import { DeviceFaultError } from '~/lib/stems/deviceMonitor';
import { showToast } from '~/lib/toast';
import { calculateSoundLength } from '~/lib/utils';
import { Sound } from '~/types/types';
import ReplaceWarning from './ReplaceWarning';

function SampleLibrary() {
  const [search, setSearch] = useState('');
  const [isUnusedOnly, setIsUnusedOnly] = useState(false);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [savingStatus, setSavingStatus] = useAtom(savingStatusAtom);
  const { nodes, library, loadedCount, usedBytes, error, isAvailable, canWrite, applyChanges } =
    useSoundLibrary({ shouldLoadNames: !savingStatus });
  const { isPlaying, play, stop } = useSamplePlayer();
  const queryClient = useQueryClient();
  const usage = useQuery({
    queryKey: [...SAMPLE_USAGE_KEY, 'filter'],
    queryFn: findSampleUsage,
    enabled: isUnusedOnly,
    staleTime: 0,
    gcTime: 0,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    retry: false,
  });

  if (!isAvailable) {
    return (
      <p className="py-10 text-center text-sm opacity-70">
        Connect your device to see its samples.
      </p>
    );
  }
  if (!nodes) {
    return (
      <p className="py-10 text-center text-sm opacity-70">{error ?? 'Reading sample list...'}</p>
    );
  }

  const query = search.trim().toLowerCase();
  const isFilterReady = isUnusedOnly && !!usage.data && usage.data.unreadable.length === 0;
  const visible = nodes.filter((node) => {
    const id = getSoundIdFromNode(node);
    const matches = !query || `${id} ${library[id]?.meta.name ?? ''}`.toLowerCase().includes(query);
    return matches && !(isFilterReady && usage.data?.uses.has(id));
  });
  const existing = new Set(nodes.map(getSoundIdFromNode));
  const selectedSlots = [...checked].filter((id) => existing.has(id)).sort((a, b) => a - b);

  const fetchWaveform = async (sound: Sound) => {
    setLoadingId(sound.id);
    try {
      return await queryClient.fetchQuery({
        queryKey: ['waveform', sound.id, sound.meta.crc, sound.fileNode.fileSize],
        queryFn: () => loadWaveform(sound, () => {}),
        staleTime: Number.POSITIVE_INFINITY,
        networkMode: 'always',
      });
    } finally {
      setLoadingId(null);
    }
  };

  const run = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (err) {
      console.error(err);
      showToast(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  const handleListen = (sound: Sound) =>
    run(async () => {
      if (isPlaying && activeId === sound.id) {
        stop();
        return;
      }
      stop();
      const waveform = await fetchWaveform(sound);
      if (waveform.peaks.length > 0) {
        setActiveId(sound.id);
        await play(waveform, sound.meta.samplerate || 46875, 0, waveform.peaks.length);
      }
    });

  const handleDownload = (sound: Sound) =>
    run(async () => {
      const { channels, peaks } = await fetchWaveform(sound);
      const pcm = encodePcm(channels, 0, peaks.length);
      const blob = pcmToWavBlob(pcm, sound.meta.samplerate || 46875, 16, channels.length);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${String(sound.id).padStart(3, '0')} ${sound.meta.name || 'sample'}.wav`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    });

  const handleDelete = () => {
    setIsWarningOpen(false);
    run(async () => {
      try {
        setSavingStatus('Checking device...');
        await deleteSamples(selectedSlots, setSavingStatus);
        setChecked(new Set());
        await applyChanges([], selectedSlots);
        showToast(
          `${selectedSlots.length} ${selectedSlots.length === 1 ? 'sample' : 'samples'} deleted`,
          'info',
        );
      } catch (err) {
        if (!(err instanceof DeviceFaultError)) {
          await applyChanges([], selectedSlots);
        }
        throw err;
      } finally {
        setSavingStatus(null);
      }
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          className="input input-sm min-w-0 flex-1"
          placeholder="Name or number"
          aria-label="Search samples"
          value={search}
          onInput={(event) => setSearch(event.currentTarget.value)}
        />
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="toggle toggle-sm toggle-primary"
            checked={isUnusedOnly}
            onChange={(event) => setIsUnusedOnly(event.currentTarget.checked)}
          />
          Unused only
        </label>
        {canWrite && (
          <button
            type="button"
            className="btn btn-sm btn-error"
            disabled={selectedSlots.length === 0 || !!savingStatus}
            onClick={() => setIsWarningOpen(true)}
          >
            <Icon name="trash" className="size-4" />
            Delete {selectedSlots.length > 0 ? selectedSlots.length : ''}
          </button>
        )}
      </div>
      <p className="text-sm opacity-70">
        {nodes.length} samples · {formatBytes(usedBytes)} used
        {loadedCount < nodes.length && ` · reading names: ${loadedCount} of ${nodes.length}`}
        {isUnusedOnly && usage.isFetching && ' · checking which projects use them...'}
      </p>
      {isUnusedOnly && (usage.error || (usage.data?.unreadable.length ?? 0) > 0) && (
        <p className="text-sm text-error">
          Some projects could not be read, so all samples are shown.
        </p>
      )}
      {error && <p className="text-sm text-error">{error}</p>}
      <ul className="card divide-y divide-base-300 border border-base-300 bg-base-100">
        {visible.map((node) => {
          const id = getSoundIdFromNode(node);
          const sound = library[id];
          const isActive = isPlaying && activeId === id;
          return (
            <li key={id} className="flex items-center gap-2 px-3 py-1.5 text-sm">
              {canWrite && (
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm checkbox-primary"
                  aria-label={`Select sample ${id}`}
                  checked={checked.has(id)}
                  onChange={(event) => {
                    const next = new Set(checked);
                    if (event.currentTarget.checked) {
                      next.add(id);
                    } else {
                      next.delete(id);
                    }
                    setChecked(next);
                  }}
                />
              )}
              <span className="w-8 shrink-0 text-right tabular-nums opacity-70">{id}</span>
              <span className="min-w-0 flex-1 truncate">{sound?.meta.name ?? '...'}</span>
              <span className="shrink-0 tabular-nums opacity-70 max-sm:hidden">
                {sound ? `${calculateSoundLength(sound).toFixed(2)} s` : ''}
              </span>
              <span className="w-16 shrink-0 text-right tabular-nums opacity-70">
                {formatBytes(node.fileSize)}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-square"
                aria-label={`${isActive ? 'Stop' : 'Listen to'} sample ${id}`}
                disabled={!sound || loadingId !== null}
                onClick={() => sound && handleListen(sound)}
              >
                {loadingId === id ? (
                  <span className="loading loading-spinner loading-xs" />
                ) : (
                  <Icon name={isActive ? 'stop' : 'play'} className="size-4" />
                )}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-square"
                aria-label={`Download sample ${id}`}
                title="Download as WAV"
                disabled={!sound || loadingId !== null}
                onClick={() => sound && handleDownload(sound)}
              >
                <Icon name="save" className="size-4" />
              </button>
            </li>
          );
        })}
      </ul>
      {visible.length === 0 && (
        <p className="py-6 text-center text-sm opacity-70">No samples found.</p>
      )}

      {isWarningOpen && (
        <ReplaceWarning
          slots={selectedSlots}
          library={library}
          isDelete={true}
          onConfirm={handleDelete}
          onClose={() => setIsWarningOpen(false)}
        />
      )}
    </div>
  );
}

export default SampleLibrary;
