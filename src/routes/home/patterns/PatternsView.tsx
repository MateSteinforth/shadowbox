import clsx from 'clsx';
import { useAtom } from 'jotai';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { patternSelectionAtom } from '~/atoms/editor';
import Icon from '~/components/Icon';
import useEditor from '~/hooks/useEditor';
import { GROUP_BACKGROUNDS } from '~/lib/editor/colors';
import {
  createEmptyPattern,
  getPad,
  getPatternIndexes,
  getScenes,
  getTicksPerBar,
} from '~/lib/editor/doc';
import { decodePad } from '~/lib/editor/pads';
import {
  addNotes,
  copyNotes,
  countOtherEvents,
  EditorNote,
  getMaxEvents,
  getNotes,
  getPatternName,
  MAX_BARS,
  PatternDoc,
  removeNotes,
  setPatternBars,
  updateNotes,
} from '~/lib/editor/patterns';
import { noteNumberToName } from '~/lib/parsers';
import { showToast } from '~/lib/toast';
import { getPadDisplayName } from '~/lib/utils';
import { Group } from '~/types/types';
import GroupTabs from '../GroupTabs';
import NoteGrid, { GridRow, NoteDrag } from './NoteGrid';

const GRID_OPTIONS = [
  { label: '1/4', ticks: 96 },
  { label: '1/8', ticks: 48 },
  { label: '1/16', ticks: 24 },
  { label: '1/32', ticks: 12 },
  { label: '1/8 triplet', ticks: 32 },
  { label: '1/16 triplet', ticks: 16 },
];
const ZOOM_LEVELS = [0.35, 0.6, 1, 1.6, 2.5, 4];
const DEFAULT_ZOOM = 2;
const HIGHEST_KEY = 96;
const LOWEST_KEY = 24;
const BLACK_KEYS = [1, 3, 6, 8, 10];
const DEFAULT_VELOCITY = 100;

