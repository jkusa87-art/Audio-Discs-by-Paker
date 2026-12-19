/* Audio i Płyty by Paker — komputer (Electron, Windows).
   Okno pokazuje wspólny interfejs (app/). Proces główny: kolejka zadań, FFmpeg (konwersja i kodowanie),
   moduł płyt pakerdisc.exe (IMAPI2: nagrywanie, czyszczenie, ISO; odczyt CD audio), MusicBrainz, AccurateRip.
   GPL-3.0, (C) 2026 jkusa87-art */
const { app, BrowserWindow, ipcMain, Menu, shell, dialog, session, powerSaveBlocker } = require('electron');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');
const readline = require('readline');

let win = null, curLang = '';
const OK_URL = /^(https?:|mailto:)/i;
const UA = () => 'AudioDiscsByPaker/' + app.getVersion() + ' ( https://github.com/jkusa87-art/Audio-Discs-by-Paker )';
const IS_WIN = process.platform === 'win32';

function i18n() { try { return require(path.join(__dirname, 'app', 'i18n.js')); } catch { return null; } }
function appTitle(l) { const I = i18n(); return I ? (I.APP_NAMES[l || I.pick('', [app.getLocale()])] || I.APP_NAMES.en) : 'Audio i Płyty by Paker'; }

function createWindow() {
  win = new BrowserWindow({
    width: 1180, height: 780, minWidth: 760, minHeight: 560, backgroundColor: '#0d1526',
    title: appTitle(), icon: path.join(__dirname, 'icon.png'), show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { if (OK_URL.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); if (OK_URL.test(url)) shell.openExternal(url); } });
  win.on('close', (e) => {
    if (busyBurn()) {
      const T = tr();
      const r = dialog.showMessageBoxSync(win, { type: 'warning', buttons: [T('Zostań'), T('Zakończ mimo to')], defaultId: 0, cancelId: 0, title: appTitle(curLang), message: T('Trwa nagrywanie płyty. Przerwanie zniszczy płytę.') });
      if (r === 0) { e.preventDefault(); return; }
    }
    cancelAll();
  });
  win.on('closed', () => { win = null; });
}
function tr() { const I = i18n(); if (!I) return (k) => k; return I.translator(curLang || I.pick('', [app.getLocale()])); }
function send(ch, o) { if (win && !win.isDestroyed()) win.webContents.send(ch, o); }

/* ====================== narzędzia: FFmpeg i moduł płyt ====================== */
function unpacked(p) { return p.replace(/app\.asar([\\/])/, 'app.asar.unpacked$1'); }
function ffmpegPath() {
  try { const p = unpacked(require('ffmpeg-static')); if (p && fs.existsSync(p)) return p; } catch { /* brak */ }
  return 'ffmpeg';
}
function helperPath() {
  const cands = [path.join(process.resourcesPath || '', 'pakerdisc.exe'), path.join(__dirname, 'helper', 'pakerdisc.exe')];
  for (const c of cands) if (fs.existsSync(c)) return c;
  return cands[1];
}

/* Uruchamia pakerdisc.exe; każde zdarzenie (linia JSON) trafia do onEvent. Zwraca obietnicę z wynikiem. */
function helper(args, onEvent, job) {
  return new Promise((resolve, reject) => {
    if (!IS_WIN) return reject(errc('windows_only'));
    const p = spawn(helperPath(), args, { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    if (job) job.procs.add(p);
    let result = null, error = null, errText = '';
    readline.createInterface({ input: p.stdout }).on('line', (line) => {
      let o; try { o = JSON.parse(line); } catch { return; }
      if (o.t === 'result') result = o;
      else if (o.t === 'error') error = o;
      else if (onEvent) onEvent(o, p);
    });
    p.stderr.on('data', (d) => { errText += d; });
    p.on('error', (e) => { if (job) job.procs.delete(p); reject(errc('helper_missing', e.message)); });
    p.on('close', (code) => {
      if (job) job.procs.delete(p);
      if (job && job.cancelled) return reject(errc('cancelled'));
      if (error) return reject(errc(error.code, error.msg));
      if (result) return resolve(result);
      reject(errc('helper_failed', errText.trim() || ('exit ' + code)));
    });
  });
}
function errc(code, msg) { const e = new Error(msg || code); e.code = code; return e; }
async function listFile(job, lines) {
  const f = path.join(job.tmp, 'list-' + Math.random().toString(36).slice(2) + '.txt');
  await fsp.writeFile(f, lines.join('\r\n'), 'utf8');
  return f;
}

/* FFmpeg z postępem (czas „time=” na stderr względem długości źródła). */
function ffmpeg(args, durSec, onP, job) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath(), ['-hide_banner', '-nostdin', '-y'].concat(args), { windowsHide: true });
    if (job) job.procs.add(p);
    let tail = '';
    p.stderr.on('data', (d) => {
      const s = d.toString(); tail = (tail + s).slice(-4000);
      const m = /time=(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(s);
      if (m && durSec > 0 && onP) onP(Math.min(1, (+m[1] * 3600 + +m[2] * 60 + +m[3]) / durSec));
    });
    p.on('error', (e) => { if (job) job.procs.delete(p); reject(errc('ffmpeg_missing', e.message)); });
    p.on('close', (code) => {
      if (job) job.procs.delete(p);
      if (job && job.cancelled) return reject(errc('cancelled'));
      if (code === 0) resolve(); else reject(errc('ffmpeg_failed', tail.split(/\r?\n/).filter(Boolean).slice(-3).join(' | ')));
    });
  });
}

