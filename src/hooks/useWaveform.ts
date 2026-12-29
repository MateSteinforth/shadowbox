import { useQuery } from '@tanstack/react-query';
import { useState } from 'preact/hooks';
import { loadWaveform } from '~/lib/editor/samples';
import { Sound } from '~/types/types';

function useWaveform(sound: Sound | undefined) {
  const [progress, setProgress] = useState(0);
  const query = useQuery({
    queryKey: ['waveform', sound?.id, sound?.meta.crc, sound?.fileNode.fileSize],
    queryFn: () => {
      setProgress(0);
      return sound ? loadWaveform(sound, setProgress) : null;
    },
    enabled: !!sound,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });

  return { waveform: query.data ?? null, error: query.error, progress };
}

export default useWaveform;
