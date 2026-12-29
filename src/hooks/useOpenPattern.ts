import { useSetAtom } from 'jotai';
import { activeViewAtom, PatternSelection, patternSelectionAtom } from '~/atoms/editor';

function useOpenPattern() {
  const setView = useSetAtom(activeViewAtom);
  const setSelection = useSetAtom(patternSelectionAtom);

  return (selection: PatternSelection) => {
    setSelection(selection);
    setView('patterns');
  };
}

export default useOpenPattern;
