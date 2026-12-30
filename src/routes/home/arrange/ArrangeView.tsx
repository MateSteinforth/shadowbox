import clsx from 'clsx';
import { useAtomValue } from 'jotai';
import { useState } from 'preact/hooks';
import { workspaceOpenAtom } from '~/atoms/workspace';
import Icon from '~/components/Icon';
import useCustomSceneNames from '~/hooks/useCustomSceneNames';
import useEditor from '~/hooks/useEditor';
import useOpenPattern from '~/hooks/useOpenPattern';
import usePlayingSection from '~/hooks/usePlayingSection';
import useProject from '~/hooks/useProject';
import useSceneName from '~/hooks/useSceneName';
import { GROUPS } from '~/lib/constants';
import { GROUP_BACKGROUNDS } from '~/lib/editor/colors';
import {
  createEmptyPattern,
  getFreePatternIndex,
  getPatternIndexes,
  getScenes,
  getTicksPerBar,
} from '~/lib/editor/doc';
import { clonePattern, getPatternName } from '~/lib/editor/patterns';
import { getSceneBars } from '~/lib/editor/playback';
import {
  deleteScene,
  getSong,
  insertScene,
  MAX_SCENES,
  setScenePattern,
  setSong,
} from '~/lib/editor/scenes';
import { Group } from '~/types/types';
import PlaybackLine from '../PlaybackLine';
import PatternPreview from './PatternPreview';
import SceneHeader from './SceneHeader';
import SongStrip from './SongStrip';

type Cell = {
  scene: number;
  group: Group;
};

