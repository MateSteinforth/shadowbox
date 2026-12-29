import { useSetAtom } from 'jotai';
import { useLocation } from 'wouter-preact';
import { PatternSelection, patternSelectionAtom } from '~/atoms/editor';
import { PATHS } from '~/lib/paths';

function useOpenPattern() {
  const [, navigate] = useLocation();
  const setSelection = useSetAtom(patternSelectionAtom);

  return (selection: PatternSelection) => {
    setSelection(selection);
    navigate(PATHS.PATTERNS);
  };
}

export default useOpenPattern;
