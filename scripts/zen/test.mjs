import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import fs from 'node:fs';
import http from 'node:http';
import assert from 'node:assert/strict';
import os from 'node:os';
const dir = fs.mkdtempSync(os.tmpdir() + '/zen-test-');
process.chdir(dir);
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
const root = import.meta.dirname,
  p = spawn(root + '/start.sh', [], { stdio: ['pipe', 'pipe', 'inherit'] });
let id = 0;
const q = new Map(),
  ok = new Set();
createInterface({ input: p.stdout }).on('line', (l) => {
  let r = JSON.parse(l);
  q.get(r.id)?.(r.result || r.error);
});
async function call(name, args = {}) {
  let n = ++id;
  p.stdin.write(
    JSON.stringify({
      jsonrpc: '2.0',
      id: n,
      method: 'tools/call',
      params: { name, arguments: args },
    }) + '\n'
  );
  let r = await new Promise((resolve) => {
    q.set(n, resolve);
    setTimeout(() => resolve({ isError: true, message: 'timeout' }), 20000).unref();
  });
  let s = r.content?.map((x) => x.text).join(' ') || r.message || '';
  if (r.isError || !r.content) throw Error(name + ': ' + s);
  ok.add(name);
  console.log(name, name.startsWith('get_firefox') ? '' : s.slice(0, 180));
  return s;
}
const srv = http.createServer((req, res) => {
  if (req.url == '/dl') {
    res.setHeader('Content-Disposition', 'attachment; filename=check.txt');
    res.end('sentinel');
    return;
  }
  res.setHeader('Content-Type', 'text/html');
  res.end(
    `<title>OMP Background Probe</title><body><input id=a placeholder=Alpha><input id=b placeholder=Beta><input type=file id=f><button onclick="this.textContent='Clicked'" onmouseover="document.body.dataset.hover='yes'">Click</button><button onclick="setTimeout(()=>document.title=prompt('ok'),100)">Prompt</button><button onclick="setTimeout(()=>document.title=String(confirm('ok')),100)">Confirm</button><a href=/dl download>Download</a><button draggable=true ondragstart="event.dataTransfer.setData('text/plain','ok')">Drag</button><button ondragover="event.preventDefault()" ondrop="this.textContent='Dropped'">Drop</button>${req.url}</body>`
  );
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
let url = 'http://127.0.0.1:' + srv.address().port;
const ev = async (fn) =>
    JSON.parse(
      (await call('evaluate_script', { function: '()=>' + fn })).split('```json')[1].split('```')[0]
    ),
  click = (uid) => call('click_by_uid', { uid }),
  delay = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  await call('list_pages');
  await call('new_page', { url });
  await call('wait_for', { selector: '#a' });
  await call('take_snapshot');
  await call('select_page', { pageIdx: 1 });
  await call('set_viewport_size', { width: 900, height: 600 });
  await call('resolve_uid_to_selector', { uid: 'e0' });
  await call('fill_form_by_uid', {
    elements: [
      { uid: 'e0', value: 'X' },
      { uid: 'e1', value: 'Y' },
    ],
  });
  assert.deepEqual(await ev('[a.value,b.value,innerWidth,innerHeight]'), ['X', 'Y', 900, 600]);
  await call('fill_by_uid', { uid: 'e0', value: 'abc' });
  await call('press_key', { uid: 'e0', key: 'End' });
  await call('type_text', { text: 'd' });
  await call('upload_file_by_uid', { uid: 'e2', filePath: root + '/watch.swift' });
  await call('hover_by_uid', { uid: 'e3' });
  await click('e3');
  await call('drag_by_uid_to_uid', { fromUid: 'e7', toUid: 'e8' });
  assert.deepEqual(await ev('[a.value,b.value,f.files[0]?.name,document.body.dataset.hover]'), [
    'abcd',
    'Y',
    'watch.swift',
    'yes',
  ]);
  assert.match(await call('get_page_text'), /Clicked.*Dropped/);
  for (let [name, file, args] of [
    ['screenshot_page', 'page.png', {}],
    ['screenshot_by_uid', 'button.png', { uid: 'e3' }],
    ['print_page', 'page.pdf', {}],
  ]) {
    await call(name, { ...args, saveTo: file });
    assert(fs.statSync(file).size > 200);
  }
  for (let [uid, name] of [
    ['e4', 'accept_dialog'],
    ['e5', 'dismiss_dialog'],
  ]) {
    await click(uid);
    await delay(350);
    await call(name, uid === 'e4' ? { promptText: 'Accepted' } : {});
    assert.equal(await ev('document.title'), uid === 'e4' ? 'Accepted' : 'false');
  }
  await call('set_download_behavior', { behavior: 'allowed', downloadFolder: 'downloads' });
  await click('e6');
  await delay(800);
  assert.match(await call('list_downloads'), /complete/);
  await call('clear_downloads');
  assert.match(await call('list_downloads'), /No downloads/);
  fs.mkdirSync('ext', { recursive: true });
  fs.writeFileSync(
    'ext/manifest.json',
    JSON.stringify({
      manifest_version: 2,
      name: 'Test',
      version: '1.0',
      browser_specific_settings: { gecko: { id: 'probe@example.invalid' } },
    })
  );
  await call('install_extension', { type: 'path', path: dir + '/ext' });
  assert.match(
    await call('list_extensions', { ids: ['probe@example.invalid'] }),
    /probe@example.invalid/
  );
  await call('uninstall_extension', { id: 'probe@example.invalid' });
  await call('get_firefox_info');
  await call('get_firefox_output', { lines: 2 });
  await call('clear_snapshot');
  await call('navigate_page', { url: url + '/next' });
  await call('navigate_history', { direction: 'back' });
  assert.equal(await ev('location.pathname'), '/');
  await call('navigate_history', { direction: 'forward' });
  assert.equal(await ev('location.pathname'), '/next');
  let s = await call('screencast_start');
  await delay(700);
  let path = (
    await call('screencast_stop', { screencast: s.match(/[0-9a-f]{8}-[0-9a-f-]{27,}/i)[0] })
  ).split('saved to: ')[1];
  assert(fs.statSync(path).size > 100);
  if (path.endsWith('.webm') && path.startsWith(process.env.HOME + '/Downloads/screencast-'))
    fs.unlinkSync(path);
  await call('close_page', { pageIdx: 1 });
  await call('list_pages');
} finally {
  await call('close_firefox_session');
  p.stdin.end();
  srv.close();
  console.log('tools', ok.size);
}
assert.equal(ok.size, 37);