/* Odczyt długości i tagów pliku audio (FFmpeg -i). */
function probe(file) {
  return new Promise((resolve) => {
    const p = spawn(ffmpegPath(), ['-hide_banner', '-nostdin', '-i', file, '-f', 'ffmetadata', '-'], { windowsHide: true });
    let out = '', err = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', () => resolve({ ok: false }));
    p.on('close', () => {
      const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(err);
      const dur = m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0;
      const audio = /Stream #\S+.*?: Audio: (\w+)/.exec(err);
      const tags = {};
      for (const line of out.split(/\r?\n/)) { const i = line.indexOf('='); if (i > 0 && !line.startsWith(';')) tags[line.slice(0, i).toLowerCase()] = line.slice(i + 1).replace(/\\(.)/g, '$1'); }
      resolve({ ok: !!audio, dur, codec: audio ? audio[1] : '', tags });
    });
  });
}

async function walkSize(p) {
  let st; try { st = await fsp.stat(p); } catch { return { size: 0, files: 0 }; }
  if (!st.isDirectory()) return { size: st.size, files: 1, big: st.size >= 4294967295 };
  let size = 0, files = 0, big = false;
  let ents = []; try { ents = await fsp.readdir(p, { withFileTypes: true }); } catch { /* brak dostępu */ }
  for (const e of ents) { const r = await walkSize(path.join(p, e.name)); size += r.size; files += r.files; big = big || r.big; }
  return { size, files, big };
}
async function listFiles(p, base, out) {
  let st; try { st = await fsp.stat(p); } catch { return; }
  if (st.isDirectory()) { for (const e of await fsp.readdir(p)) await listFiles(path.join(p, e), path.join(base, e), out); }
  else out.push({ src: p, rel: base, size: st.size });
}
function sha256(file, onBytes) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256'); const s = fs.createReadStream(file, { highWaterMark: 1 << 20 });
    s.on('data', (d) => { h.update(d); if (onBytes) onBytes(d.length); });
    s.on('error', reject); s.on('end', () => resolve(h.digest('hex')));
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const safe = (s) => String(s == null ? '' : s).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 120);

/* ====================== formaty wyjściowe ====================== */
const FORMATS = {
  mp3: { ext: 'mp3', args: (q) => (q === 'v0' ? ['-c:a', 'libmp3lame', '-q:a', '0'] : ['-c:a', 'libmp3lame', '-b:a', (q || '320') + 'k']).concat(['-id3v2_version', '3']), cover: true },
  flac: { ext: 'flac', args: (q) => ['-c:a', 'flac', '-compression_level', String(q || 5)], cover: true },
  m4a: { ext: 'm4a', args: (q) => ['-c:a', 'aac', '-b:a', (q || '256') + 'k', '-movflags', '+faststart'], cover: true },
  ogg: { ext: 'ogg', args: (q) => ['-c:a', 'libvorbis', '-q:a', String(q || 6)], cover: false },
  opus: { ext: 'opus', args: (q) => ['-c:a', 'libopus', '-b:a', (q || '160') + 'k'], cover: false },
  wma: { ext: 'wma', args: (q) => ['-c:a', 'wmav2', '-b:a', (q || '192') + 'k'], cover: false },
  wav: { ext: 'wav', args: () => ['-c:a', 'pcm_s16le'], cover: false },
  aiff: { ext: 'aiff', args: () => ['-c:a', 'pcm_s16be'], cover: false },
};
const NORM = ['-af', 'loudnorm=I=-16:TP=-1.5:LRA=11'];

async function encode(job, src, dst, o, dur, onP, meta, cover, noPic) {
  const F = FORMATS[o.format] || FORMATS.mp3;
  const args = ['-i', src];
  const useCover = !noPic && cover && F.cover && fs.existsSync(cover);
  const keepPic = !noPic && !useCover && F.cover && o.keepTags !== false && !meta;
  if (useCover) args.push('-i', cover);
  args.push('-map', '0:a:0');
  if (useCover) args.push('-map', '1:v:0', '-c:v', o.format === 'flac' ? 'copy' : 'mjpeg', '-disposition:v', 'attached_pic');
  else if (keepPic) args.push('-map', '0:v?', '-c:v', 'copy', '-disposition:v', 'attached_pic');
  if (o.keepTags === false) args.push('-map_metadata', '-1');
  else args.push('-map_metadata', '0');
  if (meta) for (const [k, v] of Object.entries(meta)) if (v !== '' && v != null) args.push('-metadata', k + '=' + v);
  if (o.normalize) args.push(...NORM, '-ar', o.format === 'opus' ? '48000' : '44100');
  args.push(...F.args(o.quality));
  await fsp.mkdir(path.dirname(dst), { recursive: true });
  const tmp = dst + '.part.' + F.ext;
  const mux = { m4a: 'mp4', opus: 'opus', wma: 'asf' }[o.format] || F.ext;
  try {
    await ffmpeg(args.concat(['-f', mux, tmp]), dur, onP, job);
    await fsp.rm(dst, { force: true }); await fsp.rename(tmp, dst);
  } catch (e) {
    await fsp.rm(tmp, { force: true });
    // okładka w źródle bywa nietypowa – wtedy próbujemy jeszcze raz bez niej
    if ((useCover || keepPic) && e.code === 'ffmpeg_failed' && !(job && job.cancelled)) return encode(job, src, dst, o, dur, onP, meta, cover, true);
    throw e;
  }
}
async function freeName(p) {
  if (!fs.existsSync(p)) return p;
  const ext = path.extname(p), b = p.slice(0, -ext.length || undefined);
  for (let i = 2; i < 1000; i++) { const c = b + ' (' + i + ')' + ext; if (!fs.existsSync(c)) return c; }
  return p;
}

