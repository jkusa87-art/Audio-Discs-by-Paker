// Aktualizacja otwartego programu: listy plików wracają, a w czasie zadania program odmawia.
// Uruchomienie: xvfb-run -a node tests/wznowienie.cjs
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('node:assert/strict'), { spawn } = require('child_process');
const desk = path.join(__dirname, '..', 'desktop');
if (!process.versions.electron) {
  const electron = require(require.resolve('electron', { paths: [desk] })), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-wznow-'));
  const step = (n) => new Promise((ok) => { spawn(electron, ['--no-sandbox', __filename, n], { stdio: 'inherit', env: { ...process.env, PROBA: tmp, PAKER_WZNOWIENIE: path.join(tmp, 'prosby') } }).on('exit', ok); });
  (async () => { for (const n of ['lista', 'powrot']) { assert.equal(await step(n), 0, 'krok: ' + n); console.log('✓', n); } fs.rmSync(tmp, { recursive: true, force: true }); })().catch((e) => { console.error(e.message); process.exit(1); });
} else {
  const { app, BrowserWindow } = require('electron'), tmp = process.env.PROBA, step = process.argv.at(-1), sleep = (n) => new Promise((r) => setTimeout(r, n));
  const asks = process.env.PAKER_WZNOWIENIE, data = path.join(tmp, 'dane'), id = path.basename(process.execPath).replace(/\.exe$/i, '');
  app.setPath('userData', data); app.setPath('desktop', path.join(tmp, 'pulpit')); process.argv.splice(1, process.argv.length, desk);
  setTimeout(() => { console.error('za długo'); app.exit(9); }, 180000);
  const wait = async (f, what) => { for (let i = 0; i < 400; i++) { try { if (await f()) return; } catch { /* jeszcze nie */ } await sleep(60); } throw new Error('czas minął: ' + what); };
  const js = (s) => BrowserWindow.getAllWindows()[0].webContents.executeJavaScript(s);
  const ask = () => { const f = path.join(asks, id + '-' + Date.now() + '.zamknij'); fs.writeFileSync(f, ''); return f; }; // po zgodzie program sam kończy się kodem 0
  const quit = async () => { for (;;) { ask(); await sleep(20000); } }; // świeżo otwarty program może jeszcze czytać dane i raz odmówić
  const refuses = async (what) => { const f = ask(); await wait(() => !fs.existsSync(f), what); await sleep(400); }; // skasowana prośba = odmowa, program działa dalej
  let puszczaj = null; const { dialog } = require('electron'); for (const k of ['showOpenDialog', 'showMessageBox']) dialog[k] = () => new Promise((r) => { puszczaj = (f) => { puszczaj = null; r({ canceled: !f, filePaths: f ? [f] : [], response: 0 }); }; }); // okna systemowe czekają na test
  require(path.join(desk, 'main.js'));
  app.whenReady().then(async () => {
    await wait(() => fs.existsSync(path.join(asks, id + '.gotowy')), 'gotowy');
    await wait(() => js('!!window.pakerZapiszPrace'), 'program'); await sleep(1000); const f = path.join(tmp, 'umowa klienta.txt');
    if (step === 'lista') {
      const t = js("paker.pick({ dir: true })").catch(() => {}); await wait(() => puszczaj, 'wybór pliku'); await refuses('odmowa w czasie wyboru'); puszczaj(); await t;
      fs.writeFileSync(f, 'x'); BrowserWindow.getAllWindows()[0].webContents.send('open', { action: 'burn', paths: [f] }); await wait(() => js("pakerZapiszPrace().dataItems.length === 1"), 'plik na liście'); await quit();
    } else { await wait(() => js("pakerZapiszPrace().dataItems.length === 1"), 'lista wróciła'); assert.deepEqual(await js("(() => { const k = pakerZapiszPrace(); return [k.tab, k.dataItems[0].path]; })()"), ['burn', f]); await wait(() => !fs.existsSync(path.join(data, 'wznow.json')), 'posprzątane'); app.exit(0); }
  }).catch((e) => { console.error(e); app.exit(1); });
}
