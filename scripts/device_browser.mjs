import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'vite';

const CHROME =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function watchDevice() {
  window.confirm = () => true;
  const stats = { sent: [], own: new Set(), foreign: 0, faults: 0, notes: 0, events: 0 };
  window.__device = stats;
  const send = MIDIOutput.prototype.send;
  MIDIOutput.prototype.send = function (data, time) {
    if (data[0] === 0xf0 && data[1] === 0x00) {
      stats.own.add(((data[6] & 0x1f) << 7) | data[7]);
      stats.sent.push({ at: performance.now(), size: data.length });
    }
    return send.call(this, data, time);
  };
  navigator.requestMIDIAccess({ sysex: true }).then((access) => {
    for (const input of access.inputs.values()) {
      if (!/EP-/.test(input.name)) {
        continue;
      }
      input.addEventListener('midimessage', ({ data }) => {
        if (data[0] === 0x90) {
          stats.notes += 1;
        }
        if (data[0] !== 0xf0 || data[1] !== 0x00) {
          return;
        }
        if (data[5] === 0x33) {
          stats.faults += 1;
        } else if (data[6] & 0x40) {
          stats.events += 1;
        } else if (!stats.own.has(((data[6] & 0x1f) << 7) | data[7])) {
          stats.foreign += 1;
        }
      });
    }
  });
}

export async function openApp({
  port = 6480,
  profile = 'default',
  width = 1280,
  height = 800,
} = {}) {
  const folder = path.join(os.tmpdir(), 'shadowbox-device-test');
  const userDir = path.join(folder, `chrome-${profile}`);
  fs.mkdirSync(folder, { recursive: true });
  const server = await createServer({
    cacheDir: path.join(folder, 'vite'),
    logLevel: 'error',
    server: { port, strictPort: true, host: '127.0.0.1', hmr: false },
  });
  await server.listen();
  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${port + 100}`,
      `--user-data-dir=${userDir}`,
      '--no-first-run',
      '--autoplay-policy=no-user-gesture-required',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      `--window-size=${width},${height}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
  const base = `http://127.0.0.1:${port + 100}`;
  const origin = `http://127.0.0.1:${port}`;

  const connect = async (url, onEvent = () => {}) => {
    const socket = new WebSocket(url);
    await new Promise((resolve) => {
      socket.onopen = resolve;
    });
    let id = 0;
    const pending = new Map();
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.id) {
        pending.get(message.id)(message);
        pending.delete(message.id);
      } else {
        onEvent(message);
      }
    };
    return (method, params = {}) =>
      new Promise((resolve) => {
        id += 1;
        pending.set(id, resolve);
        socket.send(JSON.stringify({ id, method, params }));
      });
  };

  let target;
  for (let attempt = 0; attempt < 40 && !target; attempt++) {
    await wait(250);
    target = await fetch(`${base}/json`)
      .then((response) => response.json())
      .then((targets) => targets.find(({ type }) => type === 'page'))
      .catch(() => undefined);
  }
  const { webSocketDebuggerUrl } = await (await fetch(`${base}/json/version`)).json();
  const browser = await connect(webSocketDebuggerUrl);
  await browser('Browser.grantPermissions', {
    origin,
    permissions: ['midi', 'midiSysex', 'audioCapture'],
  });

  const errors = [];
  const call = await connect(target.webSocketDebuggerUrl, ({ method, params }) => {
    if (method === 'Runtime.exceptionThrown') {
      errors.push(params.exceptionDetails.exception?.description ?? 'exception');
    }
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      errors.push(params.args.map((arg) => arg.value ?? arg.description).join(' '));
    }
  });
  await call('Runtime.enable');
  await call('Page.enable');
  await call('Page.addScriptToEvaluateOnNewDocument', { source: `(${watchDevice})()` });

  const run = async (expression) => {
    const { result } = await call('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result?.exceptionDetails) {
      throw new Error(
        `${expression.slice(0, 120)}: ${result.exceptionDetails.exception?.description}`,
      );
    }
    return result?.result?.value;
  };

  const downloads = path.join(folder, 'downloads');
  fs.mkdirSync(downloads, { recursive: true });
  await browser('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });

  const app = {
    downloads,
    run,
    call,
    errors,
    open: (location) => call('Page.navigate', { url: `${origin}${location}` }),
    until: async (expression, ms = 15_000) => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        if (await run(expression)) {
          return;
        }
        await wait(100);
      }
      const text = await run('document.body.innerText.slice(0, 500)');
      throw new Error(`Waited too long for ${expression}\n${text}`);
    },
    stats: () =>
      run(
        '(({ sent, foreign, faults, notes, events }) => ({ sent: sent.length, foreign, faults, notes, events }))(window.__device)',
      ),
    log: () => run("import('/src/lib/deviceLog.ts').then((m) => m.getDeviceLog())"),
    screenshot: async (file) => {
      const { result } = await call('Page.captureScreenshot');
      fs.writeFileSync(file, Buffer.from(result.data, 'base64'));
    },
    close: async () => {
      chrome.kill();
      await server.close();
    },
  };
  return app;
}
