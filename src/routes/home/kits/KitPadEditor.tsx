import { useMemo, useState } from 'preact/hooks';
import Icon from '~/components/Icon';
import { detectPitch, formatPitch } from '~/lib/audio/pitch';
import { findSliceStarts } from '~/lib/audio/slices';
import { PAD_DISPLAY_FROM_INDEX } from '~/lib/constants';
import {
  cleanName,
  getKitPadMono,
  getKitPadSize,
  getNormalizeGain,
  KIT_SAMPLE_RATE,
  KIT_SIZE,
  Kit,
  KitPad,
  MAX_NAME_LENGTH,
  MAX_TUNE,
  renderKitPad,
  sliceKitPad,
} from '~/lib/editor/kit';
import { formatBytes } from '~/lib/editor/samples';
import TrimEditor from '../pads/TrimEditor';
import SlicePanel, { SliceSettings } from './SlicePanel';

function formatGain(gain: number) {
  const decibels = 20 * Math.log10(gain);
  return `${decibels < 0 ? '−' : '+'}${Math.abs(decibels).toFixed(1)} dB`;
}

function KitPadEditor({
  pad,
  index,
  kit,
  playRequest,
  onChange,
  onMove,
  onRemove,
  onSlice,
}: {
  pad: KitPad;
  index: number;
  kit: Kit;
  playRequest: number;
  onChange: (change: Partial<KitPad>) => void;
  onMove: (target: number) => void;
  onRemove: () => void;
  onSlice: (slices: KitPad[]) => void;
}) {
  const [isSlicing, setIsSlicing] = useState(false);
  const [sliceSettings, setSliceSettings] = useState<SliceSettings>({
    mode: 'hits',
    count: KIT_SIZE,
  });
  const { waveform, start, end } = pad;
  const mono = useMemo(() => getKitPadMono(pad), [waveform, start, end]);
  const pitch = useMemo(() => detectPitch(mono, KIT_SAMPLE_RATE), [mono]);
  const starts = useMemo(
    () =>
      isSlicing
        ? findSliceStarts(mono, KIT_SAMPLE_RATE, sliceSettings.mode, sliceSettings.count).map(
            (frame) => start + frame,
          )
        : [],
    [isSlicing, mono, start, sliceSettings],
  );

  const applySlices = () => {
    const replaced = kit
      .slice(0, starts.length)
      .filter((item) => item !== null && item.id !== pad.id)
      .map((item) => item?.name);
    if (
      replaced.length === 0 ||
      window.confirm(`This replaces ${replaced.join(', ')} in the kit. Continue?`)
    ) {
      onSlice(sliceKitPad(pad, starts));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <input
          className="input input-sm w-52"
          aria-label="Sample name"
          maxLength={MAX_NAME_LENGTH}
          key={pad.name}
          defaultValue={pad.name}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur();
            }
          }}
          onBlur={(event) => {
            const name = cleanName(event.currentTarget.value).trim() || pad.name;
            event.currentTarget.value = name;
            if (name !== pad.name) {
              onChange({ name });
            }
          }}
        />
        <label className="flex items-center gap-2">
          Pad
          <select
            className="select select-sm w-18"
            aria-label="Move to pad"
            value={String(index)}
            onChange={(event) => onMove(Number(event.currentTarget.value))}
          >
            {Array.from({ length: KIT_SIZE }, (_, target) => (
              <option key={target} value={String(target)}>
                {PAD_DISPLAY_FROM_INDEX[target]}
              </option>
            ))}
          </select>
        </label>
        {waveform.channels.length > 1 && (
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="toggle toggle-sm toggle-primary"
              checked={pad.isStereo}
              onChange={(event) => onChange({ isStereo: event.currentTarget.checked })}
            />
            Stereo
          </label>
        )}
        <span className="opacity-70">{formatBytes(getKitPadSize(pad))}</span>
        <button
          type="button"
          className="btn btn-sm btn-square ml-auto"
          aria-label="Remove from kit"
          title="Remove from kit"
          onClick={onRemove}
        >
          <Icon name="trash" className="size-4" />
        </button>
      </div>

      <TrimEditor
        waveform={waveform}
        sampleRate={KIT_SAMPLE_RATE}
        start={start}
        end={end}
        disabled={false}
        playRequest={playRequest}
        gain={pad.gain ?? 1}
        markers={starts}
        render={(range) => renderKitPad({ ...pad, ...range })}
        onChange={onChange}
      />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            className="toggle toggle-sm toggle-primary"
            checked={pad.gain !== null}
            onChange={(event) =>
              onChange({ gain: event.currentTarget.checked ? getNormalizeGain(pad) : null })
            }
          />
          Normalize
          {pad.gain !== null && (
            <span className="opacity-70 tabular-nums">{formatGain(pad.gain)}</span>
          )}
        </label>
        <label className="flex items-center gap-2">
          Tune
          <input
            type="number"
            className="input input-sm w-22 tabular-nums"
            min={-MAX_TUNE}
            max={MAX_TUNE}
            step="any"
            key={pad.tune}
            defaultValue={String(Number(pad.tune.toFixed(2)))}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur();
              }
            }}
            onBlur={(event) => {
              const shown = Number(pad.tune.toFixed(2));
              const value = Number(event.currentTarget.value);
              const tune = Math.max(-MAX_TUNE, Math.min(MAX_TUNE, value));
              event.currentTarget.value = String(tune);
              if (tune !== shown) {
                onChange({ tune });
              }
            }}
          />
          semitones
        </label>
        <span className="opacity-70">
          {pitch === null ? 'No clear note' : `Note: ${formatPitch(pitch + pad.tune)}`}
        </span>
        <button
          type="button"
          className="btn btn-sm sm:ml-auto"
          aria-expanded={isSlicing}
          onClick={() => setIsSlicing(!isSlicing)}
        >
          Slice across pads
        </button>
      </div>

      {isSlicing && (
        <SlicePanel
          settings={sliceSettings}
          slices={sliceKitPad(pad, starts)}
          onChange={setSliceSettings}
          onApply={applySlices}
        />
      )}
    </div>
  );
}

export default KitPadEditor;
