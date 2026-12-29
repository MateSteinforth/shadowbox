import { useState } from 'preact/hooks';
import Icon from '~/components/Icon';
import useSceneName from '~/hooks/useSceneName';

function SceneHeader({
  projectId,
  number,
  bars,
  timeSignature,
}: {
  projectId: string;
  number: number;
  bars: number;
  timeSignature: string;
}) {
  const [isRenaming, setIsRenaming] = useState(false);
  const { sceneName, setSceneName } = useSceneName(projectId, String(number).padStart(2, '0'));

  if (isRenaming) {
    return (
      <input
        className="input input-sm w-full"
        aria-label="Scene name"
        defaultValue={sceneName}
        ref={(element) => element?.focus()}
        onBlur={(event) => {
          setSceneName(event.currentTarget.value);
          setIsRenaming(false);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.currentTarget.blur();
          }
        }}
      />
    );
  }

  return (
    <button
      type="button"
      className="group w-full cursor-pointer text-left"
      title="Rename (only in this app)"
      onClick={() => setIsRenaming(true)}
    >
      <span className="flex items-center gap-1 text-sm font-medium">
        <span className="truncate">{sceneName}</span>
        <Icon name="edit" className="size-3 shrink-0 opacity-40" />
      </span>
      <span className="text-xs opacity-70">
        {bars} {bars === 1 ? 'bar' : 'bars'} · {timeSignature}
      </span>
    </button>
  );
}

export default SceneHeader;
