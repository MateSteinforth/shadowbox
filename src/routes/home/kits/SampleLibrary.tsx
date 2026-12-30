import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { useAtom } from 'jotai';
import { useRef, useState } from 'preact/hooks';
import { useDrop } from 'react-dnd';
import { NativeTypes } from 'react-dnd-html5-backend';
import { savingStatusAtom } from '~/atoms/editor';
import Icon from '~/components/Icon';
import useOpenFile from '~/hooks/useOpenFile';
import useSamplePlayer from '~/hooks/useSamplePlayer';
import useSoundLibrary, { SAMPLE_USAGE_KEY } from '~/hooks/useSoundLibrary';
import { encodePcm, isAudioFile } from '~/lib/editor/kit';
import { findUsage, removeSamples } from '~/lib/editor/sampleStore';
import { formatBytes, getSoundIdFromNode, loadWaveform } from '~/lib/editor/samples';
import { TEFileNode } from '~/lib/midi/types';
import { pcmToWavBlob } from '~/lib/pcmToWav';
import { DeviceFaultError } from '~/lib/stems/deviceMonitor';
import { showToast } from '~/lib/toast';
import { Sound } from '~/types/types';
import ReplaceWarning from './ReplaceWarning';
import SampleRow from './SampleRow';
import UploadDialog from './UploadDialog';

function SampleLibrary({
  padName,
  onPut,
}: {
  padName: string | null;
  onPut: (node: TEFileNode) => void;
}) {
  const [search, setSearch] = useState('');
  const [isUnusedOnly, setIsUnusedOnly] = useState(false);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [loadingId, setLoadingId] = useState<number | null>(null);
  const [savingStatus, setSavingStatus] = useAtom(savingStatusAtom);
  const { nodes, library, loadedCount, usedBytes, error, isAvailable, canWrite, applyChanges } =
    useSoundLibrary({ shouldLoadNames: !savingStatus });
  const [uploadFiles, setUploadFiles] = useState<File[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const openFile = useOpenFile();
  const { isPlaying, play, stop } = useSamplePlayer();
  const queryClient = useQueryClient();
  const usage = useQuery({
    queryKey: [...SAMPLE_USAGE_KEY, 'filter'],
    queryFn: findUsage,
    enabled: isUnusedOnly,
    staleTime: 0,
    gcTime: 0,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    retry: false,
  });

  const chooseFiles = (files: File[]) => {
    const audioFiles = files.filter(isAudioFile);
    if (audioFiles.length > 0) {
      const byName = new Intl.Collator(undefined, { numeric: true }).compare;
      setUploadFiles(audioFiles.toSorted((a, b) => byName(a.name, b.name)));
    } else if (files[0]) {
      openFile(files[0]);
    }
  };

  const canUpload = canWrite && !!nodes && !savingStatus;
  const [{ isOver }, dropRef] = useDrop(
    () => ({
      accept: NativeTypes.FILE,
      canDrop: () => canUpload && !uploadFiles,
      drop: (item: { files?: File[] }) => {
        chooseFiles(item.files ?? []);
        return { isHandled: true };
      },
      collect: (monitor) => ({ isOver: monitor.isOver() && monitor.canDrop() }),
    }),
    [canUpload, uploadFiles, openFile],
  );

  if (!isAvailable) {
    return (
      <p className="py-10 text-center text-sm opacity-70">
        Connect your EP-133 or open a workspace to see samples.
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
      const { channels } = await fetchWaveform(sound);
      const pcm = encodePcm(channels);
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
        setSavingStatus('Deleting samples...');
        await removeSamples(selectedSlots, setSavingStatus);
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
    <div
      ref={dropRef as any}
      className={clsx(
        'flex w-full flex-col gap-2 rounded-box',
        isOver && 'outline-2 outline-offset-4 outline-primary',
      )}
    >
      <div className="z-2 flex flex-wrap items-center gap-x-3 gap-y-2 bg-base-200">
        <input
          type="search"
          className="input input-sm min-w-0 flex-1 max-sm:basis-full"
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
            className="btn btn-sm btn-primary"
            disabled={!canUpload}
            onClick={() => inputRef.current?.click()}
          >
            <Icon name="export" className="size-4" />
            Upload files
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg"
          multiple
          className="hidden"
          data-testid="upload-files"
          onChange={(event) => {
            const files = [...(event.currentTarget.files ?? [])];
            event.currentTarget.value = '';
            chooseFiles(files);
          }}
        />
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
        {canWrite && ' · drop files here to upload them'}
        {loadedCount < nodes.length && ` · reading names: ${loadedCount} of ${nodes.length}`}
        {isUnusedOnly && usage.isFetching && ' · checking which projects use them...'}
      </p>
      {isUnusedOnly && (usage.error || (usage.data?.unreadable.length ?? 0) > 0) && (
        <p className="text-sm text-error">
          Some projects could not be read, so all samples are shown.
        </p>
      )}
      {error && <p className="text-sm text-error">{error}</p>}
      <ul className="card divide-y divide-base-300 border border-line bg-base-100 lg:block lg:max-h-[max(20rem,calc(100dvh-12.75rem))] lg:overflow-y-auto">
        {visible.map((node) => {
          const id = getSoundIdFromNode(node);
          const sound = library[id];
          return (
            <SampleRow
              key={id}
              node={node}
              sound={sound}
              padName={padName}
              isChecked={checked.has(id)}
              isActive={isPlaying && activeId === id}
              isLoading={loadingId === id}
              disabled={loadingId !== null}
              onCheck={
                canWrite
                  ? (isChecked) => {
                      const next = new Set(checked);
                      if (isChecked) {
                        next.add(id);
                      } else {
                        next.delete(id);
                      }
                      setChecked(next);
                    }
                  : null
              }
              onPut={() => onPut(node)}
              onListen={() => sound && handleListen(sound)}
              onDownload={() => sound && handleDownload(sound)}
            />
          );
        })}
      </ul>
      {visible.length === 0 && (
        <p className="py-6 text-center text-sm opacity-70">No samples found.</p>
      )}

      {uploadFiles && (
        <UploadDialog
          files={uploadFiles}
          nodes={nodes}
          library={library}
          usedBytes={usedBytes}
          onClose={() => setUploadFiles(null)}
        />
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
