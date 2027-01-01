/* Audio i Płyty by Paker — komputer (Electron, Windows).
   Okno pokazuje wspólny interfejs (app/). Proces główny: kolejka zadań, FFmpeg (konwersja i kodowanie),
   moduł płyt pakerdisc.exe (IMAPI2: nagrywanie, czyszczenie, ISO; odczyt CD audio), MusicBrainz, AccurateRip.
   GPL-3.0, (C) 2026 PakerSoft (pakersoft.com) */
const { app, BrowserWindow, ipcMain, Menu, shell, dialog, session, powerSaveBlocker } = require('electron');
require('./menu-pol.js'); // Wklej pod prawym przyciskiem
const idle = require('./zajete.js'); // przed pierwszym ipcMain.handle
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const saveDir = require('./paker-folder')('Audio i Płyty', 'Audio and Discs'); // Pulpit/Paker/<nazwa>, do zmiany w ustawieniach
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
    width: 1180, height: 780, minWidth: 760, minHeight: 560, backgroundColor: '#0b101b',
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
      resolve({ ok: !!audio, dur, codec: audio ? audio[1] : '', tags, cover: /\(attached pic\)/.test(err) });
    });
  });
}

/* Odczyt parametrów filmu (FFmpeg -i) i miniatury. */
function probeVideo(file) {
  return new Promise((resolve) => {
    const p = spawn(ffmpegPath(), ['-hide_banner', '-nostdin', '-i', file], { windowsHide: true });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', () => resolve({ ok: false }));
    p.on('close', () => {
      const m = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(err);
      const dur = m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 0;
      const v = /Stream #\S+.*?: Video: (\w+)[^\n]*?, (\d{2,5})x(\d{2,5})(?: \[SAR (\d+):(\d+) DAR (\d+):(\d+)\])?/.exec(err);
      if (!v || !dur) return resolve({ ok: false, dur });
      const w = +v[2], h = +v[3];
      const sar = v[4] && +v[5] ? +v[4] / +v[5] : 1;
      const dar = (w * (sar || 1)) / h;
      const fps = /, ([\d.]+) fps/.exec(err);
      resolve({ ok: true, dur, w, h, dar, codec: v[1], fps: fps ? +fps[1] : 0, audio: /Stream #\S+.*?: Audio:/.test(err), interlaced: /(top|bottom) first|interlaced/i.test(v[0]) });
    });
  });
}
function videoThumb(file, at) {
  return new Promise((resolve) => {
    const p = spawn(ffmpegPath(), ['-hide_banner', '-nostdin', '-ss', String(at), '-i', String(file), '-an', '-frames:v', '1', '-vf', 'scale=160:-2', '-f', 'image2', '-c:v', 'mjpeg', 'pipe:1'], { windowsHide: true });
    const bufs = []; p.stdout.on('data', (d) => bufs.push(d)); p.on('error', () => resolve(null));
    p.on('close', () => { const b = Buffer.concat(bufs); resolve(b.length > 100 ? 'data:image/jpeg;base64,' + b.toString('base64') : null); });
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

function inArgs(src) {
  // src: ścieżka albo { path, seg: { start, end } } – utwór wycięty z jednego pliku (obraz płyty + CUE)
  if (typeof src === 'string') return ['-i', src];
  const a = [];
  if (src.seg) { a.push('-ss', String(src.seg.start)); if (src.seg.end) a.push('-to', String(src.seg.end)); }
  return a.concat(['-i', src.path]);
}
async function encode(job, src, dst, o, dur, onP, meta, cover, noPic) {
  const F = FORMATS[o.format] || FORMATS.mp3;
  const args = inArgs(src);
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

/* ====================== CUE, raport zgrywania, listy odtwarzania ====================== */
const msf = (f) => { f = Math.max(0, Math.round(f)); return String(Math.floor(f / 4500)).padStart(2, '0') + ':' + String(Math.floor(f / 75) % 60).padStart(2, '0') + ':' + String(f % 75).padStart(2, '0'); };
const cq = (v) => '"' + String(v || '').replace(/"/g, "'") + '"';
function cueText(s, a, list, single) {
  const L = [];
  if (s.genre) L.push('REM GENRE ' + cq(s.genre));
  if (s.year) L.push('REM DATE ' + String(s.year).replace(/\D/g, ''));
  if (a) L.push('REM DISCID ' + arIds(a).cddb.toString(16).toUpperCase().padStart(8, '0'));
  L.push('REM COMMENT ' + cq('Audio & Discs by Paker ' + app.getVersion()));
  L.push('PERFORMER ' + cq(s.artist)); L.push('TITLE ' + cq(s.album));
  let lastFile = null;
  list.forEach((x, i) => {
    if (x.file !== lastFile) { L.push('FILE ' + cq(x.file) + ' ' + (/\.(wav)$/i.test(x.file) ? 'WAVE' : /\.mp3$/i.test(x.file) ? 'MP3' : 'WAVE')); lastFile = x.file; }
    L.push('  TRACK ' + String(i + 1).padStart(2, '0') + ' AUDIO');
    L.push('    TITLE ' + cq(x.t.title || ('Track ' + x.t.n)));
    L.push('    PERFORMER ' + cq(x.t.artist || s.artist));
    L.push('    INDEX 01 ' + msf(single ? x.start : 0));
  });
  return L.join('\r\n') + '\r\n';
}
function ripLog(s, a, tracks, ar, image) {
  const fmt = (FORMATS[s.format] || FORMATS.mp3).ext.toUpperCase() + (s.quality ? ' (' + s.quality + ')' : '');
  const L = ['Audio & Discs by Paker ' + app.getVersion() + ' – extraction log', 'Date: ' + new Date().toISOString().replace('T', ' ').slice(0, 19), '',
    'Disc: ' + (s.artist || '') + ' / ' + (s.album || ''), 'Drive: ' + (s.driveName || s.drive + ':'), 'Read offset correction: ' + (s.offset > 0 ? '+' : '') + (s.offset || 0),
    'Secure mode (double read): ' + (s.secure ? 'Yes' : 'No'), 'Output format: ' + fmt + (s.single ? ', single file + CUE' : ', one file per track'), 'Normalize: ' + (s.normalize && !s.single ? 'Yes (EBU R128)' : 'No'),
    'AccurateRip: ' + (s.accurate ? 'Yes' : 'No')];
  if (a) { L.push('MusicBrainz disc ID: ' + mbDiscId(a)); L.push('', 'TOC', '  Track |   Start  |  Length  | Start sector | End sector');
    a.audio.forEach((t) => L.push('  ' + String(t.n).padStart(5) + ' | ' + msf(t.lba) + ' | ' + msf(t.end - t.lba) + ' | ' + String(t.lba).padStart(12) + ' | ' + String(t.end - 1).padStart(10))); }
  L.push('');
  let okN = 0, badN = 0, errN = 0;
  tracks.forEach((t, i) => {
    const r = ar[i] || {};
    L.push('Track ' + String(t.n).padStart(2, '0') + ' – ' + (t.title || ''));
    if (r.file || image) L.push('  Filename: ' + (r.file || image));
    L.push('  Copy CRC: ' + (r.crc || '—'));
    L.push('  Suspicious sectors: ' + (r.suspicious || 0));
    if (r.suspicious) errN++;
    const st = r.status === 'ok' ? 'Accurately ripped (confidence ' + r.conf + ')' : r.status === 'mismatch' ? 'Not accurate (checksum differs)' : r.status === 'notfound' ? 'Disc not present in database' : r.status === 'offline' ? 'Database not reachable' : 'Not checked';
    if (r.status === 'ok') okN++; else if (r.status === 'mismatch') badN++;
    L.push('  AccurateRip: ' + st + (r.ar1 ? '  [v1 ' + r.ar1 + ', v2 ' + r.ar2 + ']' : ''));
    L.push('');
  });
  L.push('Summary: ' + tracks.length + ' track(s); accurate: ' + okN + '; not accurate: ' + badN + '; with read errors: ' + errN);
  L.push(errN || badN ? 'There were problems – check the tracks listed above.' : 'No errors occurred.');
  return L.join('\r\n') + '\r\n';
}
const AUDIO_EXT = /\.(mp3|flac|wav|m4a|aac|ogg|oga|opus|wma|aiff?|ape|wv|mka|mp2|ac3|alac|mp4|m4b|webm|mkv|avi|mov|dts|amr|tta|caf)$/i;
async function readText(f) { const b = await fsp.readFile(f); let t = b.toString('utf8'); if (t.includes('\ufffd')) t = b.toString('latin1'); return t.replace(/^\ufeff/, ''); }
/* CUE: utwory z jednego pliku (obraz płyty) albo z wielu plików */
async function parseCue(file) {
  const dir = path.dirname(file); const txt = await readText(file);
  const out = []; let cur = null, album = '', albumArtist = '', fileName = '';
  const val = (l) => { const m = /^\s*\w+\s+(?:"([^"]*)"|(\S+))/.exec(l); return m ? (m[1] != null ? m[1] : m[2]) : ''; };
  for (const line of txt.split(/\r?\n/)) {
    const k = line.trim().split(/\s+/)[0].toUpperCase();
    if (k === 'FILE') { const m = /^\s*FILE\s+(?:"([^"]+)"|(\S+))/i.exec(line); fileName = m ? path.resolve(dir, m[1] || m[2]) : ''; }
    else if (k === 'TRACK') { cur = { n: parseInt(line.trim().split(/\s+/)[1], 10), file: fileName, audio: /AUDIO/i.test(line), title: '', artist: '' }; out.push(cur); }
    else if (k === 'TITLE') { if (cur) cur.title = val(line); else album = val(line); }
    else if (k === 'PERFORMER') { if (cur) cur.artist = val(line); else albumArtist = val(line); }
    else if (k === 'INDEX' && cur) { const p = line.trim().split(/\s+/); if (p[1] === '01') { const m = p[2].split(':').map(Number); cur.start = (m[0] * 60 + m[1]) + m[2] / 75; } }
  }
  const tr = out.filter((t) => t.audio && t.file);
  tr.forEach((t, i) => { const nx = tr[i + 1]; t.end = nx && nx.file === t.file ? nx.start : 0; if (!t.artist) t.artist = albumArtist; t.album = album; });
  return tr;
}
async function parsePlaylist(file) {
  const dir = path.dirname(file); const txt = await readText(file); const out = [];
  for (let l of txt.split(/\r?\n/)) {
    l = l.trim(); if (!l || l.startsWith('#') || l.startsWith('[')) continue;
    const m = /^File\d+=(.*)$/i.exec(l); if (/=/.test(l) && !m) continue;
    const p = (m ? m[1] : l).replace(/^file:\/\/\/?/i, '');
    out.push(path.resolve(dir, decodeURIComponent(p)));
  }
  return out;
}
/* Pliki, foldery, listy odtwarzania i CUE → lista utworów z długością i tagami */
async function loadAudio(paths) {
  const flat = [];
  const walk = async (p) => {
    let st; try { st = await fsp.stat(p); } catch { return; }
    if (st.isDirectory()) { const ents = (await fsp.readdir(p)).sort((x, y) => x.localeCompare(y, undefined, { numeric: true })); for (const x of ents) await walk(path.join(p, x)); }
    else if (/\.cue$/i.test(p)) flat.push({ cue: p });
    else if (/\.(m3u8?|pls)$/i.test(p)) { for (const q of await parsePlaylist(p)) if (AUDIO_EXT.test(q)) flat.push({ path: q }); }
    else if (AUDIO_EXT.test(p)) flat.push({ path: p });
  };
  for (const p of [].concat(paths || [])) await walk(p);
  // pliki opisane przez CUE w tym samym folderze nie trafiają na listę drugi raz
  const covered = new Set();
  const cues = [];
  for (const x of flat) if (x.cue) { const t = await parseCue(x.cue).catch(() => []); cues.push({ cue: x.cue, t }); t.forEach((y) => covered.add(path.resolve(y.file))); }
  const out = []; const probed = new Map();
  const pr = async (f) => { if (!probed.has(f)) { let st = null; try { st = await fsp.stat(f); } catch { /* brak */ } probed.set(f, st ? Object.assign({ size: st.size }, await probe(f)) : { ok: false }); } return probed.get(f); };
  for (const x of flat) {
    if (x.cue) {
      const c = cues.find((q) => q.cue === x.cue);
      for (const t of c.t) {
        const info = await pr(t.file); if (!info.ok) continue;
        const end = t.end || info.dur;
        out.push({ path: t.file, name: path.basename(t.file), ok: true, codec: info.codec, size: 0, dur: Math.max(0, end - t.start), seg: { start: t.start, end: t.end || 0, n: t.n }, title: t.title, artist: t.artist, album: t.album, tags: { title: t.title, artist: t.artist } });
      }
    } else if (!covered.has(path.resolve(x.path))) {
      const info = await pr(x.path);
      out.push(Object.assign({ path: x.path, name: path.basename(x.path) }, info));
    }
  }
  return out;
}

/* ====================== obrazy płyt: BIN/CUE, NRG, IMG, MDF → ISO ====================== */
async function imageToIso(job, src, dst, onP) {
  if (/\.cue$/i.test(src)) {
    const txt = await readText(src); const m = /FILE\s+(?:"([^"]+)"|(\S+))/i.exec(txt);
    if (!m) throw errc('image_unknown');
    if (/TRACK\s+\d+\s+AUDIO/i.test(txt) && !/MODE[12]/i.test(txt)) throw errc('image_audio');
    src = path.resolve(path.dirname(src), m[1] || m[2]);
  }
  const fd = await fsp.open(src, 'r');
  try {
    const size = (await fd.stat()).size;
    const at = async (off, n) => { const b = Buffer.alloc(n); const r = await fd.read(b, 0, n, off); return b.subarray(0, r.bytesRead); };
    const sig = (b) => { const s2 = b.toString('latin1'); return /^\x01CD001|^\x00BEA01|^\x00CD001/.test(s2) ; };
    // [rozmiar sektora, początek danych w sektorze, przesunięcie początku obrazu]
    const layouts = [[2048, 0, 0], [2048, 0, 307200], [2352, 16, 0], [2352, 24, 0], [2352, 16, 307200], [2352, 24, 307200], [2336, 8, 0], [2448, 16, 0], [2448, 24, 0]];
    let L = null;
    for (const l of layouts) { const b = await at(l[2] + 16 * l[0] + l[1], 6); if (b.length === 6 && sig(b)) { L = l; break; } }
    if (!L) throw errc('image_unknown');
    if (L[0] === 2048 && L[2] === 0 && /\.iso$/i.test(dst) && path.resolve(src) === path.resolve(dst)) return { kind: 'iso' };
    const out = await fsp.open(dst + '.part', 'w');
    try {
      const sectors = Math.floor((size - L[2]) / L[0]); const CH = 256;
      const buf = Buffer.alloc(CH * L[0]); const ob = Buffer.alloc(CH * 2048);
      for (let s0 = 0; s0 < sectors; s0 += CH) {
        if (job && job.cancelled) throw errc('cancelled');
        const n = Math.min(CH, sectors - s0);
        const r = await fd.read(buf, 0, n * L[0], L[2] + s0 * L[0]);
        const got = Math.floor(r.bytesRead / L[0]);
        if (L[0] === 2048) buf.copy(ob, 0, 0, got * 2048);
        else for (let k = 0; k < got; k++) buf.copy(ob, k * 2048, k * L[0] + L[1], k * L[0] + L[1] + 2048);
        await out.write(ob, 0, got * 2048);
        if (onP && (s0 / CH) % 16 === 0) onP(s0 / sectors);
      }
    } finally { await out.close(); }
    await fsp.rm(dst, { force: true }); await fsp.rename(dst + '.part', dst);
    return { kind: L[0] === 2048 ? 'iso' : 'raw' + L[0] };
  } finally { await fd.close(); }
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
      const stem = f.seg ? String(f.seg.n || i + 1).padStart(2, '0') + ' ' + safe(f.title || 'Track') : path.basename(f.path, path.extname(f.path));
      let dst = path.join(dir, stem + '.' + F.ext);
      if (path.resolve(dst) === path.resolve(f.path)) dst = path.join(dir, path.basename(f.path, path.extname(f.path)) + ' (' + s.format + ').' + F.ext);
      if (!s.overwrite) dst = await freeName(dst);
      setP(job, i / n, 'converting', { i: i + 1, n, name: path.basename(f.path) });
      const meta = f.seg ? { title: f.title || '', artist: f.artist || '', album: f.album || '', track: String(f.seg.n || i + 1) } : null;
      await encode(job, f.seg ? { path: f.path, seg: f.seg } : f.path, dst, s, f.dur, (p) => setP(job, (i + p) / n, 'converting', { i: i + 1, n, name: f.title || path.basename(f.path) }), meta);
      out.push(dst);
    }
    return { files: out, dir: out.length ? path.dirname(out[0]) : '' };
  },

  async rip(job, s) {
    const tracks = s.tracks.filter((t) => t.on);
    const n = tracks.length; const out = []; const ar = []; const wavs = [];
    const a = audioToc(s.toc || { tracks: [] });
    const total = a ? a.audio.length : 0;
    const F = FORMATS[s.format] || FORMATS.mp3;
    let cover = null;
    const fill = (pat, t) => pat.replace(/\{(\w+)\}/g, (m, k) => safe(k === 'n' ? String(t.n).padStart(2, '0') : k === 'title' ? t.title || ('Track ' + t.n) : k === 'artist' ? (t.artist || s.artist || 'Unknown') : k === 'album' ? (s.album || 'Album') : k === 'year' ? (s.year || '') : k === 'genre' ? (s.genre || '') : m)) || ('Track ' + t.n);
    if (s.coverFile && fs.existsSync(s.coverFile)) cover = s.coverFile;
    else if (s.mbid) cover = await fetchCover(s.mbid, path.join(job.tmp, 'cover.jpg'));
    let arDb = null;
    if (s.accurate && a) arDb = await accurateRip(a);
    const single = !!s.single; // cała płyta jako jeden plik + CUE
    const encShare = single ? 0.0 : 0.3;
    for (let i = 0; i < n; i++) {
      if (job.cancelled) throw errc('cancelled');
      const t = tracks[i];
      const wav = path.join(job.tmp, 'track' + t.n + '.wav');
      const step = (p, act) => setP(job, ((i + p) / n) * (single ? 0.75 : 1), act, { i: i + 1, n, name: t.title || ('Track ' + t.n) });
      step(0, 'reading');
      const r = await helper(['rip', '--drive', s.drive, '--track', String(t.n), '--out', wav, '--offset', String(s.offset || 0), '--secure', s.secure ? '1' : '0'].concat(s.slow ? ['--speed', '706'] : []),
        (o) => { if (o.t === 'progress') step(o.p * (1 - encShare), 'reading'); }, job);
      // AccurateRip: porównanie sum z bazą
      const arr = { track: t.n, crc: r.crc, ar1: r.ar1, ar2: r.ar2, suspicious: r.suspicious || 0, status: 'off' };
      if (s.accurate) {
        if (!arDb || !arDb.found) arr.status = arDb && arDb.error ? 'offline' : 'notfound';
        else {
          const idx = a.audio.findIndex((x) => x.n === t.n);
          const hit = (arDb.tracks[idx] || []).filter((c) => c.crc === r.ar2 || c.crc === r.ar1);
          arr.status = hit.length ? 'ok' : 'mismatch';
          arr.conf = hit.reduce((m, c) => Math.max(m, c.conf), 0);
        }
      }
      if (single) { wavs.push({ t, wav }); arr.file = ''; }
      else {
        const rel = fill(s.pattern || '{artist} - {album}/{n} {title}', t).split('/').map(safe).join(path.sep);
        let dst = path.join(s.outDir, rel + '.' + F.ext);
        if (!s.overwrite) dst = await freeName(dst);
        const meta = { title: t.title || '', artist: t.artist || s.artist || '', album_artist: s.artist || '', album: s.album || '', date: s.year || '', genre: s.genre || '', track: t.n + '/' + total };
        step(0.7, 'encoding');
        await encode(job, wav, dst, s, ((t.end || 0) - (t.lba || 0)) / 75, (p) => step(0.7 + 0.3 * p, 'encoding'), meta, cover);
        await fsp.rm(wav, { force: true });
        out.push(dst); arr.file = dst;
      }
      ar.push(arr);
      jobSend(job, { trackDone: arr });
    }
    let dir = '', image = '';
    if (single && wavs.length) {
      // jeden plik: sklejamy PCM wszystkich ścieżek, kodujemy raz, CUE opisuje granice utworów
      const base0 = fill(s.pattern || '{artist} - {album}/{n} {title}', wavs[0].t).split('/').map(safe);
      dir = path.join(s.outDir, ...base0.slice(0, -1));
      const name = safe([s.artist, s.album].filter(Boolean).join(' - ')) || 'CD';
      image = await freeName(path.join(dir, name + '.' + F.ext));
      const big = path.join(job.tmp, 'disc.wav');
      let bytes = 0; for (const w of wavs) bytes += (await fsp.stat(w.wav)).size - 44;
      const hdr = Buffer.alloc(44); hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + bytes, 4); hdr.write('WAVEfmt ', 8); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22); hdr.writeUInt32LE(44100, 24); hdr.writeUInt32LE(176400, 28); hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34); hdr.write('data', 36); hdr.writeUInt32LE(bytes, 40);
      await fsp.writeFile(big, hdr);
      for (const w of wavs) { await new Promise((res, rej) => { fs.createReadStream(w.wav, { start: 44 }).on('error', rej).pipe(fs.createWriteStream(big, { flags: 'a' })).on('finish', res).on('error', rej); }); await fsp.rm(w.wav, { force: true }); }
      const meta = { title: s.album || '', artist: s.artist || '', album_artist: s.artist || '', album: s.album || '', date: s.year || '', genre: s.genre || '' };
      await encode(job, big, image, Object.assign({}, s, { normalize: false }), bytes / 176400, (p) => setP(job, 0.75 + 0.25 * p, 'encoding'), meta, cover);
      await fsp.rm(big, { force: true });
      out.push(image);
      let pos = 0;
      const cueT = wavs.map((w) => { const x = { t: w.t, file: path.basename(image), start: pos }; pos += (w.t.end - w.t.lba); return x; });
      await fsp.writeFile(image.replace(/\.[^.]+$/, '.cue'), '\ufeff' + cueText(s, a, cueT, true), 'utf8');
    } else if (out.length) {
      dir = path.dirname(out[0]);
      if (s.cue) {
        const cueT = tracks.map((t, i) => ({ t, file: path.relative(dir, out[i]), start: 0 }));
        await fsp.writeFile(path.join(dir, safe(s.album || 'CD') + '.cue'), '\ufeff' + cueText(s, a, cueT, false), 'utf8');
      }
    }
    if (cover && dir) { try { await fsp.copyFile(cover, path.join(dir, 'folder.jpg')); } catch { /* ignoruj */ } }
    if (s.playlist && out.length && !single) {
      const m3u = '#EXTM3U\r\n' + out.map((f) => path.relative(dir, f)).join('\r\n') + '\r\n';
      try { await fsp.writeFile(path.join(dir, safe(s.album || 'playlist') + '.m3u8'), m3u, 'utf8'); } catch { /* ignoruj */ }
    }
    if (s.log && dir) { try { await fsp.writeFile(path.join(dir, safe(s.album || 'CD') + '.log'), '\ufeff' + ripLog(s, a, tracks, ar, image), 'utf8'); } catch { /* ignoruj */ } }
    if (s.ejectAfter) { try { await helper(['eject', '--drive', s.drive]); } catch { /* ignoruj */ } }
    return { files: out, dir, ar };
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

  async burnSpan(job, s) {
    // duże dane na kilka płyt: każdy plik w całości na jednej płycie, z zachowaniem folderów, plus spis płyt
    const list = [];
    for (const it of s.items) await listFiles(it.path, path.basename(it.path), list);
    list.sort((a, b) => a.rel.localeCompare(b.rel, undefined, { numeric: true }));
    const cap = Math.floor(s.capacity * 0.97) - 4 * 1024 * 1024;
    const discs = []; let cur = null;
    for (const f of list) {
      const need = Math.ceil(f.size / 2048) * 2048 + 2048;
      if (need > cap) throw errc('file_too_large_disc', f.rel);
      if (!cur || cur.size + need > cap) { cur = { files: [], size: 0 }; discs.push(cur); }
      cur.files.push(f); cur.size += need;
    }
    const n = discs.length;
    const label = (s.label || 'Backup').slice(0, 24);
    const index = path.join(job.tmp, 'Spis plyt.txt');
    const lines = [label + ' – ' + n + ' disc(s), ' + new Date().toISOString().slice(0, 10), ''];
    discs.forEach((d, k) => { lines.push('=== ' + (k + 1) + ' / ' + n + ' ==='); d.files.forEach((f) => lines.push(f.rel)); lines.push(''); });
    await fsp.writeFile(index, '\ufeff' + lines.join('\r\n'), 'utf8');
    for (let k = 0; k < n; k++) {
      if (job.cancelled) throw errc('cancelled');
      if (k > 0) { job.phase = ''; await askDisc(job, k + 1, n); }
      const entries = discs[k].files.map((f) => f.src + '\t' + f.rel).concat([index + '\t' + 'Spis plyt.txt']);
      const args = ['burn-data', '--drive', s.drive, '--list', await listFile(job, entries), '--label', label + ' ' + (k + 1) + '-' + n, '--close', '1'];
      if (s.speed) args.push('--speed', String(s.speed));
      job.phase = 'burn';
      const base = k / n, part = 1 / n;
      await helper(args, (o) => { if (o.t === 'progress') setP(job, base + part * (s.verify ? 0.8 : 1) * o.p, o.a === 'adding' ? 'preparing' : o.a, { i: k + 1, n }); }, job);
      job.phase = '';
      if (s.verify) await verifyData(job, s.drive, null, discs[k].files);
      try { await helper(['eject', '--drive', s.drive]); } catch { /* ignoruj */ }
    }
    return { discs: n };
  },

  async burnMp3(job, s) {
    // najpierw wszystko do MP3 (pliki MP3 zostają bez zmian), potem płyta z danymi
    const dir = path.join(job.tmp, safe(s.label || 'MP3'));
    await fsp.mkdir(dir, { recursive: true });
    const n = s.files.length;
    for (let i = 0; i < n; i++) {
      if (job.cancelled) throw errc('cancelled');
      const f = s.files[i];
      const name = String(i + 1).padStart(String(n).length < 2 ? 2 : String(n).length, '0') + ' ' + safe(f.title || path.basename(f.path, path.extname(f.path))) + '.mp3';
      const dst = path.join(dir, name);
      setP(job, (i / n) * 0.5, 'converting', { i: i + 1, n, name: path.basename(f.path) });
      if (/\.mp3$/i.test(f.path) && !f.seg && !s.normalize && !s.reencode) await fsp.copyFile(f.path, dst);
      else await encode(job, f.seg ? { path: f.path, seg: f.seg } : f.path, dst, { format: 'mp3', quality: s.quality || '192', normalize: s.normalize }, f.dur, (p) => setP(job, ((i + p) / n) * 0.5, 'converting', { i: i + 1, n, name: path.basename(f.path) }));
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
      const args = inArgs(f.seg ? { path: f.path, seg: f.seg } : f.path).concat(['-map', '0:a:0', '-vn']);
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
    if (s.gapless) args.push('--gapless', '1');
    job.phase = 'burn'; let warn = '';
    const r = await helper(args, (o) => { if (o.t === 'progress') setP(job, 0.3 + o.p * 0.7, o.a, o.track ? { i: o.track, n: o.tracks } : undefined); else if (o.t === 'warn') { warn = o.code; jobSend(job, { warn: o.code }); } }, job);
    job.phase = '';
    return { gapless: !!r.gapless, warn };
  },

  async burnIso(job, s) {
    let iso = s.iso;
    if (!/\.iso$/i.test(iso)) { iso = path.join(job.tmp, 'image.iso'); await imageToIso(job, s.iso, iso, (p) => setP(job, p, 'preparing')); }
    const args = ['burn-iso', '--drive', s.drive, '--iso', iso, '--copies', String(s.copies || 1), '--verify', s.verify ? '1' : '0'];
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

  /* Płyta DVD-Video z plików wideo: kodowanie MPEG-2, tworzenie VIDEO_TS i obrazu, nagrywanie. */
  async dvdVideo(job, s) {
    const DV = require('./dvdvideo'); const DI = require('./dvdiso');
    const ntsc = s.system === 'ntsc';
    const H = ntsc ? 480 : 576;
    const files = s.files;
    const total = files.reduce((a, f) => a + (f.dur || 0), 0) || 1;
    let wide = s.aspect === '16:9' ? true : s.aspect === '4:3' ? false : files.reduce((a, f) => a + (f.dar >= 1.5 ? f.dur : -f.dur), 0) >= 0;
    const capSect = s.disc === 'dvd9' ? 4173824 : 2295104;
    const budget = capSect * 2048 * 0.965 - 4e6;
    const kbpsAll = (budget * 8) / 1000 / total;
    const vk = Math.floor(Math.min(8000, kbpsAll * 0.96 - 192));
    if (vk < 600) throw errc('dvd_too_long');
    const sarT = ntsc ? (wide ? '32/27' : '8/9') : (wide ? '64/45' : '16/15');
    const cw = Math.round((H * (wide ? 16 / 9 : 4 / 3)) / 2) * 2;
    const enc = [];
    let doneDur = 0;
    for (let i = 0; i < files.length; i++) {
      if (job.cancelled) throw errc('cancelled');
      const f = files[i];
      const out = path.join(job.tmp, 'title' + (i + 1) + '.mpg');
      const vf = (f.interlaced ? 'yadif,' : '') + "scale='trunc(iw*sar/2)*2':ih,setsar=1,scale=" + cw + ':' + H + ':force_original_aspect_ratio=decrease,pad=' + cw + ':' + H + ':(ow-iw)/2:(oh-ih)/2,scale=720:' + H + ',setsar=' + sarT;
      const args = ['-i', f.path];
      if (!f.audio) args.push('-f', 'lavfi', '-t', String(Math.max(1, f.dur || 1)), '-i', 'anullsrc=r=48000:cl=stereo');
      args.push('-map', '0:v:0', '-map', f.audio ? '0:a:0' : '1:a:0', '-target', ntsc ? 'ntsc-dvd' : 'pal-dvd', '-vf', vf, '-aspect', wide ? '16:9' : '4:3',
        '-b:v', vk + 'k', '-maxrate', '9000k', '-bufsize', '1835k', '-c:a', 'ac3', '-b:a', '192k', '-ac', '2', '-ar', '48000', '-sn', '-dn', '-map_metadata', '-1');
      if (!f.audio) args.push('-shortest');
      args.push(out);
      await ffmpeg(args, f.dur, (p) => setP(job, ((doneDur + p * f.dur) / total) * 0.8, 'encoding', { i: i + 1, n: files.length, name: path.basename(f.path) }), job);
      doneDur += f.dur || 0;
      enc.push({ file: out, chapters: (() => { const c = []; const step = (s.chapters || 0) * 60; if (step > 0) for (let t = step; t < (f.dur || 0) - 30; t += step) c.push(t); return c; })() });
    }
    const label = (s.label || 'DVD').slice(0, 32);
    let authorDir;
    if (s.output === 'folder') authorDir = await freeName(path.join(s.folder, safe(label) || 'DVD'));
    else authorDir = path.join(job.tmp, 'dvd');
    await DV.authorDvd(enc, authorDir, { ntsc, wide, channels: 2 }, (p) => setP(job, 0.8 + p * 0.08, 'authoring'), () => job.cancelled);
    for (const e of enc) await fsp.rm(e.file, { force: true }).catch(() => {});
    if (s.output === 'folder') return { dir: authorDir, files: [path.join(authorDir, 'VIDEO_TS')], dvd: { titles: enc.length } };
    const iso = s.output === 'iso' ? await freeName(s.iso) : path.join(job.tmp, 'dvd.iso');
    const r = await DI.makeDvdIso(authorDir, iso, label, (p) => setP(job, 0.88 + p * (s.output === 'iso' ? 0.12 : 0.04), 'imaging'), () => job.cancelled);
    await fsp.rm(authorDir, { recursive: true, force: true }).catch(() => {});
    if (r.sectors > capSect) throw errc('dvd_too_big');
    if (s.output === 'iso') return { files: [iso], dir: path.dirname(iso), dvd: { titles: enc.length } };
    const args = ['burn-iso', '--drive', s.drive, '--iso', iso, '--copies', String(s.copies || 1), '--verify', s.verify ? '1' : '0'];
    if (s.speed) args.push('--speed', String(s.speed));
    job.phase = 'burn';
    await helper(args, (o) => {
      if (o.t === 'progress') setP(job, 0.92 + o.p * 0.08, o.a, o.copies > 1 ? { i: o.copy, n: o.copies } : undefined);
      else if (o.t === 'need-disc') { job.phase = ''; jobSend(job, { ask: 'next-disc', i: o.copy, n: o.copies }); job.phase = 'burn'; }
      else if (o.t === 'verify') jobSend(job, { verified: o.ok });
    }, job);
    job.phase = '';
    return { dvd: { titles: enc.length } };
  },

  /* Pendrive startowy z ISO. Zapis na dysk wymaga uprawnień administratora, więc moduł płyt
     uruchamiamy przez UAC; postęp czytamy z pliku dziennika, a przerwanie zgłaszamy plikiem-znacznikiem. */
  async usb(job, s) {
    const log = path.join(job.tmp, 'usb.log'), cancel = path.join(job.tmp, 'usb.cancel');
    const q = (v) => '"' + String(v).replace(/"/g, '\\"') + '"';
    const args = ['usb-write', '--disk', s.disk, '--size', s.size, '--serial', s.serial || '', '--name', s.name || '', '--iso', s.iso, '--mode', s.mode, '--label', s.label || 'BOOT', '--verify', s.verify ? '1' : '0', '--log', log, '--cancel', cancel]
      .map((a, i) => (i % 2 === 0 ? q(a) : a)).join(' ');
    const psq = (v) => "'" + String(v).replace(/'/g, "''") + "'";
    const cmd = '$p = Start-Process -FilePath ' + psq(helperPath()) + ' -ArgumentList ' + psq(args) + ' -Verb RunAs -WindowStyle Hidden -PassThru -Wait; exit $p.ExitCode';
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', cmd], { windowsHide: true });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    let pos = 0, result = null, failure = null;
    const readLog = () => {
      let b; try { b = fs.readFileSync(log); } catch { return; }
      if (b.length <= pos) return;
      const txt = b.subarray(pos).toString('utf8');
      const cut = txt.lastIndexOf('\n'); if (cut < 0) return;
      pos += Buffer.byteLength(txt.slice(0, cut + 1));
      for (const line of txt.slice(0, cut).split('\n')) {
        let o; try { o = JSON.parse(line.trim().replace(/^\uFEFF/, '')); } catch { continue; }
        if (o.t === 'progress') setP(job, o.p, o.a);
        else if (o.t === 'result') result = o;
        else if (o.t === 'error') failure = o;
      }
    };
    const timer = setInterval(() => { readLog(); if (job.cancelled) { try { fs.writeFileSync(cancel, '1'); } catch { /* ignoruj */ } } }, 300);
    const code = await new Promise((res) => p.on('close', res));
    clearInterval(timer); readLog();
    if (job.cancelled) throw errc('cancelled');
    if (failure) throw errc(failure.code, failure.msg);
    if (!result) throw errc(/cancel|anulowan|abgebrochen/i.test(err) || code === 1 && !fs.existsSync(log) ? 'usb_no_admin' : 'error', err.trim());
    return { usb: true };
  },

  async convertImage(job, s) {
    const r = await imageToIso(job, s.src, s.out, (p) => setP(job, p, 'converting'));
    return { files: [s.out], dir: path.dirname(s.out), kind: r.kind };
  },

  async tags(job, s) {
    const MUX = { mp3: 'mp3', flac: 'flac', m4a: 'mp4', mp4: 'mp4', m4b: 'mp4', ogg: 'ogg', oga: 'ogg', opus: 'opus', wma: 'asf', wav: 'wav', aif: 'aiff', aiff: 'aiff' };
    const PIC = { mp3: 1, flac: 1, m4a: 1, mp4: 1, m4b: 1 };
    const n = s.files.length; const out = []; const failed = [];
    for (let i = 0; i < n; i++) {
      if (job.cancelled) throw errc('cancelled');
      const f = s.files[i];
      const ext = path.extname(f.path).slice(1).toLowerCase();
      setP(job, i / n, 'writing', { i: i + 1, n, name: path.basename(f.path) });
      if (!MUX[ext]) { failed.push(path.basename(f.path)); continue; }
      const args = ['-i', f.path];
      const newPic = f.cover && f.cover !== 'keep' && f.cover !== 'remove' && PIC[ext] && fs.existsSync(f.cover);
      if (newPic) args.push('-i', f.cover);
      args.push('-map', '0:a');
      if (newPic) args.push('-map', '1:0', '-disposition:v', 'attached_pic', '-c:v', ext === 'flac' ? 'copy' : 'mjpeg');
      else if (f.cover !== 'remove' && PIC[ext]) args.push('-map', '0:v?');
      args.push('-c:a', 'copy');
      if (!newPic) args.push('-c:v', 'copy');
      args.push('-map_metadata', '0');
      for (const [k, v] of Object.entries(f.tags || {})) args.push('-metadata', k + '=' + (v == null ? '' : String(v)));
      if (ext === 'mp3') args.push('-id3v2_version', '3', '-write_id3v1', '1');
      const tmp = path.join(path.dirname(f.path), '.' + path.basename(f.path) + '.paker-tmp');
      try {
        await ffmpeg(args.concat(['-f', MUX[ext], tmp]), 0, null, job);
        await fsp.rm(f.path, { force: true }); await fsp.rename(tmp, f.path);
        let final = f.path;
        if (f.rename) {
          const target = path.join(path.dirname(f.path), safe(f.rename) + '.' + ext);
          if (path.resolve(target) !== path.resolve(f.path)) { final = await freeName(target); await fsp.rename(f.path, final); }
        }
        out.push({ from: f.path, to: final });
      } catch (e) { await fsp.rm(tmp, { force: true }); if (e.code === 'cancelled') throw e; failed.push(path.basename(f.path)); }
    }
    if (failed.length && !out.length) throw errc('tags_failed', failed.slice(0, 5).join(', '));
    return { renamed: out, failed, dir: out.length ? path.dirname(out[0].to) : '' };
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

  async scan(job, s) {
    const args = ['scan', '--drive', s.drive, '--cells', String(s.cells || 400)].concat(s.speed ? ['--speed', String(s.speed)] : []);
    const res = await helper(args, (o) => {
      if (o.t === 'scan-start') jobSend(job, { scan: { start: true, sectors: o.sectors, cells: o.cells, audio: o.audio } });
      else if (o.t === 'progress') { job.scan = { cell: o.cell, s: o.s, bad: o.bad, slow: o.slow, kbps: o.kbps }; setP(job, o.p, 'scanning', { bad: o.bad, slow: o.slow }); if (o.s > 0) jobSend(job, { scan: job.scan }); }
    }, job);
    return { scan: { map: res.map, sectors: res.sectors, bad: res.bad, slow: res.slow, secs: res.secs, audio: res.audio } };
  },

  /* Ratowanie plików z porysowanej płyty: kopiuje wszystko, co się da, a nieczytelne fragmenty wypełnia zerami. */
  async salvage(job, s) {
    const list = [];
    await listFiles(s.src, '', list);
    const total = list.reduce((a, f) => a + f.size, 0) || 1;
    let done = 0; const damaged = []; const failed = []; let badBytes = 0;
    const CH = 64 * 1024, SEC = 2048;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (job.cancelled) throw errc('cancelled');
      const dst = path.join(s.out, f.rel);
      await fsp.mkdir(path.dirname(dst), { recursive: true });
      let src;
      try { src = await fsp.open(f.src, 'r'); } catch { failed.push(f.rel); done += f.size; continue; }
      const out = await fsp.open(dst, 'w');
      let bad = 0;
      try {
        const buf = Buffer.alloc(CH);
        for (let pos = 0; pos < f.size; pos += CH) {
          if (job.cancelled) throw errc('cancelled');
          const want = Math.min(CH, f.size - pos);
          let ok = false;
          try { const r = await src.read(buf, 0, want, pos); ok = r.bytesRead === want; } catch { ok = false; }
          if (!ok) {
            buf.fill(0, 0, want);
            let streak = 0;
            for (let k = 0; k < want; k += SEC) {
              const n = Math.min(SEC, want - k);
              if (streak >= 8) { bad += n; continue; } // dalej w tym kawałku też pewnie nic się nie odczyta
              let got = false;
              for (let a = 0; a < (s.retries || 2) && !got; a++) {
                try { const r = await src.read(buf, k, n, pos + k); got = r.bytesRead === n; } catch { got = false; }
              }
              if (got) streak = 0; else { buf.fill(0, k, k + n); bad += n; streak++; }
            }
          }
          await out.write(buf, 0, want, pos);
          done += want;
          setP(job, done / total, 'salvaging', { i: i + 1, n: list.length, bad: damaged.length + (bad ? 1 : 0) });
        }
      } finally { await src.close().catch(() => {}); await out.close().catch(() => {}); }
      if (bad) { damaged.push({ rel: f.rel, bad, size: f.size }); badBytes += bad; }
      try { const st = await fsp.stat(f.src); await fsp.utimes(dst, st.atime, st.mtime); } catch { /* ignoruj */ }
    }
    const T = tr();
    const T_REPORT = { title: T('Raport odzysku plików'), src: T('Źródło'), dst: T('Zapisano w'), files: T('Pliki'), ok: T('Odzyskane w całości'), damaged: T('Odzyskane częściowo (nieczytelne fragmenty wypełniono zerami)'), failed: T('Nie udało się otworzyć'), file: safe(T('Raport odzysku')) + '.txt' };
    const lines = [T_REPORT.title, '', T_REPORT.src + ': ' + s.src, T_REPORT.dst + ': ' + s.out, T_REPORT.files + ': ' + list.length, T_REPORT.ok + ': ' + (list.length - damaged.length - failed.length), ''];
    if (damaged.length) { lines.push(T_REPORT.damaged + ':'); for (const d of damaged) lines.push('  ' + d.rel + '  (' + Math.round(d.bad / 1024) + ' KB / ' + Math.round(d.size / 1024) + ' KB)'); lines.push(''); }
    if (failed.length) { lines.push(T_REPORT.failed + ':'); for (const d of failed) lines.push('  ' + d); }
    const report = path.join(s.out, T_REPORT.file);
    await fsp.writeFile(report, '\ufeff' + lines.join('\r\n'), 'utf8').catch(() => {});
    return { dir: s.out, files: [report], salvage: { files: list.length, damaged: damaged.length, failed: failed.length, badBytes } };
  },

  async erase(job, s) {
    job.phase = 'burn';
    await helper(['erase', '--drive', s.drive, '--full', s.full ? '1' : '0'], (o) => { if (o.t === 'progress') setP(job, o.p, 'erasing'); }, job);
    job.phase = '';
    return {};
  },
};

/* Prosi użytkownika o włożenie czystej płyty (kopiowanie na jednym napędzie). */
function askDisc(job, i, n) {
  return new Promise((resolve, reject) => {
    job.answer = (a) => { job.answer = null; if (a === 'ok') resolve(); else reject(errc('cancelled')); };
    jobSend(job, i ? { ask: 'next-disc', i, n } : { ask: 'blank-disc' });
  });
}

/* Weryfikacja płyty z danymi: suma SHA-256 każdego pliku na płycie i w źródle. */
async function verifyData(job, drive, items, pre) {
  const root = drive + ':\\';
  for (let i = 0; i < 90 && !fs.existsSync(root); i++) { setP(job, 0.8, 'verifying'); await sleep(1000); }
  const list = pre ? pre.slice() : [];
  if (!pre) for (const it of items) await listFiles(it, path.basename(it), list);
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

/* ====================== otwieranie z Eksploratora (menu kontekstowe, „Otwórz za pomocą”) ====================== */
let pendingOpen = [];
function parseArgs(argv) {
  const a = argv.slice(app.isPackaged ? 1 : 2);
  let action = 'auto'; const paths = [];
  for (const x of a) { if (x === '--convert') action = 'convert'; else if (x === '--burn') action = 'burn'; else if (x === '--rip') action = 'rip'; else if (x === '--audiocd') action = 'audiocd'; else if (!x.startsWith('-') && fs.existsSync(x)) paths.push(path.resolve(x)); }
  if (!paths.length && action === 'auto') return null;
  if (action === 'auto') action = paths.every((p) => /\.(iso|img|bin|cue|nrg|mdf)$/i.test(p)) ? 'burn' : 'convert';
  return { action, paths };
}
function deliverOpen(o) { if (!o) return; if (win && !win.webContents.isLoading()) send('open', o); else pendingOpen.push(o); }

/* ====================== IPC ====================== */
Menu.setApplicationMenu(null);
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (e, argv) => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } deliverOpen(parseArgs(argv)); });
  ipcMain.on('ready', () => { const q = pendingOpen; pendingOpen = []; q.forEach((o) => send('open', o)); });
  ipcMain.on('sync', (e, k) => { e.returnValue = k === 'version' ? app.getVersion() : k === 'platform' ? process.platform : k === 'music' || k === 'documents' ? saveDir.current() : k === 'oldMusic' ? app.getPath('music') : null; });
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
  ipcMain.handle('usbList', async () => {
    if (process.platform !== 'win32') return [];
    try {
      const out = await ps("$r=@(Get-Disk | ? { ($_.BusType -eq 'USB' -or $_.BusType -eq 'SD' -or $_.BusType -eq 'MMC') -and -not $_.IsBoot -and -not $_.IsSystem -and $_.Size -gt 0 } | % { $d=$_; $l=(@(Get-Partition -DiskNumber $d.Number -ErrorAction SilentlyContinue | ? { $_.DriveLetter } | % { [string]$_.DriveLetter }) -join ','); [pscustomobject]@{ n=$d.Number; name=[string]$d.FriendlyName; size=[string]$d.Size; serial=[string]$d.SerialNumber; letters=$l; bus=[string]$d.BusType } }); ConvertTo-Json -Compress -InputObject $r");
      const r = JSON.parse(out || '[]');
      return (Array.isArray(r) ? r : [r]).map((d) => ({ n: d.n, name: (d.name || '').trim(), size: d.size, serial: (d.serial || '').trim(), letters: d.letters ? String(d.letters).split(',') : [], bus: d.bus }));
    } catch { return []; }
  });
  ipcMain.handle('isoKind', async (e, iso) => {
    try {
      const fd = fs.openSync(iso, 'r'); const b = Buffer.alloc(512); fs.readSync(fd, b, 0, 512, 0); fs.closeSync(fd);
      const hybrid = b[510] === 0x55 && b[511] === 0xaa && [0x1be, 0x1ce, 0x1de, 0x1ee].some((o) => b[o + 4] !== 0);
      return { ok: true, hybrid, size: fs.statSync(iso).size };
    } catch { return { ok: false }; }
  });
  ipcMain.handle('probeVideo', async (e, paths) => {
    const exts = /\.(mp4|m4v|mkv|avi|mov|wmv|asf|mpg|mpeg|mpe|vob|m2ts|mts|ts|m2t|flv|webm|3gp|3g2|ogv|divx|xvid|dv|mxf)$/i;
    const list = [];
    const walk = async (p) => {
      let st; try { st = await fsp.stat(p); } catch { return; }
      if (st.isDirectory()) { const ents = (await fsp.readdir(p)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); for (const x of ents) await walk(path.join(p, x)); }
      else if (exts.test(p)) list.push({ p, size: st.size });
    };
    for (const p of [].concat(paths || [])) await walk(p);
    const out = [];
    for (const x of list) {
      const r = await probeVideo(x.p);
      if (r.ok) r.thumb = await videoThumb(x.p, Math.min(30, Math.max(0, r.dur * 0.1)));
      out.push(Object.assign({ path: x.p, size: x.size }, r));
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
  ipcMain.handle('coverOf', async (e, f) => new Promise((resolve) => {
    const p = spawn(ffmpegPath(), ['-hide_banner', '-nostdin', '-i', String(f), '-an', '-map', '0:v:0', '-frames:v', '1', '-vf', 'scale=300:-1', '-f', 'image2', '-c:v', 'mjpeg', 'pipe:1'], { windowsHide: true });
    const bufs = []; p.stdout.on('data', (d) => bufs.push(d)); p.on('error', () => resolve(null));
    p.on('close', () => { const b = Buffer.concat(bufs); resolve(b.length > 100 ? 'data:image/jpeg;base64,' + b.toString('base64') : null); });
  }));
  ipcMain.handle('playable', async (e, f) => {
    // pliki, których Chromium nie odtworzy (WMA, APE, AIFF…), zamieniamy na krótki podgląd OGG
    f = String(f);
    if (/\.(mp3|flac|wav|ogg|oga|opus|m4a|aac|mp4|webm)$/i.test(f)) return { url: require('url').pathToFileURL(f).href };
    const dir = path.join(os.tmpdir(), 'paker-audio-discs', 'preview'); await fsp.mkdir(dir, { recursive: true });
    const out = path.join(dir, crypto.createHash('md5').update(f).digest('hex') + '.ogg');
    if (!fs.existsSync(out)) { try { await ffmpeg(['-i', f, '-map', '0:a:0', '-t', '900', '-c:a', 'libvorbis', '-q:a', '4', out], 0); } catch { return null; } }
    return { url: require('url').pathToFileURL(out).href };
  });
  ipcMain.handle('findCover', async (e, artist, album) => {
    try {
      const q = encodeURIComponent('release:"' + String(album).replace(/"/g, '') + '"' + (artist ? ' AND artist:"' + String(artist).replace(/"/g, '') + '"' : ''));
      const j = await getJson('https://musicbrainz.org/ws/2/release?query=' + q + '&limit=8&fmt=json');
      const dir = path.join(os.tmpdir(), 'paker-audio-discs'); await fsp.mkdir(dir, { recursive: true });
      for (const r of (j.releases || [])) {
        const f = path.join(dir, 'cover-' + r.id + '.jpg');
        const got = fs.existsSync(f) ? f : await fetchCover(r.id, f);
        if (got) return { file: got, data: 'data:image/jpeg;base64,' + (await fsp.readFile(got)).toString('base64'), title: r.title };
      }
      return null;
    } catch { return null; }
  });
  ipcMain.handle('loadAudio', async (e, paths) => loadAudio(paths));
  ipcMain.handle('sizes', async (e, paths) => { const out = []; for (const p of [].concat(paths || [])) { const s = await walkSize(p); let dir = false; try { dir = (await fsp.stat(p)).isDirectory(); } catch { /* brak */ } out.push(Object.assign({ path: p, dir }, s)); } return out; });
  ipcMain.handle('pick', async (e, o) => {
    o = o || {};
    const T = tr();
    const filters = o.kind === 'video' ? [{ name: T('Filmy'), extensions: ['mp4', 'm4v', 'mkv', 'avi', 'mov', 'wmv', 'mpg', 'mpeg', 'vob', 'm2ts', 'mts', 'ts', 'flv', 'webm', '3gp', 'ogv', 'dv', 'mxf'] }, { name: T('Wszystkie pliki'), extensions: ['*'] }]
      : o.kind === 'audio' ? [{ name: T('Pliki audio'), extensions: ['mp3', 'flac', 'wav', 'm4a', 'aac', 'ogg', 'opus', 'wma', 'aiff', 'aif', 'ape', 'wv', 'mka', 'mp4', 'webm', 'mkv', 'cue', 'm3u', 'm3u8', 'pls'] }, { name: T('Wszystkie pliki'), extensions: ['*'] }]
      : o.kind === 'iso' ? [{ name: T('Obrazy płyt'), extensions: ['iso'] }] : o.kind === 'image-any' ? [{ name: T('Obrazy płyt'), extensions: ['iso', 'img', 'bin', 'cue', 'nrg', 'mdf'] }] : o.kind === 'image' ? [{ name: T('Obrazy'), extensions: ['jpg', 'jpeg', 'png'] }] : [{ name: T('Wszystkie pliki'), extensions: ['*'] }];
    const props = o.folder ? ['openDirectory', 'multiSelections'] : o.multi ? ['openFile', 'multiSelections'] : ['openFile'];
    if (o.save) {
      const r = await dialog.showSaveDialog(win, { defaultPath: path.join(saveDir(), path.basename(o.name || '')), filters: o.kind === 'iso' ? [{ name: 'ISO', extensions: ['iso'] }] : o.kind === 'pdf' ? [{ name: 'PDF', extensions: ['pdf'] }] : filters });
      return r.canceled ? null : r.filePath;
    }
    if (o.dir) { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: o.defaultPath || saveDir() }); return r.canceled ? null : r.filePaths[0]; }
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
    const work = require('./praca.js')({ app, window: () => win, idle, may: () => !running && !queue.length }); work.restore(); // aktualizacja otwartego programu
    require('./wznowienie.js')(app, work.save);
    const first = parseArgs(process.argv); if (first) pendingOpen.push(first);
  });
  app.on('window-all-closed', () => app.quit());
}