function PatternsView() {
  const { doc, sounds, canEdit, apply } = useEditor();
  const [selection, setSelection] = useAtom(patternSelectionAtom);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [isSelecting, setIsSelecting] = useState(false);
  const [gridTicks, setGridTicks] = useState(24);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [keysPad, setKeysPad] = useState<number | null>(null);
  const [draftVelocity, setDraftVelocity] = useState<number | null>(null);
  const { group, index } = selection;
  const name = getPatternName(group, index);
  const pattern = doc?.patterns[name];
  const notes = useMemo(() => (pattern ? getNotes(pattern) : []), [pattern]);
  const selectedNotes = notes.filter((note) => selected.has(note.id));

  useEffect(() => {
    setSelected(new Set());
  }, [name]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.matches('input, select, textarea') || !canEdit || selected.size === 0) {
        return;
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault();
        apply((current) => {
          const existing = current.patterns[name];
          return existing
            ? {
                ...current,
                patterns: { ...current.patterns, [name]: removeNotes(existing, selected) },
              }
            : current;
        });
        setSelected(new Set());
      }
      if (event.key === 'Escape') {
        setSelected(new Set());
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [apply, canEdit, name, selected]);

  const scenes = doc ? getScenes(doc) : [];
  const scene =
    scenes.find((s) => s.number === selection.scene && s.patterns[group] === index) ??
    scenes.find((s) => s.patterns[group] === index);
  const ticksPerBar = getTicksPerBar(
    scene?.timeSignature ?? scenes[0]?.timeSignature ?? { numerator: 4, denominator: 4 },
  );
  const bars = pattern?.bars ?? 1;
  const limits = { length: bars * ticksPerBar, bar: ticksPerBar };

  const pads = useMemo(
    () =>
      Array.from({ length: 12 }, (_, pad) => {
        const raw = doc ? getPad(doc, group, pad) : null;
        const settings = raw ? decodePad(raw) : null;
        return {
          label: getPadDisplayName(group, pad),
          name: settings?.soundId
            ? (sounds.get(settings.soundId)?.meta.name ?? `Sample ${settings.soundId}`)
            : '',
          rootNote: settings?.rootNote || 60,
        };
      }),
    [doc?.pads, group, sounds],
  );

  if (!doc) {
    return null;
  }

  const rows: GridRow[] =
    keysPad === null
      ? pads.map((pad, value) => ({ value, label: pad.label, hint: pad.name }))
      : Array.from({ length: HIGHEST_KEY - LOWEST_KEY + 1 }, (_, i) => ({
          value: HIGHEST_KEY - i,
          label: noteNumberToName(HIGHEST_KEY - i),
          isShaded: BLACK_KEYS.includes((HIGHEST_KEY - i) % 12),
        }));
  const visibleNotes = keysPad === null ? notes : notes.filter((note) => note.pad === keysPad);

  const updatePattern = (change: (pattern: PatternDoc) => PatternDoc) => {
    apply((current) => {
      const base = current.patterns[name] ?? createEmptyPattern(current, bars);
      const next = change(base);
      return next === current.patterns[name]
        ? current
        : { ...current, patterns: { ...current.patterns, [name]: next } };
    });
  };

  const changeSelected = (change: (note: EditorNote) => Partial<EditorNote>) => {
    updatePattern((current) => updateNotes(current, selected, change, limits));
  };

  const handleAdd = (rowValue: number, tick: number) => {
    if (!canEdit) {
      return;
    }
    if (!pattern && Object.keys(doc.patterns).length === 0) {
      return;
    }
    if (pattern && pattern.events.length >= getMaxEvents(pattern.dialect)) {
      return;
    }
    const pad = keysPad ?? rowValue;
    const note = keysPad === null ? pads[pad].rootNote : rowValue;
    const isTaken = notes.some((n) => n.pad === pad && n.tick === tick && n.note === note);
    if (isTaken) {
      return;
    }
    const base = pattern ?? createEmptyPattern(doc, bars);
    const result = addNotes(
      base,
      [{ pad, note, tick, velocity: DEFAULT_VELOCITY, duration: gridTicks }],
      limits,
    );
    updatePattern(() => result.pattern);
  };

  const duplicateNotes = (copies: EditorNote[]) => {
    if (!pattern) {
      return;
    }
    const taken = new Set(notes.map((note) => `${note.pad}-${note.note}-${note.tick}`));
    const free = copies.filter((note) => !taken.has(`${note.pad}-${note.note}-${note.tick}`));
    if (pattern.events.length + free.length > getMaxEvents(pattern.dialect)) {
      showToast('This pattern cannot hold that many notes.', 'error');
      return;
    }
    const result = copyNotes(pattern, free, limits);
    if (result.ids.length > 0) {
      updatePattern(() => result.pattern);
      setSelected(new Set(result.ids));
    }
  };

  const handleDrag = (id: number, drag: NoteDrag) => {
    const ids = selected.has(id) ? selected : new Set([id]);
    if (drag.isCopy) {
      duplicateNotes(
        notes
          .filter((note) => ids.has(note.id))
          .map((note) => ({
            ...note,
            tick: note.tick + drag.ticks,
            pad: note.pad + (keysPad === null ? drag.rows : 0),
            note: note.note - (keysPad === null ? 0 : drag.rows),
          })),
      );
      return;
    }
    updatePattern((current) =>
      updateNotes(
        current,
        ids,
        (note) => {
          if (drag.mode === 'resize') {
            return { duration: note.duration + drag.ticks };
          }
          return keysPad === null
            ? { tick: note.tick + drag.ticks, pad: note.pad + drag.rows }
            : { tick: note.tick + drag.ticks, note: note.note - drag.rows };
        },
        limits,
      ),
    );
  };

  const deleteNotes = (ids: Set<number>) => {
    updatePattern((current) => removeNotes(current, ids));
    setSelected((current) => new Set([...current].filter((id) => !ids.has(id))));
  };

  const selectGroup = (nextGroup: Group) => {
    const nextIndex =
      scenes.find((s) => s.number === selection.scene)?.patterns[nextGroup] ??
      getPatternIndexes(doc, nextGroup)[0] ??
      1;
    setKeysPad(null);
    setSelection({ ...selection, group: nextGroup, index: nextIndex });
  };

  const handleBars = (nextBars: number) => {
    updatePattern((current) => setPatternBars(current, nextBars, ticksPerBar));
  };

  const selectionStart = Math.min(...selectedNotes.map((note) => note.tick));
  const selectionEnd = Math.max(...selectedNotes.map((note) => note.tick + note.duration));
  const copyOffset = Math.ceil((selectionEnd - selectionStart) / gridTicks) * gridTicks;
  const nextCopies = selectedNotes
    .map((note) => ({ ...note, tick: note.tick + copyOffset }))
    .filter((note) => note.tick < limits.length);

  const automationCount = pattern ? countOtherEvents(pattern) : 0;
  const velocity = draftVelocity ?? selectedNotes[0]?.velocity ?? DEFAULT_VELOCITY;
  const indexes = [...new Set([index, ...getPatternIndexes(doc, group)])].sort((a, b) => a - b);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <GroupTabs value={group} onChange={selectGroup} />
        <select
          className="select select-sm w-32"
          aria-label="Pattern"
          value={String(index)}
          onChange={(event) =>
            setSelection({ ...selection, index: Number(event.currentTarget.value) })
          }
        >
          {indexes.map((value) => (
            <option key={value} value={String(value)}>
              Pattern {group.toUpperCase()}
              {value}
            </option>
          ))}
        </select>
        <div className="join">
          <button
            type="button"
            className="btn btn-sm btn-square join-item"
            aria-label="One bar less"
            disabled={!canEdit || !pattern || bars <= 1}
            onClick={() => handleBars(bars - 1)}
          >
            <Icon name="minus" className="size-4" />
          </button>
          <span className="join-item flex w-16 items-center justify-center border-y border-base-300 bg-base-100 text-sm">
            {bars} {bars === 1 ? 'bar' : 'bars'}
          </span>
          <button
            type="button"
            className="btn btn-sm btn-square join-item"
            aria-label="One bar more"
            disabled={!canEdit || !pattern || bars >= MAX_BARS}
            onClick={() => handleBars(bars + 1)}
          >
            <Icon name="plus" className="size-4" />
          </button>
        </div>
        <select
          className="select select-sm w-32"
          aria-label="Show"
          value={keysPad === null ? '' : String(keysPad)}
          onChange={(event) => {
            const { value } = event.currentTarget;
            setSelected(new Set());
            setKeysPad(value === '' ? null : Number(value));
          }}
        >
          <option value="">All pads</option>
          {pads.map((pad, value) => (
            <option key={value} value={String(value)}>
              Keys: {pad.label} {pad.name}
            </option>
          ))}
        </select>
        <select
          className="select select-sm w-30"
          aria-label="Grid"
          value={String(gridTicks)}
          onChange={(event) => setGridTicks(Number(event.currentTarget.value))}
        >
          {GRID_OPTIONS.map((option) => (
            <option key={option.ticks} value={String(option.ticks)}>
              {option.label}
            </option>
          ))}
        </select>
        <div className="join">
          <button
            type="button"
            className="btn btn-sm btn-square join-item"
            aria-label="Zoom out"
            disabled={zoom === 0}
            onClick={() => setZoom(zoom - 1)}
          >
            <Icon name="minus" className="size-4" />
          </button>
          <span className="join-item flex items-center border-y border-base-300 bg-base-100 px-2 text-sm">
            Zoom
          </span>
          <button
            type="button"
            className="btn btn-sm btn-square join-item"
            aria-label="Zoom in"
            disabled={zoom === ZOOM_LEVELS.length - 1}
            onClick={() => setZoom(zoom + 1)}
          >
            <Icon name="plus" className="size-4" />
          </button>
        </div>
      </div>

      <NoteGrid
        key={`${name}-${keysPad}`}
        rows={rows}
        rowHeight={keysPad === null ? 32 : 20}
        notes={visibleNotes}
        selected={new Set(selectedNotes.map((note) => note.id))}
        getRow={(note) => (keysPad === null ? note.pad : HIGHEST_KEY - note.note)}
        length={limits.length}
        ticksPerBar={ticksPerBar}
        gridTicks={gridTicks}
        zoom={ZOOM_LEVELS[zoom]}
        color={GROUP_BACKGROUNDS[group]}
        disabled={!canEdit}
        isSelecting={isSelecting}
        getPlayTick={(position, ticks) => {
          if (!position) {
            return ticks % limits.length;
          }
          return position.scene.patterns[group] === index ? position.tick % limits.length : null;
        }}
        onAdd={handleAdd}
        onSelect={setSelected}
        onDrag={handleDrag}
        onDelete={(id) => deleteNotes(new Set([id]))}
      />

      <div className="flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        {canEdit && (
          <button
            type="button"
            className={clsx('btn btn-sm', isSelecting && 'btn-primary')}
            aria-pressed={isSelecting}
            title="Tap notes or drag across the grid to select them"
            onClick={() => setIsSelecting(!isSelecting)}
          >
            Select
          </button>
        )}
        {selectedNotes.length > 0 && canEdit ? (
          <>
            <span className="font-medium">
              {selectedNotes.length} {selectedNotes.length === 1 ? 'note' : 'notes'}
            </span>
            <label className="flex items-center gap-2">
              Velocity
              <input
                type="range"
                className="range range-sm range-primary w-32"
                min={1}
                max={127}
                value={velocity}
                onInput={(event) => setDraftVelocity(Number(event.currentTarget.value))}
                onChange={(event) => {
                  const value = Number(event.currentTarget.value);
                  setDraftVelocity(null);
                  changeSelected(() => ({ velocity: value }));
                }}
              />
              <span className="w-7 tabular-nums">{velocity}</span>
            </label>
            <div className="flex items-center gap-1">
              Pitch
              <button
                type="button"
                className="btn btn-sm btn-square"
                aria-label="Semitone down"
                onClick={() => changeSelected((note) => ({ note: note.note - 1 }))}
              >
                <Icon name="minus" className="size-4" />
              </button>
              <span className="w-9 text-center">{noteNumberToName(selectedNotes[0].note)}</span>
              <button
                type="button"
                className="btn btn-sm btn-square"
                aria-label="Semitone up"
                onClick={() => changeSelected((note) => ({ note: note.note + 1 }))}
              >
                <Icon name="plus" className="size-4" />
              </button>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                changeSelected((note) => ({
                  tick: (Math.round(note.tick / gridTicks) * gridTicks) % limits.length,
                }))
              }
            >
              Quantize
            </button>
            <button
              type="button"
              className="btn btn-sm"
              title="Put a copy right after the selection"
              disabled={nextCopies.length === 0}
              onClick={() => duplicateNotes(nextCopies)}
            >
              <Icon name="copy" className="size-4" />
              Duplicate
            </button>
            <button type="button" className="btn btn-sm" onClick={() => deleteNotes(selected)}>
              <Icon name="trash" className="size-4" />
              Delete
            </button>
          </>
        ) : (
          <span className="min-w-60 flex-1 opacity-70">
            {canEdit
              ? 'Click the grid to add a note, click a note to delete it. Drag it to move it, Alt + drag to copy it, drag its right edge to change its length. Drag across the grid to select several (on a touch screen, press Select first).'
              : `${notes.length} notes`}
          </span>
        )}
        {canEdit && visibleNotes.length > 0 && selectedNotes.length < visibleNotes.length && (
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setSelected(new Set(visibleNotes.map((note) => note.id)))}
          >
            Select all
          </button>
        )}
        {automationCount > 0 && (
          <span className="opacity-70">Recorded fader moves are kept as they are.</span>
        )}
      </div>
    </div>
  );
}

export default PatternsView;
