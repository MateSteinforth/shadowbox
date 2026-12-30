import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { useAtom, useAtomValue } from 'jotai';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useDrop } from 'react-dnd';
import { NativeTypes } from 'react-dnd-html5-backend';
import { autoSendAtom, chopAtom, padGroupAtom, transportAtom } from '~/atoms/editor';
import { workspaceOpenAtom } from '~/atoms/workspace';
import Icon from '~/components/Icon';
import useEditor from '~/hooks/useEditor';
import usePadTiles from '~/hooks/usePadTiles';
import useSendSamples from '~/hooks/useSendSamples';
import useSoundLibrary from '~/hooks/useSoundLibrary';
import useWaveform, { getWaveformQuery } from '~/hooks/useWaveform';
import { SliceMode } from '~/lib/audio/slices';
import { GROUPS, PAD_DISPLAY_FROM_INDEX } from '~/lib/constants';
import {
  Chop,
  ChopRange,
  cleanCuts,
  createChop,
  findCuts,
  getChopName,
  getChopPadChange,
  getChopRanges,
  getChopSampleRate,
} from '~/lib/editor/chop';
import { getPad } from '~/lib/editor/doc';
import { createKitPad, isAudioFile, KIT_SIZE, planFreeSlots } from '~/lib/editor/kit';
import { decodePad, PadSettings } from '~/lib/editor/pads';
import {
  formatBytes,
  getFrameCount,
  getSoundIdFromNode,
  loadSound,
  SAMPLE_DRAG_TYPE,
} from '~/lib/editor/samples';
import { TEFileNode } from '~/lib/midi/types';
import { showToast } from '~/lib/toast';
import { getPadDisplayName } from '~/lib/utils';
import { Sound } from '~/types/types';
import DeviceProjectNotice from '../pads/DeviceProjectNotice';
import PadsLayout from '../pads/PadsLayout';
import SamplePicker from '../pads/SamplePicker';
import TrimEditor from '../pads/TrimEditor';

const MODES: { id: SliceMode; label: string }[] = [
  { id: 'hits', label: 'At the hits' },
  { id: 'equal', label: 'Equal parts' },
];
const PLAY_MODES: { id: PadSettings['playMode']; label: string }[] = [
  { id: 'oneshot', label: 'To the end' },
  { id: 'key', label: 'While held' },
];
const COUNTS = Array.from({ length: KIT_SIZE - 1 }, (_, index) => index + 2);

type DropItem = {
  files?: File[];
  node?: TEFileNode;
};

