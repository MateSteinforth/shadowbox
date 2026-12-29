import { useMemo } from 'preact/hooks';
import { getNotes, PatternDoc } from '~/lib/editor/patterns';

function PatternPreview({ pattern, ticksPerBar }: { pattern: PatternDoc; ticksPerBar: number }) {
  const path = useMemo(() => {
    const length = pattern.bars * ticksPerBar;
    return getNotes(pattern)
      .map((note) => {
        const x = (note.tick / length) * 100;
        const width = Math.max(1.2, (note.duration / length) * 100);
        return `M${x.toFixed(2)} ${note.pad * 2 + 1}h${width.toFixed(2)}`;
      })
      .join('');
  }, [pattern, ticksPerBar]);

  return (
    <svg viewBox="0 0 100 24" preserveAspectRatio="none" className="h-6 w-full" aria-hidden="true">
      <path d={path} stroke="currentColor" strokeWidth={1.6} fill="none" />
    </svg>
  );
}

export default PatternPreview;
