import { useAtom } from 'jotai';
import { useEffect, useRef } from 'preact/hooks';
import { swingAtom, timingStrengthAtom } from '~/atoms/timing';
import { getMaxEvents, NoteLimits, PatternDoc } from '~/lib/editor/patterns';
import {
  canSwing,
  fillNotes,
  getGridLabel,
  humanizeNotes,
  MAX_SWING,
  quantizeNotes,
  STRAIGHT,
  ToolContext,
  varyNotes,
} from '~/lib/editor/timing';

type Tool = (pattern: PatternDoc, context: ToolContext) => PatternDoc;

const TOOLS: { label: string; title: string; tool: Tool }[] = [
  {
    label: 'Humanize',
    title: 'Small random changes of timing and velocity. Press again for another try.',
    tool: humanizeNotes,
  },
  {
    label: 'Vary',
    title: 'Drops, moves and adds a few notes. Press again for another variation.',
    tool: varyNotes,
  },
  {
    label: 'Fill',
    title: 'Writes a fill into the last half bar. Press again for another fill.',
    tool: fillNotes,
  },
];

function TimingTools({
  pattern,
  selected,
  noteCount,
  gridTicks,
  limits,
  onChange,
}: {
  pattern: PatternDoc;
  selected: Set<number>;
  noteCount: number;
  gridTicks: number;
  limits: NoteLimits;
  onChange: (pattern: PatternDoc) => void;
}) {
  const [strength, setStrength] = useAtom(timingStrengthAtom);
  const [swing, setSwing] = useAtom(swingAtom);
  const lastRef = useRef<{ tool: Tool; source: PatternDoc; result: PatternDoc } | null>(null);
  const ids = selected.size > 0 ? selected : null;
  const isDisabled = noteCount === 0;
  const hasSwing = canSwing(gridTicks);

  const quantize = () => {
    if (!isDisabled) {
      onChange(
        quantizeNotes(pattern, ids, { grid: gridTicks, strength: strength / 100, swing }, limits),
      );
    }
  };
  const quantizeRef = useRef(quantize);
  quantizeRef.current = quantize;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isTyping = (event.target as HTMLElement).matches(
        'input:not([type=range]), select, textarea',
      );
      if (
        event.key.toLowerCase() === 'q' &&
        !isTyping &&
        !event.repeat &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        event.preventDefault();
        quantizeRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const runTool = (tool: Tool) => {
    const last = lastRef.current;
    const source = last?.tool === tool && last.result === pattern ? last.source : pattern;
    const result = tool(source, {
      ids,
      grid: gridTicks,
      limits,
      maxEvents: getMaxEvents(pattern.dialect),
    });
    lastRef.current = { tool, source, result };
    onChange(result);
  };

  return (
    <section
      className="flex flex-wrap items-center gap-x-5 gap-y-3 border border-line bg-base-100 p-3 text-sm"
      aria-label="Timing"
    >
      <button
        type="button"
        className="btn btn-sm btn-neutral"
        title="Shortcut: Q"
        disabled={isDisabled}
        onClick={quantize}
      >
        Quantize to {getGridLabel(gridTicks)}
      </button>
      <label className="flex items-center gap-2">
        Strength
        <input
          type="range"
          className="range range-sm range-primary w-28"
          min={10}
          max={100}
          step={10}
          value={strength}
          onInput={(event) => setStrength(Number(event.currentTarget.value))}
        />
        <span className="w-10 tabular-nums">{strength}%</span>
      </label>
      <label className="flex items-center gap-2" title="50% is straight, 66% is a triplet feel">
        Swing
        <input
          type="range"
          className="range range-sm range-primary w-28"
          min={STRAIGHT}
          max={MAX_SWING}
          value={hasSwing ? swing : STRAIGHT}
          disabled={!hasSwing}
          onInput={(event) => setSwing(Number(event.currentTarget.value))}
        />
        <span className="w-10 tabular-nums">{hasSwing ? swing : STRAIGHT}%</span>
      </label>
      <div className="join">
        {TOOLS.map(({ label, title, tool }) => (
          <button
            type="button"
            key={label}
            className="btn btn-sm join-item"
            title={title}
            disabled={isDisabled}
            onClick={() => runTool(tool)}
          >
            {label}
          </button>
        ))}
      </div>
      <span className="opacity-70">
        Applies to{' '}
        {ids ? `${noteCount} selected ${noteCount === 1 ? 'note' : 'notes'}` : 'all notes'}
      </span>
    </section>
  );
}

export default TimingTools;