/* ====================== MusicBrainz, okładki, AccurateRip ====================== */
async function getJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA(), Accept: 'application/json' } });
  if (!r.ok) throw errc('http_' + r.status);
  return r.json();
}
function audioToc(toc) {
  const audio = (toc.tracks || []).filter((t) => !t.data);
  if (!audio.length) return null;
  return { first: audio[0].n, last: audio[audio.length - 1].n, offsets: audio.map((t) => t.lba), leadout: audio[audio.length - 1].end, audio };
}
function mbDiscId(a) {
  const hex = (n, w) => n.toString(16).toUpperCase().padStart(w, '0');
  let s = hex(a.first, 2) + hex(a.last, 2) + hex(a.leadout + 150, 8);
  for (let i = 1; i <= 99; i++) { const o = a.offsets[i - a.first]; s += hex(i >= a.first && i <= a.last && o != null ? o + 150 : 0, 8); }
  return crypto.createHash('sha1').update(s, 'ascii').digest('base64').replace(/\+/g, '.').replace(/\//g, '_').replace(/=/g, '-');
}
function mbToc(a) { return [a.first, a.last, a.leadout + 150].concat(a.offsets.map((o) => o + 150)).join('+'); }
async function lookupDisc(toc) {
  const a = audioToc(toc);
  if (!a) return { found: false };
  const id = mbDiscId(a);
  let j;
  try { j = await getJson('https://musicbrainz.org/ws/2/discid/' + id + '?toc=' + mbToc(a) + '&inc=recordings+artist-credits&fmt=json'); }
  catch (e) { return { found: false, error: e.code || 'offline', discId: id }; }
  const rels = (j.releases || []).slice(0, 8).map((r) => {
    const medium = (r.media || []).find((m) => (m.discs || []).some((d) => d.id === id)) || (r.media || []).find((m) => (m['track-count'] || 0) === a.audio.length) || (r.media || [])[0] || {};
    const credit = (c) => (c || []).map((x) => (x.name || '') + (x.joinphrase || '')).join('');
    return {
      id: r.id, title: r.title || '', artist: credit(r['artist-credit']), date: (r.date || '').slice(0, 4), country: r.country || '',
      tracks: (medium.tracks || []).map((t) => ({ n: t.position, title: t.title || (t.recording && t.recording.title) || '', artist: credit(t['artist-credit'] || (t.recording && t.recording['artist-credit'])) })),
    };
  });
  return { found: rels.length > 0, discId: id, releases: rels };
}
async function fetchCover(mbid, dest) {
  for (const size of ['500', '250']) {
    try {
      const r = await fetch('https://coverartarchive.org/release/' + mbid + '/front-' + size, { headers: { 'User-Agent': UA() }, redirect: 'follow' });
      if (!r.ok) continue;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 500) continue;
      await fsp.writeFile(dest, buf);
      return dest;
    } catch { /* następny rozmiar */ }
  }
  return null;
}
function arIds(a) {
  let id1 = 0, id2 = 0;
  a.offsets.forEach((o, i) => { id1 += o; id2 += Math.max(o, 1) * (i + 1); });
  id1 += a.leadout; id2 += a.leadout * (a.offsets.length + 1);
  const ds = (n) => { let s = 0; while (n > 0) { s += n % 10; n = Math.floor(n / 10); } return s; };
  let n = 0; a.offsets.forEach((o) => { n += ds(Math.floor((o + 150) / 75)); });
  const t = Math.floor((a.leadout + 150) / 75) - Math.floor((a.offsets[0] + 150) / 75);
  const cddb = (((n % 255) << 24) | (t << 8) | a.offsets.length) >>> 0;
  return { id1: id1 >>> 0, id2: id2 >>> 0, cddb };
}
async function accurateRip(a) {
  const { id1, id2, cddb } = arIds(a);
  const h = (n, w) => n.toString(16).padStart(w, '0');
  const url = 'http://www.accuraterip.com/accuraterip/' + h(id1 & 0xf, 1) + '/' + h((id1 >> 4) & 0xf, 1) + '/' + h((id1 >> 8) & 0xf, 1) + '/dBAR-' + String(a.offsets.length).padStart(3, '0') + '-' + h(id1, 8) + '-' + h(id2, 8) + '-' + h(cddb, 8) + '.bin';
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA() } });
    if (r.status === 404) return { found: false };
    if (!r.ok) return { found: false, error: 'http_' + r.status };
    const b = Buffer.from(await r.arrayBuffer());
    const out = []; // out[i] = [{crc, conf}]
    let o = 0;
    while (o + 13 <= b.length) {
      const cnt = b[o]; o += 13;
      for (let i = 0; i < cnt && o + 9 <= b.length; i++) { (out[i] = out[i] || []).push({ conf: b[o], crc: b.readUInt32LE(o + 1).toString(16).padStart(8, '0') }); o += 9; }
    }
    return { found: true, tracks: out };
  } catch { return { found: false, error: 'offline' }; }
}

