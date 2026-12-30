import fs from 'node:fs';
import path from 'node:path';
import { openApp, wait } from './device_browser.mjs';

const project = Number(process.argv[2]);
const rounds = Number(process.argv[3] ?? 4);
if (!(project >= 1 && project <= 9)) {
  console.log('Usage: node scripts/device_test.mjs <project 1-9> [rounds]');
  console.log('Edits this project on the connected EP-133 and puts it back afterwards.');
  process.exit(1);
}

const LIMIT_MS = 120_000 + rounds * 30_000;
const RESUME_MS = 9_000;
const SAVE = '/src/lib/editor/save.ts';
const FS = '/src/lib/midi/fs.ts';
const app = await openApp();
const { run, until } = app;
let failures = 0;

const check = (name, passed) => {
  console.log(passed ? 'ok  ' : 'FAIL', name);
  if (!passed) {
    failures += 1;
  }
};
const button = (name) =>
  `[...document.querySelectorAll('button')].find((b) => b.offsetParent && (b.textContent.trim() === '${name}' || b.getAttribute('aria-label') === '${name}'))`;
const click = (name) => run(`${button(name)}.click()`);
const group = (name) =>
  run(
    `[...document.querySelectorAll('[aria-label=Group] [role=tab]')].find((b) => b.textContent.trim() === '${name}').click()`,
  );
const choose = (selector, value) =>
  run(
    `(() => { const e = document.querySelector('${selector}'); e.value = '${value}'; e.dispatchEvent(new Event('change', { bubbles: true })); })()`,
  );
const call = (file, name, ...args) =>
  run(`import('${file}').then((m) => m.${name}(${args.join(', ')})).then((r) => r ?? null)`);
const toBytes = (data) =>
  `Uint8Array.from(atob('${data.toString('base64')}'), (c) => c.charCodeAt(0))`;
const stopPlaying = async () => {
  const end = Date.now() + RESUME_MS;
  while (Date.now() < end) {
    await run(`${button('Stop')}?.click()`);
    await wait(250);
  }
};
const checkDevice = async () => {
  const { faults, foreign } = await app.stats();
  if (faults > 0) {
    throw new Error('The device reports an error. Turn it off and on again.');
  }
  if (foreign > 0) {
    throw new Error('Another app is talking to the device. Close it first.');
  }
};
const readProject = async () => {
  const text = await run(`(async () => {
    const { withDevice } = await import('/src/lib/editor/deviceLock.ts');
    const { getProjectFile } = await import('/src/lib/midi/index.ts');
    const file = await withDevice(() => getProjectFile(${project}));
    let text = '';
    for (const byte of file.data.slice(0, file.size)) {
      text += String.fromCharCode(byte);
    }
    return btoa(text);
  })()`);
  return Buffer.from(text, 'base64');
};
const readPads = async (names) =>
  run(`import('/src/lib/editor/doc.ts').then(async (m) => {
    const { decodePad } = await import('/src/lib/editor/pads.ts');
    const { pads } = m.loadEditorBase(${toBytes(await readProject())}).doc;
    return ${JSON.stringify(names)}.map((name) => decodePad(pads[name]));
  })`);
const listSlots = async () => (await call(FS, 'listSoundNodes')).map(({ nodeId }) => nodeId);

