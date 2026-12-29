import { useCallback, useEffect } from 'preact/hooks';
import useCustomSceneNames from '~/hooks/useCustomSceneNames';
import usePersistedState from '~/hooks/usePersistedState.ts';

function getSceneNameKey(name: string) {
  return `_s${name}_scene_name`;
}

export function getDefaultSceneName(name: string) {
  return `SCENE ${name}`;
}

export function getCustomSceneNames(
  projectId: string,
  sceneNames: string[],
): Record<string, string> {
  const projectPrefix = `p${projectId}`;
  const result: Record<string, string> = {};

  for (const sceneName of sceneNames) {
    const defaultName = getDefaultSceneName(sceneName);
    const key = projectPrefix + getSceneNameKey(sceneName);
    try {
      const storedValue = localStorage.getItem(key);
      if (storedValue) {
        const parsed = JSON.parse(storedValue);
        if (parsed) {
          result[sceneName] = parsed;
          continue;
        }
      }
    } catch {
      // ignore
    }

    result[sceneName] = defaultName;
  }

  return result;
}

function useSceneName(projectId: string, originalName: string = '') {
  const projectPrefix = `p${projectId}`;
  const key = projectPrefix + getSceneNameKey(originalName);
  const defaultName = getDefaultSceneName(originalName);
  const [sceneName, setSceneNameState] = usePersistedState<string>(key, defaultName);
  const { hasCustomNames, syncCustomSceneNames } = useCustomSceneNames(projectId);

  useEffect(() => {
    if (originalName === '') {
      return;
    }

    if (!hasCustomNames) {
      setSceneNameState(defaultName);

      try {
        localStorage.removeItem(key);
      } catch (error) {
        console.warn(`Error removing localStorage key "${key}":`, error);
      }
    }
  }, [defaultName, hasCustomNames, key, originalName, setSceneNameState]);

  const setSceneName = useCallback(
    (value: string) => {
      const normalizedValue = value.trim() === '' ? defaultName : value.trim();
      setSceneNameState(normalizedValue);

      if (normalizedValue === defaultName) {
        try {
          localStorage.removeItem(key);
        } catch (error) {
          console.warn(`Error removing localStorage key "${key}":`, error);
        }
      }

      syncCustomSceneNames();
    },
    [defaultName, key, setSceneNameState, syncCustomSceneNames],
  );

  function getSceneName(name: string) {
    const defaultName = getDefaultSceneName(name);

    try {
      const key = projectPrefix + getSceneNameKey(name);
      const storedValue = localStorage.getItem(key);

      if (!storedValue) {
        return defaultName;
      }

      try {
        return JSON.parse(storedValue);
      } catch {
        return storedValue;
      }
    } catch (error) {
      console.warn(`Error getSceneName "${key}":`, error);
      return defaultName;
    }
  }

  const shiftSceneNames = useCallback(
    (from: number, count: number, delta: 1 | -1) => {
      const getKey = (scene: number) =>
        projectPrefix + getSceneNameKey(String(scene).padStart(2, '0'));

      try {
        const names = Array.from({ length: count + 2 }, (_, i) => localStorage.getItem(getKey(i)));
        for (let scene = from; scene <= count + 1; scene++) {
          const source = scene - delta;
          const name = delta === 1 && source < from ? null : (names[source] ?? null);
          if (name === null) {
            localStorage.removeItem(getKey(scene));
          } else {
            localStorage.setItem(getKey(scene), name);
          }
        }
        syncCustomSceneNames();
      } catch (error) {
        console.warn('Error moving scene names:', error);
      }
    },
    [projectPrefix, syncCustomSceneNames],
  );

  return { sceneName, setSceneName, getSceneName, shiftSceneNames };
}

export default useSceneName;