/* ====================== kolejka zadań ====================== */
const jobs = new Map(); let jobSeq = 0; const queue = []; let running = null;
function busyBurn() { return running && /^burn|^copy|^erase/.test(running.spec.type) && running.phase === 'burn'; }
function jobSend(job, extra) { send('job', Object.assign({ id: job.id, type: job.spec.type, title: job.spec.title || '', state: job.state, p: job.p, a: job.a, info: job.info }, extra || {})); }
function setP(job, p, a, info) {
  job.p = Math.max(0, Math.min(1, p)); if (a) job.a = a; if (info !== undefined) job.info = info;
  const now = Date.now(); if (now - (job.last || 0) < 120 && job.p < 1) return; job.last = now; jobSend(job);
}
function startJob(spec) {
  const id = ++jobSeq;
  const job = { id, spec, state: 'queued', p: 0, a: '', info: null, procs: new Set(), cancelled: false, log: [] };
  jobs.set(id, job); queue.push(job); jobSend(job); pump();
  return id;
}
async function pump() {
  if (running || !queue.length) return;
  const job = running = queue.shift();
  job.state = 'running'; jobSend(job);
  job.tmp = path.join(os.tmpdir(), 'paker-audio-discs', String(process.pid) + '-' + job.id);
  await fsp.mkdir(job.tmp, { recursive: true });
  const blocker = powerSaveBlocker.start('prevent-app-suspension');
  try {
    const res = await RUN[job.spec.type](job, job.spec);
    job.state = 'done'; job.p = 1; jobSend(job, { result: res || {} });
  } catch (e) {
    job.state = job.cancelled ? 'cancelled' : 'error';
    jobSend(job, { error: e.code || 'error', msg: String(e.message || '') });
  } finally {
    powerSaveBlocker.stop(blocker);
    fsp.rm(job.tmp, { recursive: true, force: true }).catch(() => {});
    running = null; pump();
  }
}
function cancelJob(id) {
  const job = jobs.get(id); if (!job) return;
  job.cancelled = true;
  const qi = queue.indexOf(job); if (qi >= 0) { queue.splice(qi, 1); job.state = 'cancelled'; jobSend(job); return; }
  for (const p of job.procs) { try { p.stdin && p.stdin.write('cancel\n'); } catch { /* ignoruj */ } try { p.kill(); } catch { /* ignoruj */ } }
}
function cancelAll() { for (const j of queue.splice(0)) j.cancelled = true; if (running) cancelJob(running.id); }
function answerJob(id, text) { const job = jobs.get(id); if (!job) return; for (const p of job.procs) { try { p.stdin.write(String(text) + '\n'); } catch { /* ignoruj */ } } }

