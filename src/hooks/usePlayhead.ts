import { useEffect, useState } from 'preact/hooks';

export type PlayheadRequest = {
  from: number;
  to: number;
  speed: number;
};

function usePlayhead(request: PlayheadRequest | null, sampleRate: number) {
  const [position, setPosition] = useState<number | null>(null);

  useEffect(() => {
    if (!request) {
      setPosition(null);
      return;
    }
    const startedAt = performance.now();
    let frame = 0;
    const update = () => {
      const elapsed = ((performance.now() - startedAt) / 1000) * sampleRate * request.speed;
      const next = request.from + elapsed;
      if (next >= request.to) {
        setPosition(null);
        return;
      }
      setPosition(next);
      frame = requestAnimationFrame(update);
    };
    update();

    return () => cancelAnimationFrame(frame);
  }, [request, sampleRate]);

  return position;
}

export default usePlayhead;
