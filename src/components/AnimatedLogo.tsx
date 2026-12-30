import { useEffect, useRef } from 'preact/hooks';
import framesUrl from '~/assets/logo-frames.bin?url';
import Logo from './Logo';

const SIZE = 1911;
const GRID = 48;
const FRAME_BYTES = (GRID * GRID) / 8;
const FRAME_MS = 40;
const FIRST_DOT = 60;
const DOT_DISTANCE = 28;
const DOT_RADIUS = 12;
const OUTLINE = 'M0 0H1436L1911 476V1911H476L0 1436Z';
const RIGHT_PANEL = 'M1436 67V1402L1872 1837V503Z';
const BOTTOM_PANEL = 'M68 1436L503 1872H1838L1403 1436Z';

let framesRequest: Promise<Uint8Array> | null = null;

async function fetchFrames() {
  const response = await fetch(framesUrl);
  if (!response.ok || !response.body) {
    throw new Error('The logo animation could not be loaded.');
  }
  const stream = response.body.pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function loadFrames() {
  framesRequest ??= fetchFrames().catch((error) => {
    framesRequest = null;
    throw error;
  });
  return framesRequest;
}

function drawFrame(canvas: HTMLCanvasElement, box: Path2D, frames: Uint8Array, frame: number) {
  const size = Math.round(canvas.clientWidth * window.devicePixelRatio);
  const context = canvas.getContext('2d');
  if (!context || size === 0) {
    return;
  }
  if (canvas.width !== size) {
    canvas.width = size;
    canvas.height = size;
  }
  const path = new Path2D(box);
  for (let index = 0; index < GRID * GRID; index += 1) {
    const byte = frames[frame * FRAME_BYTES + (index >> 3)];
    if ((byte >> (7 - (index & 7))) & 1) {
      const x = FIRST_DOT + (index % GRID) * DOT_DISTANCE;
      const y = FIRST_DOT + Math.floor(index / GRID) * DOT_DISTANCE;
      path.moveTo(x + DOT_RADIUS, y);
      path.arc(x, y, DOT_RADIUS, 0, Math.PI * 2);
    }
  }
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, size, size);
  context.scale(size / SIZE, size / SIZE);
  context.fillStyle = getComputedStyle(canvas).color;
  context.fill(path, 'evenodd');
}

function AnimatedLogo({ className }: { className: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let request = 0;
    let isDone = false;
    let lastFrame = -1;
    const box = new Path2D(OUTLINE + RIGHT_PANEL + BOTTOM_PANEL);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

    loadFrames()
      .then((frames) => {
        const frameCount = Math.floor(frames.length / FRAME_BYTES);
        const step = (now: number) => {
          const canvas = canvasRef.current;
          if (isDone || !canvas) {
            return;
          }
          const frame = motion.matches ? 0 : Math.floor(now / FRAME_MS) % frameCount;
          if (frame !== lastFrame || motion.matches) {
            lastFrame = frame;
            drawFrame(canvas, box, frames, frame);
            fallbackRef.current?.setAttribute('hidden', '');
          }
          request = requestAnimationFrame(step);
        };
        request = requestAnimationFrame(step);
      })
      .catch((error) => console.warn(error));

    return () => {
      isDone = true;
      cancelAnimationFrame(request);
    };
  }, []);

  return (
    <div className={`relative shrink-0 ${className}`} aria-hidden="true">
      <div ref={fallbackRef}>
        <Logo className="absolute inset-0 size-full" />
      </div>
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
    </div>
  );
}

export default AnimatedLogo;