function ChopView() {
  const [chop, setChop] = useAtom(chopAtom);
  const group = useAtomValue(padGroupAtom);
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const isPlaying = !!useAtomValue(transportAtom) && !isWorkspace;
  const isAutomatic = useAtomValue(autoSendAtom);
  const { session, doc, sounds, canEdit, savingStatus } = useEditor();
  const { nodes, usedBytes, library, isAvailable, canWrite } = useSoundLibrary({
    shouldLoadNames: false,
  });
  const { send, assign } = useSendSamples();
  const getTiles = usePadTiles();
  const queryClient = useQueryClient();
  const [firstPad, setFirstPad] = useState(0);
  const [isInMuteGroup, setIsInMuteGroup] = useState(true);
  const [playMode, setPlayMode] = useState<PadSettings['playMode']>('oneshot');
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [playRange, setPlayRange] = useState<(ChopRange & { count: number }) | null>(null);
  const [played, setPlayed] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const source = chop?.source ?? null;
  const deviceSound = source?.type === 'device' ? source.sound : undefined;
  const { waveform: deviceWaveform, error, progress } = useWaveform(deviceSound);
  const waveform = source?.type === 'file' ? source.file.waveform : deviceWaveform;
  const sampleRate = chop ? getChopSampleRate(chop) : 0;
  const frames = waveform?.peaks.length ?? 0;
  const ranges = chop ? getChopRanges(chop) : [];
  const placed = ranges.slice(0, KIT_SIZE - firstPad);

  const updateChop = (change: Partial<Chop>) => {
    if (!chop || !waveform) {
      return;
    }
    const next = { ...chop, ...change };
    setPlayed(null);
    setChop({
      ...next,
      cuts: next.isEdited
        ? cleanCuts([next.start, ...next.cuts], next.start, next.end)
        : findCuts(waveform, sampleRate, next),
    });
  };

  useEffect(() => {
    if (chop && waveform && chop.cuts.length === 0) {
      updateChop({ end: Math.min(chop.end, frames) });
    }
  }, [chop, waveform]);

  const run = (action: Promise<void>) =>
    action.catch((err) => {
      console.error(err);
      showToast(err instanceof Error ? err.message : String(err), 'error');
    });

  const openSound = (sound: Sound) => {
    setPlayed(null);
    setChop(createChop({ type: 'device', sound }, 0, getFrameCount(sound)));
  };

  const openNode = async (node: TEFileNode) =>
    openSound(library[getSoundIdFromNode(node)] ?? (await loadSound(node)));

  const openFiles = async (files: File[]) => {
    const file = files.find(isAudioFile);
    if (!file) {
      throw new Error('This is not an audio file. Try a WAV or MP3 file.');
    }
    const kitPad = await createKitPad(file);
    setPlayed(null);
    setChop(createChop({ type: 'file', file: kitPad }, 0, kitPad.end));
  };

  const handleDrop = (item: DropItem) =>
    run(item.node ? openNode(item.node) : openFiles(item.files ?? []));
  const dropHandlerRef = useRef(handleDrop);
  dropHandlerRef.current = handleDrop;

  const [{ isOver }, dropRef] = useDrop(
    () => ({
      accept: [NativeTypes.FILE, SAMPLE_DRAG_TYPE],
      drop: (item: DropItem) => {
        dropHandlerRef.current(item);
        return { isHandled: true };
      },
      collect: (monitor) => ({ isOver: monitor.isOver() }),
    }),
    [],
  );

  const playChop = (index: number) => {
    const range = ranges[index];
    if (range) {
      setPlayed(index);
      setPlayRange((current) => ({ ...range, count: (current?.count ?? 0) + 1 }));
    }
  };

  const assignChops = (sound: Sound, offset: number) => {
    assign(group, new Map(placed.map((_, index) => [firstPad + index, sound])), (target, pad) => {
      const { start, end } = placed[pad - firstPad];
      return getChopPadChange(
        target,
        { start: start - offset, end: end - offset },
        { isInMuteGroup, playMode },
      );
    });
    showToast(
      `${placed.length} chops are on group ${group.toUpperCase()}. ${
        isWorkspace
          ? ''
          : isAutomatic
            ? 'They reach the device in a moment.'
            : 'Press Send now to put them on the device.'
      }`,
      'info',
    );
  };

  const uploadAndAssign = async () => {
    if (!chop || chop.source.type !== 'file' || !nodes) {
      return;
    }
    const { start, end } = chop;
    const file = { ...chop.source.file, start, end };
    const usedSizes = new Map(nodes.map((node) => [getSoundIdFromNode(node), node.fileSize]));
    const plan = planFreeSlots([file], usedSizes, usedBytes);
    const stored: Sound[] = [];
    const isSent = await send([file], plan, null, (soundsByIndex) =>
      stored.push(...soundsByIndex.values()),
    );
    const [sound] = stored;
    if (!isSent || !sound) {
      return;
    }
    queryClient.setQueryData(getWaveformQuery(sound, () => {}).queryKey, {
      peaks: file.waveform.peaks.slice(start, end),
      channels: file.waveform.channels.map((channel) => channel.slice(start, end)),
    });
    assignChops(sound, start);
    setChop({
      ...chop,
      source: { type: 'device', sound },
      start: 0,
      end: end - start,
      cuts: chop.cuts.map((cut) => cut - start),
    });
  };

  const handleApply = () => {
    if (source?.type === 'file') {
      run(uploadAndAssign());
    } else if (deviceSound) {
      assignChops(deviceSound, 0);
    }
  };

  const tiles = getTiles(group).map((tile, pad) => {
    const isChop = pad >= firstPad && pad < firstPad + placed.length;
    return isChop
      ? { ...tile, name: `Chop ${pad - firstPad + 1}`, isInMuteGroup, isMissing: false }
      : tile;
  });

  const replaced = doc
    ? placed.filter((_, index) => {
        const raw = getPad(doc, group, firstPad + index);
        return !!raw && decodePad(raw).soundId > 0;
      }).length
    : 0;
  const otherMutes =
    doc && isInMuteGroup
      ? GROUPS.flatMap(({ id }) =>
          Array.from({ length: KIT_SIZE }, (_, pad) => pad)
            .filter((pad) => {
              const isTarget = id === group && pad >= firstPad && pad < firstPad + placed.length;
              const raw = getPad(doc, id, pad);
              return !isTarget && !!raw && decodePad(raw).isInMuteGroup;
            })
            .map((pad) => getPadDisplayName(id, pad)),
        )
      : [];
  const canApply =
    canEdit &&
    placed.length > 0 &&
    !!waveform &&
    (source?.type !== 'file' || (canWrite && !!nodes));
  const uploadBytes =
    chop && source?.type === 'file'
      ? (chop.end - chop.start) * 2 * (source.file.isStereo ? 2 : 1)
      : 0;

  const chooseButtons = (
    <>
      {isAvailable && (
        <button
          type="button"
          className={clsx('btn btn-sm', !chop && 'btn-primary')}
          onClick={() => setIsPickerOpen(true)}
        >
          {isWorkspace ? 'From the workspace' : 'From the device'}
        </button>
      )}
      <button
        type="button"
        className={clsx('btn btn-sm', !chop && 'btn-primary')}
        onClick={() => inputRef.current?.click()}
      >
        <Icon name="plus" className="size-4" />
        Audio file
      </button>
    </>
  );

  return (
    <PadsLayout
      tiles={tiles}
      pressed={(pad) => played !== null && pad === firstPad + played}
      onPress={(pad) => playChop(pad - firstPad)}
      onDropFiles={(_pad, files) => run(openFiles(files))}
      controls={
        <p className="text-sm opacity-70">
          {placed.length > 0
            ? 'Preview: tap a pad to hear its chop in the browser.'
            : 'The chops show up here before anything changes.'}
        </p>
      }
    >
      <DeviceProjectNotice />
      <section
        ref={dropRef as any}
        className={clsx(
          'card gap-3 border bg-base-100 p-3 md:p-4',
          isOver ? 'border-primary ring-1 ring-primary' : 'border-base-300',
        )}
        aria-label="Sample to chop"
      >
        <input
          ref={inputRef}
          type="file"
          accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg"
          className="hidden"
          data-testid="chop-file"
          onChange={(event) => {
            const files = [...(event.currentTarget.files ?? [])];
            event.currentTarget.value = '';
            if (files.length > 0) {
              run(openFiles(files));
            }
          }}
        />
        {chop ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <div className="mr-auto min-w-0">
                <h2 className="truncate font-semibold">{getChopName(chop)}</h2>
                <p className="text-sm opacity-70">
                  {deviceSound
                    ? `Sample ${deviceSound.id}${isWorkspace ? '' : ' on the device'}`
                    : 'File from your computer'}
                </p>
              </div>
              {chooseButtons}
            </div>
            {waveform && chop.cuts.length > 0 ? (
              <>
                <TrimEditor
                  key={deviceSound ? `device-${deviceSound.id}` : 'file'}
                  waveform={waveform}
                  sampleRate={sampleRate}
                  start={chop.start}
                  end={chop.end}
                  disabled={!!savingStatus}
                  markers={chop.cuts}
                  playRange={playRange}
                  onChange={(range) => updateChop(range)}
                  onMarkersChange={(cuts) => updateChop({ cuts, isEdited: true })}
                  onPlayed={({ start }) => setPlayed(chop.cuts.indexOf(start))}
                />
                <p className="text-sm opacity-70">
                  Click a part to hear it. Drag a number to move a cut. Double-click to add a cut,
                  or on a number to remove it.
                </p>
              </>
            ) : error ? (
              <p className="text-sm text-error">The sample could not be loaded: {error.message}</p>
            ) : (
              <output className="flex h-40 flex-col items-center justify-center gap-2">
                <progress className="progress progress-primary w-48" value={progress} max={1} />
                <span className="text-sm opacity-70">
                  {isPlaying
                    ? 'The sample loads when you press Stop.'
                    : 'Loading sample from the device...'}
                </span>
              </output>
            )}
          </>
        ) : (
          <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm opacity-70">Drop a loop or a song part here, or choose one.</p>
            <div className="flex flex-wrap justify-center gap-2">{chooseButtons}</div>
          </div>
        )}
      </section>

      {chop && waveform && (
        <section
          className="card gap-4 border border-base-300 bg-base-100 p-3 text-sm md:p-4"
          aria-label="Chops"
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <div className="join">
              {MODES.map(({ id, label }) => (
                <button
                  type="button"
                  key={id}
                  aria-pressed={id === chop.mode && !chop.isEdited}
                  className={clsx(
                    'btn btn-sm join-item',
                    id === chop.mode && !chop.isEdited && 'btn-neutral',
                  )}
                  onClick={() => updateChop({ mode: id, isEdited: false })}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2">
              {chop.mode === 'hits' ? 'Up to' : 'Into'}
              <select
                className="select select-sm w-18"
                aria-label="Number of chops"
                value={String(chop.count)}
                onChange={(event) =>
                  updateChop({ count: Number(event.currentTarget.value), isEdited: false })
                }
              >
                {COUNTS.map((value) => (
                  <option key={value} value={String(value)}>
                    {value}
                  </option>
                ))}
              </select>
              pads
            </label>
            <label className="flex items-center gap-2">
              Start at pad
              <select
                className="select select-sm w-18"
                aria-label="First pad"
                value={String(firstPad)}
                onChange={(event) => setFirstPad(Number(event.currentTarget.value))}
              >
                {Array.from({ length: KIT_SIZE }, (_, pad) => (
                  <option key={pad} value={String(pad)}>
                    {PAD_DISPLAY_FROM_INDEX[pad]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                className="toggle toggle-sm toggle-primary"
                checked={isInMuteGroup}
                onChange={(event) => setIsInMuteGroup(event.currentTarget.checked)}
              />
              Chops cut each other off (mute group)
            </label>
            <label className="flex items-center gap-2">
              Play
              <select
                className="select select-sm w-32"
                aria-label="How chops play"
                value={playMode}
                onChange={(event) =>
                  setPlayMode(event.currentTarget.value as PadSettings['playMode'])
                }
              >
                {PLAY_MODES.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-col gap-1">
            {chop.mode === 'hits' && !chop.isEdited && ranges.length < 2 && (
              <p>No separate hits found. Try equal parts.</p>
            )}
            {ranges.length > placed.length && (
              <p className="text-error">
                Only {placed.length} of {ranges.length} chops fit after pad{' '}
                {PAD_DISPLAY_FROM_INDEX[firstPad]}. Start at an earlier pad.
              </p>
            )}
            {replaced > 0 && (
              <p>
                Replaces what is on {replaced} {replaced === 1 ? 'pad' : 'pads'} of group{' '}
                {group.toUpperCase()}. Undo brings it back.
              </p>
            )}
            {otherMutes.length > 0 && (
              <p>
                The device has one mute group per project. The chops also cut off{' '}
                {otherMutes.slice(0, 6).join(', ')}
                {otherMutes.length > 6 && ` and ${otherMutes.length - 6} more`}.
              </p>
            )}
            {uploadBytes > 0 && (
              <p className="opacity-70">
                The part between the red handles is stored once{' '}
                {isWorkspace ? 'in your workspace' : 'on the device'} ({formatBytes(uploadBytes)}).
                All chops share it.
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!canApply}
              onClick={handleApply}
            >
              Put {placed.length} {placed.length === 1 ? 'chop' : 'chops'} on group{' '}
              {group.toUpperCase()}
            </button>
            {!canEdit && !savingStatus && (
              <span className="opacity-70">
                {session
                  ? 'This project is view only.'
                  : 'Choose a project first, or open a workspace on the Start page.'}
              </span>
            )}
          </div>
        </section>
      )}

      {isPickerOpen && (
        <SamplePicker
          knownSounds={sounds}
          onClose={() => setIsPickerOpen(false)}
          onPick={(sound) => {
            setIsPickerOpen(false);
            openSound(sound);
          }}
        />
      )}
    </PadsLayout>
  );
}

export default ChopView;