/* Każdy typ zadania. Postęp: setP(job, 0..1, 'akcja', {...}). */
const RUN = {
  async convert(job, s) {
    const out = []; const n = s.files.length;
    for (let i = 0; i < n; i++) {
      if (job.cancelled) throw errc('cancelled');
      const f = s.files[i];
      const F = FORMATS[s.format] || FORMATS.mp3;
      const dir = s.outDir || path.dirname(f.path);
      let dst = path.join(dir, path.basename(f.path, path.extname(f.path)) + '.' + F.ext);
      if (path.resolve(dst) === path.resolve(f.path)) dst = path.join(dir, path.basename(f.path, path.extname(f.path)) + ' (' + s.format + ').' + F.ext);
      if (!s.overwrite) dst = await freeName(dst);
      setP(job, i / n, 'converting', { i: i + 1, n, name: path.basename(f.path) });
      await encode(job, f.path, dst, s, f.dur, (p) => setP(job, (i + p) / n, 'converting', { i: i + 1, n, name: path.basename(f.path) }));
      out.push(dst);
    }
    return { files: out, dir: out.length ? path.dirname(out[0]) : '' };
  },

  async rip(job, s) {
    const tracks = s.tracks.filter((t) => t.on);
    const n = tracks.length; const out = []; const ar = [];
    const a = audioToc(s.toc || { tracks: [] });
    const total = a ? a.audio.length : 0;
    let cover = null;
    const fill = (pat, t) => pat.replace(/\{(\w+)\}/g, (m, k) => safe(k === 'n' ? String(t.n).padStart(2, '0') : k === 'title' ? t.title || ('Track ' + t.n) : k === 'artist' ? (t.artist || s.artist || 'Unknown') : k === 'album' ? (s.album || 'Album') : k === 'year' ? (s.year || '') : k === 'genre' ? (s.genre || '') : m)) || ('Track ' + t.n);
    if (s.coverFile && fs.existsSync(s.coverFile)) cover = s.coverFile;
    else if (s.mbid) cover = await fetchCover(s.mbid, path.join(job.tmp, 'cover.jpg'));
    let arDb = null;
    if (s.accurate && a) arDb = await accurateRip(a);
    for (let i = 0; i < n; i++) {
      if (job.cancelled) throw errc('cancelled');
      const t = tracks[i];
      const wav = path.join(job.tmp, 'track' + t.n + '.wav');
      const step = (p, act) => setP(job, (i + p) / n, act, { i: i + 1, n, name: t.title || ('Track ' + t.n) });
      step(0, 'reading');
      const r = await helper(['rip', '--drive', s.drive, '--track', String(t.n), '--out', wav, '--offset', String(s.offset || 0), '--secure', s.secure ? '1' : '0'],
        (o) => { if (o.t === 'progress') step(o.p * 0.7, 'reading'); }, job);
      const rel = fill(s.pattern || '{artist} - {album}/{n} {title}', t).split('/').map(safe).join(path.sep);
      let dst = path.join(s.outDir, rel + '.' + (FORMATS[s.format] || FORMATS.mp3).ext);
      if (!s.overwrite) dst = await freeName(dst);
      const meta = { title: t.title || '', artist: t.artist || s.artist || '', album_artist: s.artist || '', album: s.album || '', date: s.year || '', genre: s.genre || '', track: t.n + '/' + total };
      step(0.7, 'encoding');
      await encode(job, wav, dst, s, ((t.end || 0) - (t.lba || 0)) / 75, (p) => step(0.7 + 0.3 * p, 'encoding'), meta, cover);
      await fsp.rm(wav, { force: true });
      out.push(dst);
      // AccurateRip: porównanie sum z bazą
      let arr = { track: t.n, crc: r.crc, suspicious: r.suspicious || 0, status: 'off' };
      if (s.accurate) {
        if (!arDb || !arDb.found) arr.status = arDb && arDb.error ? 'offline' : 'notfound';
        else {
          const idx = a.audio.findIndex((x) => x.n === t.n);
          const cands = (arDb.tracks[idx] || []);
          const hit = cands.filter((c) => c.crc === r.ar2 || c.crc === r.ar1);
          arr.status = hit.length ? 'ok' : 'mismatch';
          arr.conf = hit.reduce((m, c) => Math.max(m, c.conf), 0);
        }
      }
      ar.push(arr);
      jobSend(job, { trackDone: arr });
    }
    if (cover && out.length) { try { await fsp.copyFile(cover, path.join(path.dirname(out[0]), 'folder.jpg')); } catch { /* ignoruj */ } }
    if (s.playlist && out.length) {
      const dir = path.dirname(out[0]);
      const m3u = '#EXTM3U\r\n' + out.map((f) => path.relative(dir, f)).join('\r\n') + '\r\n';
      try { await fsp.writeFile(path.join(dir, safe(s.album || 'playlist') + '.m3u8'), m3u, 'utf8'); } catch { /* ignoruj */ }
    }
    if (s.ejectAfter) { try { await helper(['eject', '--drive', s.drive]); } catch { /* ignoruj */ } }
    return { files: out, dir: out.length ? path.dirname(out[0]) : '', ar };
  },

  async burnData(job, s) {
    const items = s.items.map((x) => x.path);
    const args = ['burn-data', '--drive', s.drive, '--list', await listFile(job, items), '--label', s.label || '', '--close', s.close ? '1' : '0', '--append', s.append ? '1' : '0'];
    if (s.speed) args.push('--speed', String(s.speed));
    job.phase = 'burn';
    await helper(args, (o) => { if (o.t === 'progress') setP(job, s.verify ? o.p * 0.8 : o.p, o.a === 'adding' ? 'preparing' : o.a); }, job);
    job.phase = '';
    if (s.verify) await verifyData(job, s.drive, items);
    if (s.eject) { try { await helper(['eject', '--drive', s.drive]); } catch { /* ignoruj */ } }
    return {};
  },

  async burnMp3(job, s) {
    // najpierw wszystko do MP3 (pliki MP3 zostają bez zmian), potem płyta z danymi
    const dir = path.join(job.tmp, safe(s.label || 'MP3'));
    await fsp.mkdir(dir, { recursive: true });
    const n = s.files.length;
    for (let i = 0; i < n; i++) {
      if (job.cancelled) throw errc('cancelled');
      const f = s.files[i];
      const name = String(i + 1).padStart(String(n).length < 2 ? 2 : String(n).length, '0') + ' ' + safe(path.basename(f.path, path.extname(f.path))) + '.mp3';
      const dst = path.join(dir, name);
      setP(job, (i / n) * 0.5, 'converting', { i: i + 1, n, name: path.basename(f.path) });
      if (/\.mp3$/i.test(f.path) && !s.normalize && !s.reencode) await fsp.copyFile(f.path, dst);
      else await encode(job, f.path, dst, { format: 'mp3', quality: s.quality || '192', normalize: s.normalize }, f.dur, (p) => setP(job, ((i + p) / n) * 0.5, 'converting', { i: i + 1, n, name: path.basename(f.path) }));
    }
    const ents = (await fsp.readdir(dir)).map((e) => path.join(dir, e));
    const args = ['burn-data', '--drive', s.drive, '--list', await listFile(job, ents), '--label', s.label || 'MP3', '--close', '1'];
    if (s.speed) args.push('--speed', String(s.speed));
    job.phase = 'burn';
    await helper(args, (o) => { if (o.t === 'progress') setP(job, 0.5 + o.p * 0.5, o.a === 'adding' ? 'preparing' : o.a); }, job);
    job.phase = '';
    if (s.eject !== false) { try { await helper(['eject', '--drive', s.drive]); } catch { /* ignoruj */ } }
    return {};
  },

  async burnAudio(job, s) {
    // każdy plik do surowego PCM 44,1 kHz / 16 bit / stereo, dopełnionego do pełnych sektorów (2352 B)
    const n = s.files.length; const raws = [];
    for (let i = 0; i < n; i++) {
      if (job.cancelled) throw errc('cancelled');
      const f = s.files[i];
      const raw = path.join(job.tmp, 'track' + String(i + 1).padStart(2, '0') + '.pcm');
      setP(job, (i / n) * 0.3, 'converting', { i: i + 1, n, name: path.basename(f.path) });
      const args = ['-i', f.path, '-map', '0:a:0', '-vn'];
      if (s.normalize) args.push(...NORM);
      args.push('-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le', '-f', 's16le', raw);
      await ffmpeg(args, f.dur, (p) => setP(job, ((i + p) / n) * 0.3, 'converting', { i: i + 1, n, name: path.basename(f.path) }), job);
      const st = await fsp.stat(raw); const pad = (2352 - (st.size % 2352)) % 2352;
      // minimalna długość ścieżki na CD to 4 sekundy
      const min = 4 * 75 * 2352; const extra = Math.max(pad, min - st.size);
      if (extra > 0) await fsp.appendFile(raw, Buffer.alloc(extra));
      raws.push(raw);
    }
    const args = ['burn-audio', '--drive', s.drive, '--list', await listFile(job, raws)];
    if (s.speed) args.push('--speed', String(s.speed));
    job.phase = 'burn';
    await helper(args, (o) => { if (o.t === 'progress') setP(job, 0.3 + o.p * 0.7, o.a, o.track ? { i: o.track, n: o.tracks } : undefined); }, job);
    job.phase = '';
    return {};
  },

  async burnIso(job, s) {
    const args = ['burn-iso', '--drive', s.drive, '--iso', s.iso, '--copies', String(s.copies || 1), '--verify', s.verify ? '1' : '0'];
    if (s.speed) args.push('--speed', String(s.speed));
    job.phase = 'burn';
    await helper(args, (o) => {
      if (o.t === 'progress') setP(job, o.p, o.a, o.copies > 1 ? { i: o.copy, n: o.copies } : undefined);
      else if (o.t === 'need-disc') { job.phase = ''; jobSend(job, { ask: 'next-disc', i: o.copy, n: o.copies }); job.phase = 'burn'; }
      else if (o.t === 'verify') jobSend(job, { verified: o.ok });
    }, job);
    job.phase = '';
    return {};
  },

  async isoFromFiles(job, s) {
    const args = ['iso-from-files', '--list', await listFile(job, s.items.map((x) => x.path)), '--out', s.out, '--label', s.label || ''];
    await helper(args, (o) => { if (o.t === 'progress') setP(job, o.a === 'adding' ? o.p * 0.1 : 0.1 + o.p * 0.9, o.a === 'adding' ? 'preparing' : 'writing'); }, job);
    return { files: [s.out], dir: path.dirname(s.out) };
  },

  async isoFromDisc(job, s) {
    let warn = null;
    await helper(['iso-from-disc', '--drive', s.drive, '--out', s.out], (o) => { if (o.t === 'progress') setP(job, o.p, 'reading'); else if (o.t === 'warn') warn = o; }, job);
    return { files: [s.out], dir: path.dirname(s.out), bad: warn ? warn.count : 0 };
  },

  async copyDisc(job, s) {
    const info = await helper(['info', '--drive', s.src]);
    const tracks = (info.tracks || []);
    const audioOnly = tracks.length && tracks.every((t) => !t.data);
    if (audioOnly) {
      // CD audio: zgrywamy ścieżki do PCM i nagrywamy Audio CD
      const raws = [];
      for (let i = 0; i < tracks.length; i++) {
        if (job.cancelled) throw errc('cancelled');
        const wav = path.join(job.tmp, 't' + (i + 1) + '.wav');
        await helper(['rip', '--drive', s.src, '--track', String(tracks[i].n), '--out', wav, '--offset', String(s.offset || 0)], (o) => { if (o.t === 'progress') setP(job, ((i + o.p) / tracks.length) * 0.5, 'reading', { i: i + 1, n: tracks.length }); }, job);
        const raw = wav.replace(/\.wav$/, '.pcm');
        const st = await fsp.stat(wav); const w = fs.createWriteStream(raw);
        await new Promise((res, rej) => { fs.createReadStream(wav, { start: 44 }).on('error', rej).pipe(w).on('finish', res).on('error', rej); });
        const pad = (2352 - ((st.size - 44) % 2352)) % 2352; if (pad) await fsp.appendFile(raw, Buffer.alloc(pad));
        await fsp.rm(wav, { force: true }); raws.push(raw);
      }
      if (s.src === s.dst) { await helper(['eject', '--drive', s.src]).catch(() => {}); await askDisc(job); }
      job.phase = 'burn';
      await helper(['burn-audio', '--drive', s.dst, '--list', await listFile(job, raws)].concat(s.speed ? ['--speed', String(s.speed)] : []), (o) => { if (o.t === 'progress') setP(job, 0.5 + o.p * 0.5, o.a); }, job);
      job.phase = '';
      return {};
    }
    const iso = s.keepIso && s.isoOut ? s.isoOut : path.join(job.tmp, 'disc.iso');
    await helper(['iso-from-disc', '--drive', s.src, '--out', iso], (o) => { if (o.t === 'progress') setP(job, o.p * 0.45, 'reading'); }, job);
    if (s.src === s.dst) { await helper(['eject', '--drive', s.src]).catch(() => {}); await askDisc(job); }
    job.phase = 'burn';
    await helper(['burn-iso', '--drive', s.dst, '--iso', iso, '--verify', s.verify ? '1' : '0'].concat(s.speed ? ['--speed', String(s.speed)] : []), (o) => { if (o.t === 'progress') setP(job, 0.45 + o.p * 0.55, o.a); else if (o.t === 'verify') jobSend(job, { verified: o.ok }); }, job);
    job.phase = '';
    return s.keepIso && s.isoOut ? { files: [s.isoOut], dir: path.dirname(s.isoOut) } : {};
  },

  async erase(job, s) {
    job.phase = 'burn';
    await helper(['erase', '--drive', s.drive, '--full', s.full ? '1' : '0'], (o) => { if (o.t === 'progress') setP(job, o.p, 'erasing'); }, job);
    job.phase = '';
    return {};
  },
};