function formatDuration(seconds: number) {
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function ArrangeView() {
  const { session, doc, canEdit, apply } = useEditor();
  const isWorkspace = useAtomValue(workspaceOpenAtom);
  const [cell, setCell] = useState<Cell>({ scene: 1, group: 'a' });
  const openPattern = useOpenPattern();
  const playing = usePlayingSection();
  const projectId = session?.projectId ?? '';
  const { data } = useProject(projectId);
  const { getSceneName, shiftSceneNames } = useSceneName(projectId);
  useCustomSceneNames(projectId);

  if (!doc) {
    return null;
  }

  const scenes = getScenes(doc);
  if (!doc.scenes || scenes.length === 0) {
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <h1 className="mb-2 text-lg font-semibold">No scenes yet</h1>
        <p>
          Commit a scene on the device once (SHIFT + MAIN), then reload the project. You can already
          edit patterns and pads.
        </p>
      </div>
    );
  }

  const song = getSong(doc.scenes);
  const songScenes = scenes.map((scene) => ({
    number: scene.number,
    name: getSceneName(String(scene.number).padStart(2, '0')),
    bars: getSceneBars(doc, scene),
  }));
  const bpm = data?.settings.bpm || 120;
  const songTicks = song.reduce((sum, number) => {
    const scene = scenes[number - 1];
    return scene ? sum + getSceneBars(doc, scene) * getTicksPerBar(scene.timeSignature) : sum;
  }, 0);

  const activeScene = scenes[Math.min(cell.scene, scenes.length) - 1];
  const { group } = cell;
  const activeIndex = activeScene.patterns[group];
  const activeName = getPatternName(group, activeIndex);
  const activePattern = doc.patterns[activeName];
  const freeIndex = getFreePatternIndex(doc, group);
  const hasPatterns = Object.keys(doc.patterns).length > 0;

  const updateScenes = (change: (scenes: Uint8Array) => Uint8Array, countDelta = 0) => {
    apply((current) =>
      current.scenes
        ? {
            ...current,
            scenes: change(current.scenes),
            sceneCount: current.sceneCount + countDelta,
          }
        : current,
    );
  };

  const addPattern = (shouldCopy: boolean) => {
    if (freeIndex === null) {
      return;
    }
    const pattern =
      shouldCopy && activePattern
        ? clonePattern(activePattern)
        : createEmptyPattern(doc, activePattern?.bars ?? 1);

    apply((current) =>
      current.scenes
        ? {
            ...current,
            patterns: { ...current.patterns, [getPatternName(group, freeIndex)]: pattern },
            scenes: setScenePattern(current.scenes, activeScene.number, group, freeIndex),
          }
        : current,
    );
  };

  const handleDeleteScene = () => {
    updateScenes((data) => deleteScene(data, scenes.length, activeScene.number), -1);
    if (canEdit) {
      shiftSceneNames(activeScene.number, scenes.length, -1);
      setCell({ ...cell, scene: Math.max(1, activeScene.number - 1) });
    }
  };

  const handleDuplicateScene = () => {
    const position = activeScene.number + 1;
    updateScenes((data) => insertScene(data, scenes.length, activeScene.number, position), 1);
    if (canEdit) {
      shiftSceneNames(position, scenes.length, 1);
      setCell({ ...cell, scene: position });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <SongStrip
        song={song}
        scenes={songScenes}
        summary={`${song.length} ${song.length === 1 ? 'part' : 'parts'}, ${formatDuration((songTicks / 96) * (60 / bpm))} at ${bpm} BPM.${isWorkspace ? '' : ' Turn on song mode on the device to play it.'}`}
        disabled={!canEdit}
        playingIndex={playing?.songIndex ?? null}
        onChange={(next) => updateScenes((data) => setSong(data, next))}
      />

      <section className="card border border-line bg-base-100 p-3 md:p-4">
        <div className="mb-2 flex min-h-8 flex-wrap items-center gap-2">
          <h2 className="font-semibold">Scenes</h2>
          <span className="text-sm opacity-70">
            Scene {activeScene.number}, group {group.toUpperCase()}
          </span>
          <select
            className="select select-sm w-32"
            aria-label="Pattern"
            value={String(activeIndex)}
            disabled={!canEdit}
            onChange={(event) => {
              const index = Number(event.currentTarget.value);
              updateScenes((data) => setScenePattern(data, activeScene.number, group, index));
            }}
          >
            {[...new Set([activeIndex, ...getPatternIndexes(doc, group)])]
              .sort((a, b) => a - b)
              .map((index) => (
                <option key={index} value={String(index)}>
                  Pattern {group.toUpperCase()}
                  {index}
                </option>
              ))}
          </select>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => openPattern({ group, index: activeIndex, scene: activeScene.number })}
          >
            <Icon name="edit" className="size-4" />
            {canEdit ? 'Edit notes' : 'View notes'}
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                className="btn btn-sm"
                disabled={freeIndex === null || !hasPatterns}
                onClick={() => addPattern(false)}
              >
                New pattern
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={freeIndex === null || !activePattern}
                onClick={() => addPattern(true)}
              >
                Copy pattern
              </button>
            </>
          )}
          {canEdit && (
            <div className="ml-auto flex gap-1">
              <button
                type="button"
                className="btn btn-sm"
                disabled={scenes.length >= MAX_SCENES}
                onClick={handleDuplicateScene}
              >
                <Icon name="copy" className="size-4" />
                Duplicate scene {activeScene.number}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-square"
                aria-label={`Delete scene ${activeScene.number}`}
                title={`Delete scene ${activeScene.number}`}
                disabled={scenes.length === 1}
                onClick={handleDeleteScene}
              >
                <Icon name="trash" className="size-4" />
              </button>
            </div>
          )}
        </div>

        <div className="-mx-3 overflow-x-auto px-3 pb-2 md:-mx-4 md:px-4">
          <div
            className="grid w-max gap-1.5"
            style={{ gridTemplateColumns: `1.75rem repeat(${scenes.length}, 8.5rem)` }}
          >
            <span className="sticky left-0 z-10 bg-base-100" />
            {scenes.map((scene) => (
              <div
                key={scene.number}
                data-playing={playing?.scene === scene.number}
                className={clsx(
                  'min-w-0 rounded-t-field border-b-2 px-1 pb-1',
                  playing?.scene === scene.number ? 'border-accent' : 'border-transparent',
                )}
              >
                <SceneHeader
                  key={`${projectId}-${scene.number}-${songScenes[scene.number - 1].name}`}
                  projectId={projectId}
                  number={scene.number}
                  bars={songScenes[scene.number - 1].bars}
                  timeSignature={`${scene.timeSignature.numerator}/${scene.timeSignature.denominator}`}
                />
              </div>
            ))}
            {GROUPS.map(({ id, name }) => [
              <span
                key={`label-${id}`}
                className="sticky left-0 z-10 flex items-center justify-center bg-base-100 font-semibold"
              >
                {name}
              </span>,
              ...scenes.map((scene) => {
                const index = scene.patterns[id];
                const pattern = doc.patterns[getPatternName(id, index)];
                const isActive = scene.number === activeScene.number && id === group;
                return (
                  <button
                    type="button"
                    key={`${id}-${scene.number}`}
                    aria-pressed={isActive}
                    aria-label={`Scene ${scene.number}, group ${name}, pattern ${index}`}
                    className={clsx(
                      'relative flex h-14 cursor-pointer flex-col justify-between overflow-hidden rounded-field border bg-base-200 px-2 py-1.5 pl-3 text-left',
                      isActive ? 'border-primary ring-1 ring-primary' : 'border-line',
                    )}
                    onClick={() => setCell({ scene: scene.number, group: id })}
                    onDblClick={() => openPattern({ group: id, index, scene: scene.number })}
                  >
                    <span
                      className={clsx('absolute inset-y-0 left-0 w-1', GROUP_BACKGROUNDS[id])}
                    />
                    <span className="flex w-full justify-between text-xs">
                      <span className="font-medium">
                        {name}
                        {index}
                      </span>
                      <span className="opacity-70">
                        {pattern
                          ? `${pattern.bars} ${pattern.bars === 1 ? 'bar' : 'bars'}`
                          : 'empty'}
                      </span>
                    </span>
                    {pattern && (
                      <PatternPreview
                        pattern={pattern}
                        ticksPerBar={getTicksPerBar(scene.timeSignature)}
                      />
                    )}
                    {pattern && playing?.scene === scene.number && (
                      <PlaybackLine
                        getLeft={(position) => {
                          const length = pattern.bars * getTicksPerBar(scene.timeSignature);
                          return position && position.scene.number === scene.number
                            ? `calc(0.75rem + ${(position.tick % length) / length} * (100% - 1.25rem))`
                            : null;
                        }}
                      />
                    )}
                  </button>
                );
              }),
            ])}
          </div>
        </div>
      </section>
    </div>
  );
}

export default ArrangeView;