function createLoop() {
  const rate = 46_875;
  const frames = rate * 2;
  const file = Buffer.alloc(44 + frames * 2);
  file.write('RIFF', 0);
  file.writeUInt32LE(36 + frames * 2, 4);
  file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(rate, 24);
  file.writeUInt32LE(rate * 2, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write('data', 36);
  file.writeUInt32LE(frames * 2, 40);
  for (let i = 0; i < frames; i++) {
    const t = (i / rate) % 0.5;
    const value = Math.sin(2 * Math.PI * 180 * t) * Math.exp(-t * 14) * 0.5;
    file.writeInt16LE(Math.round(value * 32_767), 44 + i * 2);
  }
  const target = path.join(app.downloads, 'a rather long test loop.wav');
  fs.writeFileSync(target, file);
  return target;
}

async function testChop(slotsBefore) {
  await run(`document.querySelector('a[href="/pads/chop"]').click()`);
  await wait(300);
  await group('D');
  const { root } = (await app.call('DOM.getDocument')).result;
  const { nodeId } = (
    await app.call('DOM.querySelector', {
      nodeId: root.nodeId,
      selector: '[data-testid=chop-file]',
    })
  ).result;
  await app.call('DOM.setFileInputFiles', { nodeId, files: [createLoop()] });
  await until(`document.querySelectorAll('[aria-label^="Cut "]').length === 4`);
  const cuts = await run(
    `[...document.querySelectorAll('[aria-label^="Cut "]')].map((e) => Number(e.getAttribute('aria-valuenow')))`,
  );
  await click('Put 4 chops on group D');
  await until(`/Sample \\d+ on the device/.test(document.querySelector('main').innerText)`, 40_000);
  const added = (await listSlots()).filter((slot) => !slotsBefore.includes(slot));
  check('the loop is stored as one sample', added.length === 1);
  await click('Send now');
  await until(`!!${button('On device')}`, 60_000);
  await checkDevice();
  const pads = await readPads([1, 2, 3, 4].map((pad) => `pads/d/p0${pad}`));
  check(
    'four pads play their part of it and cut each other off',
    pads.every(
      ({ soundId, trimStart, isInMuteGroup }, index) =>
        soundId === added[0] && trimStart === cuts[index] && isInMuteGroup,
    ),
  );
}

async function testEditing() {
  await run(`document.querySelector('a[href="/pads"]').click()`);
  await wait(300);
  await group('A');
  const volumes = [];
  for (let round = 0; round < rounds; round++) {
    const startedAt = Date.now();
    const pad = round % 9;
    const volume = 40 + round;
    volumes[pad] = volume;
    await run(`document.querySelectorAll('[aria-label^="Pad A"]')[${pad}].click()`);
    await until(`!!document.querySelector('[aria-label="Volume"]')`);
    await run(
      `(() => { const e = document.querySelector('[aria-label="Volume"]'); e.value = '${volume}'; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); e.blur(); })()`,
    );
    await wait(200);
    await click('Play');
    await until(`!!${button('Stop')}`);
    await wait(1_500);
    if (round % 2 === 0) {
      await click('Stop');
    }
    await click('Send now');
    await wait(300);
    await until(`!!${button('On device')}`, 40_000);
    for (const name of ['B', 'C', 'A']) {
      await group(name);
      await wait(150);
    }
    await checkDevice();
    console.log(`     round ${round + 1}: ${((Date.now() - startedAt) / 1_000).toFixed(1)} s`);
  }
  await stopPlaying();
  const stored = await readPads(volumes.map((_, pad) => `pads/a/p0${pad + 1}`));
  check(
    'all edits arrived',
    stored.every(({ volume }, pad) => volume === volumes[pad]),
  );
}

const timer = setTimeout(() => {
  console.log('TIMEOUT');
  finish(1);
}, LIMIT_MS);

async function finish(code) {
  clearTimeout(timer);
  const logFile = path.join(app.downloads, 'device.log');
  fs.writeFileSync(logFile, (await app.log()).join('\n'));
  console.log('Log:', logFile);
  await wait(1_000);
  await app.close();
  process.exit(code);
}

let original = null;
let slotsBefore = null;
let activeBefore = null;
try {
  await app.open('/');
  await until(`document.body?.innerText.includes('connected')`, 20_000);
  await wait(4_000);
  await checkDevice();
  activeBefore = await call(SAVE, 'getActiveProject');
  await run(`document.querySelector('a[href="/pads"]').click()`);
  await wait(300);
  await choose('[name=project]', project);
  await until(`!!document.querySelector('[aria-label^="Pad A"]:not([disabled])')`, 20_000);
  await wait(1_500);
  slotsBefore = await listSlots();
  const data = await readProject();
  const backup = path.join(app.downloads, `project-${project}-${Date.now()}.tar`);
  fs.writeFileSync(backup, data);
  original = data;
  console.log('Backup:', backup);

  await testChop(slotsBefore);
  await testEditing();
} catch (error) {
  failures += 1;
  console.log('ERROR', error.message);
}

try {
  if (original) {
    await checkDevice();
    await stopPlaying();
    await call(
      SAVE,
      'writeProject',
      `{ projectId: ${project}, data: ${toBytes(original)}, expected: null, onProgress: () => {} }`,
    );
    check(
      'the project is back as it was',
      await call(
        '/src/lib/editor/doc.ts',
        'isSameArchive',
        toBytes(await readProject()),
        toBytes(original),
      ),
    );
    const added = (await listSlots()).filter((slot) => !slotsBefore.includes(slot));
    if (added.length > 0) {
      await call(
        '/src/lib/editor/soundWriter.ts',
        'deleteSamples',
        JSON.stringify(added),
        '() => {}',
      );
    }
    check('no test samples are left', (await listSlots()).length === slotsBefore.length);
  }
  if (activeBefore) {
    await call(SAVE, 'loadProjectOnDevice', activeBefore);
  }
  await checkDevice();
} catch (error) {
  failures += 1;
  console.log('ERROR while restoring', error.message);
}
await finish(failures > 0 ? 1 : 0);