/* Prosi użytkownika o włożenie czystej płyty (kopiowanie na jednym napędzie). */
function askDisc(job) {
  return new Promise((resolve, reject) => {
    job.answer = (a) => { job.answer = null; if (a === 'ok') resolve(); else reject(errc('cancelled')); };
    jobSend(job, { ask: 'blank-disc' });
  });
}

/* Weryfikacja płyty z danymi: suma SHA-256 każdego pliku na płycie i w źródle. */
async function verifyData(job, drive, items) {
  const root = drive + ':\\';
  for (let i = 0; i < 90 && !fs.existsSync(root); i++) { setP(job, 0.8, 'verifying'); await sleep(1000); }
  const list = [];
  for (const it of items) await listFiles(it, path.basename(it), list);
  const total = list.reduce((a, f) => a + f.size, 0) * 2 || 1; let done = 0; const bad = [];
  for (const f of list) {
    if (job.cancelled) throw errc('cancelled');
    const onB = (b) => { done += b; setP(job, 0.8 + 0.2 * (done / total), 'verifying'); };
    let a, b;
    try { a = await sha256(f.src, onB); b = await sha256(path.join(root, f.rel), onB); } catch { bad.push(f.rel); continue; }
    if (a !== b) bad.push(f.rel);
  }
  jobSend(job, { verified: bad.length === 0, badFiles: bad.slice(0, 20) });
  if (bad.length) throw errc('verify_failed', bad.slice(0, 5).join(', '));
}

