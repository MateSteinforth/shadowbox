import { useAtomValue } from 'jotai';
import { useEffect, useRef, useState } from 'preact/hooks';
import { transportAtom } from '~/atoms/editor';
import { getAudioContext, startAudio } from '~/lib/workspace/player';

type Playing = {
  source: AudioBufferSourceNode;
  gain: GainNode;
  startedAt: number;
  duration: number;
};

const FADE_SECONDS = 0.005;
const START_DELAY_SECONDS = 0.05;

function useLoopPlayer(render: (() => { channels: Float32Array[]; sampleRate: number }) | null) {
  const transport = useAtomValue(transportAtom);
  const [isPlaying, setIsPlaying] = useState(false);
  const playingRef = useRef<Playing | null>(null);

  const stopSource = (at: number) => {
    const playing = playingRef.current;
    playingRef.current = null;
    if (playing) {
      playing.gain.gain.setValueAtTime(1, at);
      playing.gain.gain.linearRampToValueAtTime(0, at + FADE_SECONDS);
      playing.source.stop(at + FADE_SECONDS);
    }
  };

  const startSource = (shouldAlign: boolean) => {
    if (!render) {
      return;
    }
    const audio = getAudioContext();
    const { channels, sampleRate } = render();
    const buffer = audio.createBuffer(channels.length, channels[0].length, sampleRate);
    channels.forEach((data, index) => {
      buffer.copyToChannel(data as Float32Array<ArrayBuffer>, index);
    });
    const previous = playingRef.current;
    const barTime =
      shouldAlign && transport && 'getNextBarTime' in transport
        ? (transport as { getNextBarTime: () => number }).getNextBarTime()
        : null;
    const now = audio.currentTime + START_DELAY_SECONDS;
    const isSwap =
      !shouldAlign && !!previous && Math.abs(previous.duration - buffer.duration) < 0.001;
    const at = isSwap ? Math.max(now, previous.startedAt) : Math.max(now, barTime ?? now);
    const offset = isSwap ? (at - previous.startedAt) % buffer.duration : 0;
    stopSource(at);

    const source = audio.createBufferSource();
    const gain = audio.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain).connect(audio.destination);
    source.start(at, offset);
    playingRef.current = { source, gain, startedAt: at - offset, duration: buffer.duration };
  };

  const stop = () => {
    stopSource(getAudioContext().currentTime);
    setIsPlaying(false);
  };

  const play = async () => {
    await startAudio();
    startSource(true);
    setIsPlaying(true);
  };

  useEffect(() => {
    if (!playingRef.current) {
      return;
    }
    if (render) {
      startSource(false);
    } else {
      stop();
    }
  }, [render]);

  useEffect(() => {
    if (playingRef.current) {
      startSource(true);
    }
  }, [transport]);

  useEffect(
    () => () => {
      if (playingRef.current) {
        stopSource(getAudioContext().currentTime);
      }
    },
    [],
  );

  const getProgress = () => {
    const playing = playingRef.current;
    if (!playing) {
      return null;
    }
    const elapsed = getAudioContext().currentTime - playing.startedAt;
    return elapsed < 0 ? null : (elapsed % playing.duration) / playing.duration;
  };

  return { isPlaying, play, stop, getProgress };
}

export default useLoopPlayer;
