import { useAtom } from 'jotai';
import { useEffect, useRef, useState } from 'preact/hooks';
import { autoSendAtom } from '~/atoms/editor';
import { clearDeviceLog, getDeviceLog, watchDeviceLog } from '~/lib/deviceLog';
import { showToast } from '~/lib/toast';
import { saveFile } from '~/lib/utils';

const UPDATE_MS = 300;

function LogView() {
  const [lines, setLines] = useState(getDeviceLog);
  const [isAutomatic, setIsAutomatic] = useAtom(autoSendAtom);
  const listRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unwatch = watchDeviceLog(() => {
      timer ??= setTimeout(() => {
        timer = null;
        setLines(getDeviceLog());
      }, UPDATE_MS);
    });

    return () => {
      unwatch();
      if (timer !== null) {
        clearTimeout(timer);
      }
    };
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [lines]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(getDeviceLog().join('\n'));
      showToast('The log was copied', 'info');
    } catch {
      showToast('The browser did not allow copying. Download the log instead.', 'error');
    }
  };

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-3">
      <p className="text-sm">
        Everything the app sends to the device and what comes back. When something goes wrong,
        reconnect the device, come back here and copy or download the log. It stays in this browser
        and is not sent anywhere.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary btn-sm" onClick={copy}>
          Copy log
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() =>
            saveFile(
              new Blob([getDeviceLog().join('\n')], { type: 'text/plain' }),
              'shadowbox-log.txt',
            )
          }
        >
          Download
        </button>
        <button type="button" className="btn btn-sm" onClick={clearDeviceLog}>
          Clear
        </button>
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="toggle toggle-sm toggle-primary"
            checked={isAutomatic}
            onChange={(event) => setIsAutomatic(event.currentTarget.checked)}
          />
          Send changes automatically
        </label>
      </div>
      <pre
        ref={listRef}
        data-testid="log"
        className="h-[calc(100dvh-16rem)] min-h-60 overflow-auto rounded-box border border-base-300 bg-base-100 p-3 text-xs"
      >
        {lines.length > 0 ? lines.join('\n') : 'Nothing logged yet.'}
      </pre>
    </div>
  );
}

export default LogView;