/* ====================== drukowanie okładki ====================== */
async function printHtml(html) {
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  return new Promise((resolve) => {
    w.webContents.print({ silent: false, printBackground: true, margins: { marginType: 'none' } }, (ok, reason) => { w.destroy(); resolve({ ok, reason }); });
  });
}
async function saveHtmlPdf(html, file) {
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  const pdf = await w.webContents.printToPDF({ printBackground: true, pageSize: 'A4', margins: { marginType: 'none' } });
  w.destroy(); await fsp.writeFile(file, pdf); return file;
}

/* ====================== montowanie ISO (Windows) ====================== */
function ps(cmd) {
  return new Promise((resolve, reject) => {
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', cmd], { windowsHide: true });
    let out = '', err = '';
    p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { err += d; });
    p.on('error', (e) => reject(e));
    p.on('close', (c) => (c === 0 ? resolve(out.trim()) : reject(errc('mount_failed', err.trim()))));
  });
}
const psq = (s) => "'" + String(s).replace(/'/g, "''") + "'";

/* ====================== IPC ====================== */
Menu.setApplicationMenu(null);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  ipcMain.on('sync', (e, k) => { e.returnValue = k === 'version' ? app.getVersion() : k === 'platform' ? process.platform : k === 'music' ? app.getPath('music') : k === 'documents' ? app.getPath('documents') : null; });
  ipcMain.on('setLang', (e, l) => { curLang = String(l); if (win) win.setTitle(appTitle(curLang)); });
  ipcMain.on('openUrl', (e, u) => { if (OK_URL.test(String(u))) shell.openExternal(String(u)); });
  ipcMain.on('showItem', (e, f) => { if (typeof f === 'string' && f) { if (fs.existsSync(f) && fs.statSync(f).isDirectory()) shell.openPath(f); else shell.showItemInFolder(f); } });

  ipcMain.handle('drives', async () => { try { return (await helper(['drives'])).drives || []; } catch (e) { return { error: e.code || 'error' }; } });
  ipcMain.handle('info', async (e, d) => { try { return await helper(['info', '--drive', String(d)]); } catch (er) { return { error: er.code || 'error', msg: er.message }; } });
  ipcMain.handle('tray', async (e, d, open) => { try { await helper([open ? 'eject' : 'close', '--drive', String(d)]); return true; } catch { return false; } });
  ipcMain.handle('lookup', async (e, toc) => lookupDisc(toc || {}));
  ipcMain.handle('coverPreview', async (e, mbid) => {
    const f = path.join(os.tmpdir(), 'paker-audio-discs', 'cover-' + String(mbid).replace(/[^\w-]/g, '') + '.jpg');
    await fsp.mkdir(path.dirname(f), { recursive: true });
    const r = fs.existsSync(f) ? f : await fetchCover(String(mbid), f);
    if (!r) return null;
    return { file: r, data: 'data:image/jpeg;base64,' + (await fsp.readFile(r)).toString('base64') };
  });
  ipcMain.handle('imageData', async (e, f) => { try { const b = await fsp.readFile(String(f)); const ext = path.extname(f).slice(1).toLowerCase(); return 'data:image/' + (ext === 'png' ? 'png' : 'jpeg') + ';base64,' + b.toString('base64'); } catch { return null; } });
  ipcMain.handle('probe', async (e, paths) => {
    const out = [];
    for (const p of [].concat(paths || [])) {
      let st; try { st = await fsp.stat(p); } catch { continue; }
      if (st.isDirectory()) out.push({ path: p, dir: true });
      else out.push(Object.assign({ path: p, size: st.size }, await probe(p)));
    }
    return out;
  });
  ipcMain.handle('expandAudio', async (e, paths) => {
    // foldery z dysku: wszystkie pliki audio w środku (po kolei, alfabetycznie)
    const exts = /\.(mp3|flac|wav|m4a|aac|ogg|oga|opus|wma|aiff?|ape|wv|mka|mp2|ac3|alac|mp4|m4b|webm|mkv|avi|mov|dts|amr|tta|caf)$/i;
    const out = [];
    const walk = async (p) => {
      let st; try { st = await fsp.stat(p); } catch { return; }
      if (st.isDirectory()) { const ents = (await fsp.readdir(p)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); for (const x of ents) await walk(path.join(p, x)); }
      else if (exts.test(p)) out.push(p);
    };
    for (const p of [].concat(paths || [])) await walk(p);
    return out;
  });
  ipcMain.handle('sizes', async (e, paths) => { const out = []; for (const p of [].concat(paths || [])) { const s = await walkSize(p); let dir = false; try { dir = (await fsp.stat(p)).isDirectory(); } catch { /* brak */ } out.push(Object.assign({ path: p, dir }, s)); } return out; });
  ipcMain.handle('pick', async (e, o) => {
    o = o || {};
    const T = tr();
    const filters = o.kind === 'audio' ? [{ name: T('Pliki audio'), extensions: ['mp3', 'flac', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'wma', 'aiff', 'aif', 'ape', 'wv', 'mka', 'mp4', 'webm', 'mkv'] }, { name: T('Wszystkie pliki'), extensions: ['*'] }]
      : o.kind === 'iso' ? [{ name: T('Obrazy płyt'), extensions: ['iso', 'img'] }] : o.kind === 'image' ? [{ name: T('Obrazy'), extensions: ['jpg', 'jpeg', 'png'] }] : [{ name: T('Wszystkie pliki'), extensions: ['*'] }];
    const props = o.folder ? ['openDirectory', 'multiSelections'] : o.multi ? ['openFile', 'multiSelections'] : ['openFile'];
    if (o.save) {
      const r = await dialog.showSaveDialog(win, { defaultPath: o.name || '', filters: o.kind === 'iso' ? [{ name: 'ISO', extensions: ['iso'] }] : o.kind === 'pdf' ? [{ name: 'PDF', extensions: ['pdf'] }] : filters });
      return r.canceled ? null : r.filePath;
    }
    if (o.dir) { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: o.defaultPath || undefined }); return r.canceled ? null : r.filePaths[0]; }
    const r = await dialog.showOpenDialog(win, { properties: props, filters: o.folder ? undefined : filters });
    return r.canceled ? null : r.filePaths;
  });
  ipcMain.handle('jobStart', (e, spec) => startJob(spec));
  ipcMain.on('jobCancel', (e, id) => cancelJob(+id));
  ipcMain.on('jobAnswer', (e, id, a) => { const job = jobs.get(+id); if (!job) return; if (job.answer) job.answer(String(a)); else answerJob(+id, a === 'ok' ? 'ok' : 'cancel'); });
  ipcMain.handle('mount', async (e, iso) => { try { const r = await ps('$i = Mount-DiskImage -ImagePath ' + psq(iso) + ' -PassThru; ($i | Get-Volume).DriveLetter'); return { ok: true, letter: r }; } catch (er) { return { ok: false, msg: er.message }; } });
  ipcMain.handle('unmount', async (e, iso) => { try { await ps('Dismount-DiskImage -ImagePath ' + psq(iso) + ' | Out-Null'); return { ok: true }; } catch (er) { return { ok: false, msg: er.message }; } });
  ipcMain.handle('print', async (e, html) => printHtml(String(html)));
  ipcMain.handle('savePdf', async (e, html, file) => { try { return await saveHtmlPdf(String(html), String(file)); } catch { return null; } });

  app.whenReady().then(() => {
    const ses = session.defaultSession;
    ses.setPermissionRequestHandler((wc, permission, cb) => cb(permission === 'clipboard-sanitized-write'));
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
