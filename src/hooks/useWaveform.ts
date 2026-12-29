import { useQuery } from '@tanstack/react-query';
import { useState } from 'preact/hooks';
import { loadWaveform } from '~/lib/editor/samples';
import { Sound } from '~/types/types';

export function getWaveformQuery(sound: Sound | undefined, onProgress: (ratio: number) => void) {
  return {
    queryKey: ['waveform', sound?.id, sound?.meta.crc, sound?.fileNode.fileSize],
    queryFn: () => {
      onProgress(0);
      return sound ? loadWaveform(sound, onProgress) : null;
    },
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 5 * 60_000,
    retry: false,
  };
}

function useWaveform(sound: Sound | undefined) {
  const [progress, setProgress] = useState(0);
  const query = useQuery({
    ...getWaveformQuery(sound, setProgress),
    enabled: !!sound,
    refetchOnWindowFocus: false,
  });

  return { waveform: query.data ?? null, error: query.error, progress };
}

export default useWaveform;
