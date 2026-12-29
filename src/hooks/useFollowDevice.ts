import { useAtom, useAtomValue } from 'jotai';
import { useEffect, useRef } from 'preact/hooks';
import { devicePadHitAtom, padSelectionAtom } from '~/atoms/editor';
import { Group } from '~/types/types';

function useFollowDevice({
  isEnabled = true,
  onPlayed,
}: {
  isEnabled?: boolean;
  onPlayed?: (group: Group, pad: number) => void;
} = {}) {
  const hit = useAtomValue(devicePadHitAtom);
  const [selection, setSelection] = useAtom(padSelectionAtom);
  const seenRef = useRef(hit);

  useEffect(() => {
    if (!hit || hit === seenRef.current) {
      return;
    }
    seenRef.current = hit;
    if (!isEnabled) {
      return;
    }
    const { group, pad } = hit;
    const isSame = group === selection.group && (pad === null || selection.pads[0] === pad);
    if (!isSame) {
      setSelection({ group, pads: [pad ?? 0] });
    }
    if (pad !== null) {
      onPlayed?.(group, pad);
    }
  }, [hit]);
}

export default useFollowDevice;
