import clsx from 'clsx';
import Icon from '~/components/Icon';
import useSamplePlayer from '~/hooks/useSamplePlayer';
import { SliceMode } from '~/lib/audio/slices';
import { PAD_DISPLAY_FROM_INDEX } from '~/lib/constants';
import { KIT_SAMPLE_RATE, KIT_SIZE, KitPad, renderKitPad } from '~/lib/editor/kit';

export type SliceSettings = {
  mode: SliceMode;
  count: number;
};

const MODES: { id: SliceMode; label: string }[] = [
  { id: 'hits', label: 'At the hits' },
  { id: 'equal', label: 'Equal parts' },
];

const COUNTS = Array.from({ length: KIT_SIZE - 1 }, (_, index) => index + 2);

function SlicePanel({
  settings,
  slices,
  onChange,
  onApply,
}: {
  settings: SliceSettings;
  slices: KitPad[];
  onChange: (settings: SliceSettings) => void;
  onApply: () => void;
}) {
  const { play } = useSamplePlayer();
  const { mode, count } = settings;

  const listen = (slice: KitPad) => {
    const channels = renderKitPad(slice);
    play({ peaks: channels[0], channels }, KIT_SAMPLE_RATE, 0, channels[0].length);
  };

  return (
    <section
      className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-200 p-3 text-sm"
      aria-label="Slice"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="join">
          {MODES.map(({ id, label }) => (
            <button
              type="button"
              key={id}
              aria-pressed={id === mode}
              className={clsx('btn btn-sm join-item', id === mode && 'btn-neutral')}
              onClick={() => onChange({ ...settings, mode: id })}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2">
          {mode === 'hits' ? 'Up to' : 'Into'}
          <select
            className="select select-sm w-18"
            aria-label="Number of slices"
            value={String(count)}
            onChange={(event) =>
              onChange({ ...settings, count: Number(event.currentTarget.value) })
            }
          >
            {COUNTS.map((value) => (
              <option key={value} value={String(value)}>
                {value}
              </option>
            ))}
          </select>
          slices
        </label>
      </div>

      {slices.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {slices.map((slice, index) => (
            <button
              type="button"
              key={slice.start}
              className="btn btn-sm"
              aria-label={`Listen to slice ${index + 1}`}
              onClick={() => listen(slice)}
            >
              <Icon name="play" className="size-3" />
              {index + 1}
            </button>
          ))}
        </div>
      ) : (
        <p>No separate hits found. Try equal parts.</p>
      )}

      <button
        type="button"
        className="btn btn-sm btn-primary self-start"
        disabled={slices.length < 2}
        onClick={onApply}
      >
        Put {slices.length} slices on the pads
      </button>
      <p className="opacity-70">
        They go on the pads in order, starting with pad {PAD_DISPLAY_FROM_INDEX[0]}. You can still
        move the start and end of each slice afterwards.
      </p>
    </section>
  );
}

export default SlicePanel;
