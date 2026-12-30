import { useState } from 'preact/hooks';
import { detectPitch, getNoteName, getTuneTo } from '~/lib/audio/pitch';
import { getKitPadMono, getNormalizeGain, KIT_SAMPLE_RATE, Kit, KitPad } from '~/lib/editor/kit';
import { showToast } from '~/lib/toast';

function KitTools({
  kit,
  updateAll,
}: {
  kit: Kit;
  updateAll: (getChange: (pad: KitPad) => Partial<KitPad> | null) => void;
}) {
  const [rootNote, setRootNote] = useState(0);
  const pads = kit.filter((pad) => pad !== null);

  const tuneAll = () => {
    const tunes = new Map<string, number>();
    let unclear = 0;
    for (const pad of pads) {
      const pitch = detectPitch(getKitPadMono(pad), KIT_SAMPLE_RATE);
      if (pitch === null) {
        unclear += 1;
      } else {
        tunes.set(pad.id, getTuneTo(pitch, rootNote));
      }
    }
    updateAll((pad) => {
      const tune = tunes.get(pad.id);
      return tune === undefined ? null : { tune };
    });

    const note = getNoteName(rootNote);
    const tuned = tunes.size > 0 ? `${tunes.size} tuned to ${note}.` : 'Nothing was tuned.';
    showToast(
      unclear > 0
        ? `${tuned} ${unclear} without a clear note ${unclear === 1 ? 'stays' : 'stay'} as is.`
        : tuned,
      tunes.size > 0 ? 'info' : 'error',
    );
  };

  return (
    <div className="mt-1 flex flex-col gap-2 border-t border-base-300 pt-3">
      <h2 className="text-sm font-semibold">All samples in the kit</h2>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="btn btn-sm"
          onClick={() =>
            updateAll((pad) => {
              const gain = getNormalizeGain(pad);
              return gain === null ? null : { gain };
            })
          }
        >
          Normalize all
        </button>
        <div className="join">
          <button
            type="button"
            className="btn btn-sm join-item"
            title="Finds the note of each sample and moves it to the nearest one you choose. Like tape, this also makes it a bit shorter or longer."
            onClick={tuneAll}
          >
            Tune all to
          </button>
          <select
            className="select select-sm join-item w-18"
            aria-label="Root note"
            value={String(rootNote)}
            onChange={(event) => setRootNote(Number(event.currentTarget.value))}
          >
            {Array.from({ length: 12 }, (_, note) => (
              <option key={note} value={String(note)}>
                {getNoteName(note)}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          disabled={pads.every((pad) => pad.gain === null && pad.tune === 0)}
          onClick={() => updateAll(() => ({ gain: null, tune: 0 }))}
        >
          Reset all
        </button>
      </div>
      <p className="text-sm opacity-70">Drums without a clear note stay as they are.</p>
    </div>
  );
}

export default KitTools;
