import clsx from 'clsx';
import { useAtom, useAtomValue } from 'jotai';
import { patternSelectionAtom, playbackSourceAtom } from '~/atoms/editor';
import { countInAtom, isRecordingAtom, recordClickAtom, recordGridAtom } from '~/atoms/timing';
import useEditor from '~/hooks/useEditor';
import useOpenPattern from '~/hooks/useOpenPattern';
import { createEmptyPattern, getTicksPerBar } from '~/lib/editor/doc';
import { getPatternName, setPatternBars } from '~/lib/editor/patterns';
import { locatePlayback } from '~/lib/editor/playback';
import { GRID_OPTIONS } from '~/lib/editor/timing';
import { getPreviewSource } from '~/lib/workspace/transport';
import { Group } from '~/types/types';
import PatternPreview from '../arrange/PatternPreview';
import PlaybackLine from '../PlaybackLine';

const BAR_OPTIONS = [1, 2, 4, 8];

function RecordSettings({ group }: { group: Group }) {
  const { doc, canEdit, apply } = useEditor();
  const isRecording = useAtomValue(isRecordingAtom);
  const [grid, setGrid] = useAtom(recordGridAtom);
  const [hasClick, setHasClick] = useAtom(recordClickAtom);
  const [hasCountIn, setHasCountIn] = useAtom(countInAtom);
  const playing = useAtomValue(playbackSourceAtom);
  const { scene: selectedScene } = useAtomValue(patternSelectionAtom);
  const openPattern = useOpenPattern();
  const source = doc && (playing ?? getPreviewSource(doc));
  const scene = doc && source ? locatePlayback(doc, source, 0)?.scene : null;
  const index = scene?.patterns[group];

  if (!doc || !scene || !index || !canEdit) {
    return null;
  }

  const name = getPatternName(group, index);
  const pattern = doc.patterns[name];
  const ticksPerBar = getTicksPerBar(scene.timeSignature);
  const bars = pattern?.bars ?? 1;
  const isSong = source?.type === 'song';

  const changeBars = (next: number) => {
    apply((current) => ({
      ...current,
      patterns: {
        ...current.patterns,
        [name]: setPatternBars(
          current.patterns[name] ?? createEmptyPattern(current, next),
          next,
          ticksPerBar,
        ),
      },
    }));
  };

  return (
    <section
      className={clsx(
        'card flex flex-col gap-3 border bg-base-100 p-3 text-sm md:p-4',
        isRecording ? 'border-error ring-1 ring-error' : 'border-line',
      )}
      aria-label="Record"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">
          {isRecording ? 'Recording' : 'Record'}
          {!isSong && ` pattern ${group.toUpperCase()}${index}`}
        </h2>
        <button
          type="button"
          className="btn btn-sm"
          disabled={isSong || !pattern}
          onClick={() => openPattern({ group, index, scene: scene.number || selectedScene })}
        >
          Edit notes
        </button>
      </div>
      {!isSong && (
        <div className="relative overflow-hidden border border-base-300 bg-base-200 px-0 py-2">
          {pattern ? (
            <PatternPreview pattern={pattern} ticksPerBar={ticksPerBar} />
          ) : (
            <div className="h-5" />
          )}
          <PlaybackLine
            getLeft={(position, ticks) => {
              const length = bars * ticksPerBar;
              return `${(((position?.tick ?? ticks) % length) / length) * 100}%`;
            }}
          />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <label className="flex items-center gap-2">
          Quantize to
          <select
            className="select select-sm w-30"
            aria-label="Quantize while recording"
            value={String(grid)}
            onChange={(event) => setGrid(Number(event.currentTarget.value))}
          >
            <option value="0">Off</option>
            {GRID_OPTIONS.map(({ ticks, label }) => (
              <option key={ticks} value={String(ticks)}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {!isSong && (
          <label className="flex items-center gap-2">
            Length
            <select
              className="select select-sm w-24"
              aria-label="Pattern length"
              value={String(bars)}
              disabled={isRecording}
              onChange={(event) => changeBars(Number(event.currentTarget.value))}
            >
              {[...new Set([...BAR_OPTIONS, bars])]
                .sort((a, b) => a - b)
                .map((value) => (
                  <option key={value} value={String(value)}>
                    {value} {value === 1 ? 'bar' : 'bars'}
                  </option>
                ))}
            </select>
          </label>
        )}
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="toggle toggle-sm toggle-primary"
            checked={hasClick}
            onChange={(event) => setHasClick(event.currentTarget.checked)}
          />
          Click
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="toggle toggle-sm toggle-primary"
            checked={hasCountIn}
            onChange={(event) => setHasCountIn(event.currentTarget.checked)}
          />
          One bar count-in
        </label>
      </div>
      <p className="opacity-70">
        Press the round Record button at the top, then play the pads, the keys or a MIDI keyboard.
        The pattern loops and every round adds notes. Undo removes the whole take.
      </p>
    </section>
  );
}

export default RecordSettings;
