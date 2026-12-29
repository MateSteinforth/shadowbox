import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { Waveform } from '~/lib/editor/samples';

type Playback = {
  source: AudioBufferSourceNode;
  startedAt: number;
  from: number;
  to: number;
};

function useSamplePlayer() {
  const [position, setPosition] = useState<number | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const playbackRef = useRef<Playback | null>(null);
  const frameRef = useRef(0);

  const stop = useCallback(() => {
    cancelAnimationFrame(frameRef.current);
    const playback = playbackRef.current;
    playbackRef.current = null;
    if (playback) {
      playback.source.onended = null;
      playback.source.stop();
    }
    setPosition(null);
  }, []);

  const play = async (waveform: Waveform, sampleRate: number, from: number, to: number) => {
    stop();
    const context = contextRef.current ?? new AudioContext();
    contextRef.current = context;
    await context.resume();
    if (context.state === 'closed') {
      return;
    }

    const { channels } = waveform;
    const buffer = context.createBuffer(channels.length, channels[0].length, sampleRate);
    channels.forEach((data, index) => {
      buffer.copyToChannel(data, index);
    });
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.onended = stop;
    source.start(0, from / sampleRate, (to - from) / sampleRate);
    const playback = { source, startedAt: context.currentTime, from, to };
    playbackRef.current = playback;

    const updatePosition = () => {
      if (playbackRef.current !== playback) {
        return;
      }
      const elapsed = (context.currentTime - playback.startedAt) * sampleRate;
      setPosition(Math.min(to, from + elapsed));
      frameRef.current = requestAnimationFrame(updatePosition);
    };
    updatePosition();
  };

  useEffect(
    () => () => {
      stop();
      contextRef.current?.close();
    },
    [stop],
  );

  return { position, isPlaying: position !== null, play, stop };
}

export default useSamplePlayer;
