/* Audio i Płyty by Paker — interfejs (komputer: Electron na Windows, przeglądarka: sam konwerter audio)
   GPL-3.0, (C) 2026 PakerSoft (pakersoft.com) */
(function () {
  'use strict';
  const I = window.PakerI18n, D = window.paker || null, A = window.PakerAndroid || null;
  const desktop = !!D, web = !desktop, android = !!A;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('paker-ad-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('paker-ad-' + k, JSON.stringify(v)); } catch (e) { /* brak miejsca */ } },
  };
  const VERSION = (D && D.version && D.version()) || (A && A.version && A.version()) || '1.7.0';
  const REPO = 'jkusa87-art/Audio-Discs-by-Paker';
  const SITE = 'https://jkusa87-art.github.io/';
  const DOWNLOAD = 'https://github.com/' + REPO + '/releases/latest/download/Audio-Discs-Windows.exe';
  if (web) document.documentElement.classList.add('web');
  if (android) document.documentElement.classList.add('android');

  /* ====================== język ====================== */
  const sysLangs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
  const LANG = I.pick((function () { try { return localStorage.getItem('paker-lang') || ''; } catch (e) { return ''; } })(), sysLangs);
  const T = I.translator(LANG);
  const NAME = I.APP_NAMES[LANG] || I.APP_NAMES.en;
  document.documentElement.lang = LANG;
  document.title = NAME;
  if (D && D.setLang) D.setLang(LANG);
  if (A && A.setLang) A.setLang(LANG);
  const num = new Intl.NumberFormat(LANG);

  /* ====================== ikony ====================== */
  const P = {
    rip: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v4M16.5 4.2l-2 3.4"/>',
    conv: '<path d="M4 7h12l-3-3M20 17H8l3 3"/><path d="M4 7v3M20 17v-3"/>',
    burn: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 7.5c1.6 1 2.3 2.5 1.8 4.5"/><path d="M19 2.5c.3 1.6-.5 2.6-1.5 3.3"/>',
    iso: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2"/>',
    design: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    tags: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    prev: '<path d="M6 5v14M19 5L9 12l10 7z"/>',
    next: '<path d="M18 5v14M5 5l10 7-10 7z"/>',
    tools: '<path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-3-3 6.3-6.3"/><path d="M14.7 6.3L13 4.6a2 2 0 0 0-2.8 0L4 10.8a2 2 0 0 0 0 2.8l1.7 1.7"/>',
    add: '<path d="M12 5v14M5 12h14"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    eject: '<path d="M12 5l7 8H5z"/><path d="M5 18h14"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    disc: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>',
    print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
    mount: '<path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/><path d="M12 4v11M8 11l4 4 4-4"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 0 1 2-2h10"/>',
    erase: '<path d="M20 20H9l-5-5 10-10 7 7-6 6"/><path d="M6.5 12.5l5 5"/>',
    scan: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/><circle cx="11" cy="11" r="2"/>',
    rescue: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M5.6 5.6l3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>',
    usb: '<rect x="8" y="2" width="8" height="6" rx="1"/><rect x="6" y="8" width="12" height="14" rx="3"/>',
    car: '<path d="M5 16l1.5-5.5A2 2 0 0 1 8.4 9h7.2a2 2 0 0 1 1.9 1.5L19 16"/><rect x="3" y="14" width="18" height="5" rx="2"/><circle cx="7.5" cy="16.5" r="1"/><circle cx="16.5" cy="16.5" r="1"/>',
    data: '<path d="M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3z"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    dl: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 1 1 3.6 2.5c-.8.4-1.1.9-1.1 1.8M12 17v.2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>',
  };
  const ic = (k, extra) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' + (extra || '') + '>' + P[k] + '</svg>';

  /* ====================== formatowanie ====================== */
  const fmtDur = (s) => { s = Math.max(0, Math.round(s || 0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const fmtSize = (b) => { b = +b || 0; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; } return (i ? new Intl.NumberFormat(LANG, { maximumFractionDigits: b < 10 ? 2 : b < 100 ? 1 : 0 }).format(b) : b) + ' ' + u[i]; };
  const base = (p) => String(p || '').split(/[\\/]/).pop();
  const extOf = (p) => { const m = /\.([^.\\/]+)$/.exec(p || ''); return m ? m[1].toLowerCase() : ''; };
  const pct = (p) => Math.round((p || 0) * 100) + '%';

  /* ====================== formaty audio ====================== */
  const FMT = [
    { id: 'mp3', name: 'MP3', q: [['128', '128 kbps'], ['192', '192 kbps'], ['256', '256 kbps'], ['320', '320 kbps'], ['v0', 'VBR V0']], def: '320' },
    { id: 'flac', name: 'FLAC', q: [['0', 'L0'], ['5', 'L5'], ['8', 'L8']], def: '5', lossless: true },
    { id: 'm4a', name: 'AAC (M4A)', q: [['128', '128 kbps'], ['192', '192 kbps'], ['256', '256 kbps'], ['320', '320 kbps']], def: '256' },
    { id: 'ogg', name: 'Ogg Vorbis', q: [['4', 'Q4'], ['6', 'Q6'], ['8', 'Q8'], ['10', 'Q10']], def: '6' },
    { id: 'opus', name: 'Opus', q: [['96', '96 kbps'], ['128', '128 kbps'], ['160', '160 kbps'], ['192', '192 kbps'], ['256', '256 kbps']], def: '160' },
    { id: 'wma', name: 'WMA', q: [['128', '128 kbps'], ['192', '192 kbps'], ['256', '256 kbps']], def: '192' },
    { id: 'wav', name: 'WAV', q: [], lossless: true },
    { id: 'aiff', name: 'AIFF', q: [], lossless: true },
  ];
  const fmtById = (id) => FMT.find((f) => f.id === id) || FMT[0];
  function fmtControls(prefix, cur) {
    const f = fmtById(cur.format);
    const qOpt = (k) => k === 'flac' ? (k2) => (k2 === '0' ? T('najszybciej') : k2 === '8' ? T('najmniejszy plik') : T('zalecane')) : null;
    return '<div class="row"><label class="f"><span>' + T('Format') + '</span><select id="' + prefix + 'Fmt">' + FMT.map((x) => '<option value="' + x.id + '"' + (x.id === f.id ? ' selected' : '') + '>' + x.name + '</option>').join('') + '</select></label>' +
      (f.q.length ? '<label class="f"><span>' + T('Jakość') + '</span><select id="' + prefix + 'Q">' + f.q.map((q) => '<option value="' + q[0] + '"' + (String(cur.quality) === q[0] ? ' selected' : '') + '>' + q[1] + (qOpt(f.id) ? ' – ' + qOpt(f.id)(q[0]) : '') + '</option>').join('') + '</select></label>' : '<label class="f"><span>' + T('Jakość') + '</span><select disabled><option>' + T('bezstratnie') + '</option></select></label>') + '</div>';
  }
  function bindFmt(prefix, cur, save, rerender) {
    const fs = $('#' + prefix + 'Fmt'), qs = $('#' + prefix + 'Q');
    if (fs) fs.onchange = () => { cur.format = fs.value; const f = fmtById(cur.format); if (!f.q.some((q) => q[0] === String(cur.quality))) cur.quality = f.def || ''; save(); rerender(); };
    if (qs) qs.onchange = () => { cur.quality = qs.value; save(); };
  }

  /* ====================== stan ====================== */
  let tab = store.get('tab', web ? 'conv' : 'rip');
  if (web) tab = ['conv', 'rip', 'tags', 'burn', 'iso', 'design', 'tools'].includes(tab) ? tab : 'conv';
  if (android && tab !== 'design') tab = 'conv';
  let drives = [];            // [{letter, vendor, product, writer}]
  let drivesLoaded = false;
  const media = {};           // litera -> wynik „info”
  const jobs = new Map();     // id -> zadanie
  let jobsOpen = false, jobsMore = false;

  let musicDir = (D && D.musicDir && D.musicDir()) || '';
  const docsDir = (D && D.docsDir && D.docsDir()) || '';
  const sep = /\\/.test(musicDir) ? '\\' : '/';

  const rip = Object.assign({ drive: '', format: 'mp3', quality: '320', outDir: musicDir, pattern: '{artist} - {album}/{n} {title}', secure: true, offset: 0, accurate: true, normalize: false, playlist: true, ejectAfter: false, single: false, cue: true, log: true, slow: false }, store.get('rip', {}));
  const ripDisc = { toc: null, tracks: [], album: { artist: '', album: '', year: '', genre: '' }, mbid: '', coverData: '', coverFile: '', releases: [], rel: -1, state: 'idle', ar: {} };
  const conv = Object.assign({ format: 'mp3', quality: '320', outMode: 'same', outDir: musicDir, normalize: false, keepTags: true }, store.get('conv', {}));
  /* folder zapisu z ustawień: dopóki ktoś nie wybrał innego przy zgrywaniu albo zamianie */
  if (D && D.oldMusicDir) {
    const was = D.oldMusicDir(); for (const x of [rip, conv]) if (!x.outDir || x.outDir === was) x.outDir = musicDir;
    window.addEventListener('focus', () => { const now = D.musicDir(); if (!now || now === musicDir) return; const old = musicDir; musicDir = now; for (const x of [rip, conv]) if (x.outDir === old) x.outDir = now; if (tab === 'rip') renderRip(); else if (tab === 'conv') renderConv(); });
  }
  let convFiles = [];         // [{path, name, dur, codec, size, file (web), url (web), state}]
  const burn = Object.assign({ mode: 'data', drive: '', speed: 0, label: '', close: true, verify: true, append: false, eject: true, normalize: false, mp3q: '192', copies: 1, gapless: false, dvdSys: /^en-US|^en-CA|^ja|^ko|^es-MX/.test(navigator.language || '') ? 'ntsc' : 'pal', dvdAspect: 'auto', dvdDisc: 'dvd5', dvdChap: 5, dvdOut: 'burn', dvdLabel: '' }, store.get('burn', {}));
  let dataItems = [], audioFiles = [], mp3Files = [], videoFiles = [], isoPath = '';
  const iso = { items: [], label: '', out: '', drive: '', discOut: '', src: '', dst: '', verify: true, keepIso: false, isoOut: '', mountPath: '', mounted: '', usbIso: '', usbKind: null, usbDisk: '', usbList: null, usbBig: false, usbMode: '' };
  const tools = { drive: '', full: false, sDrive: '', slow: false, rDrive: '', rSrc: '', rOut: '', deep: false };
  const scanSt = { drive: '', job: 0, cells: 400, map: null, res: null, p: 0 };
  const cover = Object.assign({ title: '', artist: '', tracks: '', image: '', imageData: '' }, store.get('cover', {}));
  cover.imageData = ''; // obrazek wczytujemy na nowo
  const saveRip = () => store.set('rip', { format: rip.format, quality: rip.quality, outDir: rip.outDir, pattern: rip.pattern, secure: rip.secure, offset: rip.offset, accurate: rip.accurate, normalize: rip.normalize, playlist: rip.playlist, ejectAfter: rip.ejectAfter, single: rip.single, cue: rip.cue, log: rip.log, slow: rip.slow, drive: rip.drive });
  const saveConv = () => store.set('conv', { format: conv.format, quality: conv.quality, outMode: conv.outMode, outDir: conv.outDir, normalize: conv.normalize, keepTags: conv.keepTags });
  const saveBurn = () => store.set('burn', { mode: burn.mode, drive: burn.drive, close: burn.close, verify: burn.verify, append: burn.append, eject: burn.eject, normalize: burn.normalize, mp3q: burn.mp3q, gapless: burn.gapless, dvdSys: burn.dvdSys, dvdAspect: burn.dvdAspect, dvdDisc: burn.dvdDisc, dvdChap: burn.dvdChap, dvdOut: burn.dvdOut });
  const saveCover = () => store.set('cover', { title: cover.title, artist: cover.artist, tracks: cover.tracks, image: cover.image });

  /* ====================== szkielet ====================== */
  const TABS = [['rip', T('Zgrywanie CD')], ['conv', T('Konwersja')], ['tags', T('Tagi')], ['burn', T('Nagrywanie')], ['iso', T('Obrazy ISO')], ['design', T('Nadruki')], ['tools', T('Narzędzia')]].filter((t) => !android || t[0] === 'conv' || t[0] === 'design');
  $('#app').innerHTML =
    '<header><div class="brand"><img src="icon.png" alt=""><span>' + esc(NAME) + '</span></div><nav id="tabs">' +
    TABS.map((t) => '<button class="tab" data-tab="' + t[0] + '">' + ic(t[0]) + '<span>' + esc(t[1]) + '</span></button>').join('') + '</nav></header>' +
    '<main id="view"></main><div id="queue"></div>';
  $$('.tab').forEach((b) => { b.onclick = () => go(b.dataset.tab); });
  $('.brand').onclick = () => about();
  $('.brand').title = T('O programie');
  function go(t) { tab = t; store.set('tab', t); render(); }
  function render() {
    $$('.tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    const v = $('#view');
    if (web && tab !== 'conv' && tab !== 'design') { v.innerHTML = winOnly(); bindWinOnly(); return; }
    ({ rip: renderRip, conv: renderConv, tags: renderTags, burn: renderBurn, iso: renderIso, design: renderDesign, tools: renderTools })[tab]();
  }

  /* ====================== obrazki „skąd → dokąd” (jak w ImgBurn) ====================== */
  const G = {
    disc: (x, y, r, k) => '<g transform="translate(' + x + ' ' + y + ')"><defs><linearGradient id="dg' + k + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9edf5"/><stop offset=".35" stop-color="#f7c8a0"/><stop offset=".55" stop-color="#b9d6ff"/><stop offset=".75" stop-color="#d9b8ff"/><stop offset="1" stop-color="#cfd6e2"/></linearGradient></defs><circle r="' + r + '" fill="url(#dg' + k + ')" stroke="#8a97ad" stroke-width="1"/><circle r="' + (r * 0.36) + '" fill="#c9d2e0" stroke="#8a97ad" stroke-width=".8"/><circle r="' + (r * 0.13) + '" fill="var(--card)"/><path d="M ' + (-r * 0.75) + ' ' + (-r * 0.2) + ' A ' + (r * 0.78) + ' ' + (r * 0.78) + ' 0 0 1 ' + (-r * 0.2) + ' ' + (-r * 0.75) + '" fill="none" stroke="#fff" stroke-width="1.6" opacity=".8"/></g>',
    folder: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-16 -9 h10 l3 3 h19 a2 2 0 0 1 2 2 v16 a2 2 0 0 1 -2 2 h-30 a2 2 0 0 1 -2 -2 v-19 a2 2 0 0 1 2 -2z" fill="#f5b942" stroke="#c98a12" stroke-width="1"/><path d="M-18 -2 h36 v14 a2 2 0 0 1 -2 2 h-32 a2 2 0 0 1 -2 -2z" fill="#ffcf5c" stroke="#c98a12" stroke-width="1"/></g>',
    file: (x, y, s, label, color) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-12 -17 h16 l8 8 v26 h-24z" fill="#f4f6fa" stroke="#8a97ad" stroke-width="1"/><path d="M4 -17 v8 h8" fill="#dfe5ee" stroke="#8a97ad" stroke-width="1"/><rect x="-14" y="2" width="22" height="10" rx="2" fill="' + (color || '#f08a24') + '"/><text x="-3" y="9.6" font-size="7" font-weight="700" text-anchor="middle" fill="#fff" font-family="Segoe UI,Arial,sans-serif">' + label + '</text></g>',
    note: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="#f08a24"><ellipse cx="-7" cy="10" rx="5.5" ry="4" transform="rotate(-20 -7 10)"/><ellipse cx="9" cy="6" rx="5.5" ry="4" transform="rotate(-20 9 6)"/><rect x="-2.4" y="-14" width="2.4" height="24"/><rect x="13.6" y="-18" width="2.4" height="24"/><path d="M-2.4 -14 L16 -18 V-12 L-2.4 -8z"/></g>',
    drive: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><rect x="-20" y="-8" width="40" height="16" rx="3" fill="#5d6b82" stroke="#3b4658"/><rect x="-15" y="-3" width="24" height="3" rx="1.5" fill="#2a3240"/><circle cx="14" cy="2" r="1.6" fill="#3ccf8e"/></g>',
    car: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-20 6 l4 -10 a4 4 0 0 1 4 -3 h24 a4 4 0 0 1 4 3 l4 10 v7 h-40z" fill="#4c9aff" stroke="#2f6dc4"/><rect x="-13" y="-4" width="11" height="6" rx="1" fill="#cfe4ff"/><rect x="2" y="-4" width="11" height="6" rx="1" fill="#cfe4ff"/><circle cx="-11" cy="13" r="4" fill="#2a3240"/><circle cx="11" cy="13" r="4" fill="#2a3240"/></g>',
    eraser: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ') rotate(-35)"><rect x="-12" y="-6" width="24" height="12" rx="2" fill="#ff8fa3" stroke="#c94d63"/><rect x="2" y="-6" width="10" height="12" rx="2" fill="#5aa9ff" stroke="#2f6dc4"/></g>',
    brush: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ') rotate(40)"><rect x="-2.5" y="-18" width="5" height="18" rx="2" fill="#c98a12"/><path d="M-4 0 h8 l1 8 q-5 6 -10 0z" fill="#f08a24"/></g>',
    lens: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><circle r="7" fill="rgba(255,255,255,.55)" stroke="#3d4a63" stroke-width="2.6"/><path d="M5 5 l7 7" stroke="#3d4a63" stroke-width="3.4" stroke-linecap="round"/></g>',
    buoy: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><circle r="8" fill="none" stroke="#fff" stroke-width="5"/><circle r="8" fill="none" stroke="#e5484d" stroke-width="5" stroke-dasharray="6.3 6.3"/></g>',
    film: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><rect x="-17" y="-13" width="34" height="26" rx="3" fill="#2a3240"/><rect x="-11" y="-9" width="22" height="18" rx="1" fill="#4c9aff"/><path d="M-3 -5 l8 5 -8 5z" fill="#fff"/>' + [-10, -3, 4, 11].map((yy) => '<rect x="-15.5" y="' + (yy - 1.5) + '" width="3" height="3" rx=".6" fill="#cfd6e2"/><rect x="12.5" y="' + (yy - 1.5) + '" width="3" height="3" rx=".6" fill="#cfd6e2"/>').join('') + '</g>',
    tv: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><rect x="-11" y="-8" width="22" height="15" rx="2" fill="#2a3240"/><rect x="-9" y="-6" width="18" height="11" fill="#4c9aff"/><path d="M-5 10 h10" stroke="#2a3240" stroke-width="2"/></g>',
    usb: (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><rect x="-6" y="-19" width="12" height="9" rx="1" fill="#cfd6e2" stroke="#8a97ad"/><rect x="-3.5" y="-16.5" width="2.4" height="2.4" fill="#8a97ad"/><rect x="1.1" y="-16.5" width="2.4" height="2.4" fill="#8a97ad"/><rect x="-10" y="-10" width="20" height="28" rx="4" fill="#4c9aff" stroke="#2f6dc4"/><path d="M-4 6 l4 -7 l4 7z" fill="#fff" opacity=".9"/></g>',
    arrow: (x, y) => '<g transform="translate(' + x + ' ' + y + ')"><path d="M-9 0 h14" stroke="var(--acc)" stroke-width="3" stroke-linecap="round"/><path d="M3 -6 l8 6 -8 6z" fill="var(--acc)"/></g>',
  };
  let flowSeq = 0;
  function flow(a, b, size) {
    const k = ++flowSeq;
    const draw = (what, x) => {
      switch (what) {
        case 'disc': return G.disc(x, 26, 20, k + 'a' + x);
        case 'cd': return G.disc(x, 26, 20, k + 'c' + x) + G.note(x + 10, 34, 0.42);
        case 'blank': return G.disc(x, 26, 20, k + 'b' + x);
        case 'folder': return G.folder(x, 27, 1);
        case 'files': return G.file(x - 6, 24, 0.85, 'DOC', '#4c9aff') + G.folder(x + 4, 32, 0.75);
        case 'music': return G.file(x - 5, 25, 0.85, 'MP3') + G.note(x + 9, 33, 0.45);
        case 'audio': return G.file(x - 6, 23, 0.8, 'WAV', '#4c9aff') + G.file(x + 7, 30, 0.8, 'FLAC');
        case 'iso': return G.file(x, 26, 1, 'ISO');
        case 'img': return G.file(x, 26, 1, 'BIN', '#8a6dff');
        case 'drive': return G.drive(x, 26, 1) + G.disc(x, 14, 9, k + 'd' + x);
        case 'car': return G.car(x, 24, 0.95);
        case 'erase': return G.disc(x, 26, 20, k + 'e' + x) + G.eraser(x + 10, 36, 0.8);
        case 'print': return G.disc(x, 26, 20, k + 'p' + x) + G.brush(x + 12, 30, 0.9);
        case 'info': return G.drive(x, 26, 1.15);
        case 'scan': return G.disc(x, 26, 20, k + 's' + x) + G.lens(x + 9, 33, 0.9);
        case 'video': return G.film(x, 26, 1);
        case 'dvd': return G.disc(x, 26, 20, k + 'v' + x) + G.tv(x + 11, 36, 0.75);
        case 'usb': return G.usb(x, 28, 0.95);
        case 'rescue': return G.disc(x, 26, 20, k + 'r' + x) + G.buoy(x + 11, 35, 0.8);
        default: return '';
      }
    };
    if (!b) return '<svg class="flow one' + (size ? ' ' + size : '') + '" viewBox="0 0 46 52" aria-hidden="true">' + draw(a, 23) + '</svg>';
    return '<svg class="flow' + (size ? ' ' + size : '') + '" viewBox="0 0 120 52" aria-hidden="true">' + draw(a, 22) + G.arrow(60, 26) + draw(b, 98) + '</svg>';
  }
  const FLOWS = { rip: ['cd', 'music'], conv: ['audio', 'music'], data: ['folder', 'blank'], audio: ['music', 'cd'], mp3: ['music', 'car'], iso: ['iso', 'blank'], isoFiles: ['files', 'iso'], isoDisc: ['disc', 'iso'], copy: ['disc', 'blank'], mount: ['iso', 'drive'], convImg: ['img', 'iso'], erase: ['erase', ''], drives: ['info', ''], scan: ['scan', ''], salvage: ['rescue', 'folder'], video: ['video', 'dvd'], usb: ['iso', 'usb'], design: ['print', ''] };
  const flowOf = (k, size) => flow(FLOWS[k][0], FLOWS[k][1], size);

  /* ====================== powiadomienia i okna ====================== */
  let toastT = null;
  function toast(msg) {
    let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3500);
  }
  function dialog(o) {
    return new Promise((resolve) => {
      const d = document.createElement('div'); d.id = 'dlg';
      d.innerHTML = '<div class="box" role="dialog">' + (o.anim ? '<img class="anim" src="icon-anim.webp" alt="">' : '') + '<h3>' + esc(o.title) + '</h3>' + (o.text ? '<p>' + esc(o.text) + '</p>' : '') + (o.html || '') +
        (o.confirm ? '<label class="chk dconf"><input type="checkbox" id="dConf"><span><b>' + esc(o.confirm) + '</b></span></label>' : '') +
        '<div class="act">' + (o.cancel ? '<button class="btn" data-r="0">' + esc(o.cancel) + '</button>' : '') + '<button class="btn pri' + (o.danger ? ' danger' : '') + '" data-r="1"' + (o.confirm ? ' disabled' : '') + '>' + esc(o.ok || T('OK')) + '</button></div></div>';
      document.body.appendChild(d);
      const close = (r) => { d.remove(); document.removeEventListener('keydown', key, true); resolve(r); };
      const key = (e) => { if (e.key === 'Escape' && o.cancel) close(false); };
      document.addEventListener('keydown', key, true);
      $$('[data-r]', d).forEach((b) => { b.onclick = () => close(b.dataset.r === '1'); });
      const pb = $('.btn.pri', d);
      const cf = $('#dConf', d); if (cf) cf.onchange = () => { pb.disabled = !cf.checked; };
      if (o.danger) { const cb = $('[data-r="0"]', d); if (cb) cb.focus(); } else if (pb) pb.focus();
    });
  }
  const ERR = {
    no_media: () => T('W napędzie nie ma płyty.'),
    media_incompatible: () => T('Tej płyty nie da się nagrać w tym napędzie. Włóż czystą płytę CD-R/RW, DVD±R/RW lub BD-R/RE.'),
    media_upside_down: () => T('Płyta jest włożona odwrotnie.'),
    media_write_protected: () => T('Płyta jest zabezpieczona przed zapisem.'),
    media_not_blank: () => T('Płyta nie jest pusta.'),
    not_enough_space: () => T('Na płycie nie ma dość miejsca.'),
    file_too_large: () => T('Plik jest za duży dla tego systemu plików.'),
    drive_busy: () => T('Napęd jest zajęty przez inny program. Zamknij go i spróbuj ponownie.'),
    no_drive: () => T('Nie znaleziono napędu.'),
    not_a_writer: () => T('Ten napęd nie nagrywa płyt.'),
    access_denied: () => T('Brak dostępu do napędu.'),
    cancelled: () => T('Przerwano.'),
    verify_failed: () => T('Weryfikacja wykryła różnice. Płyta może być uszkodzona.'),
    empty: () => T('Lista jest pusta.'),
    windows_only: () => T('Ta funkcja działa tylko w Windows.'),
    helper_missing: () => T('Brakuje modułu płyt. Zainstaluj program ponownie.'),
    ffmpeg_missing: () => T('Brakuje modułu FFmpeg. Zainstaluj program ponownie.'),
    ffmpeg_failed: () => T('Nie udało się przetworzyć pliku audio.'),
    no_track: () => T('Na płycie nie ma tej ścieżki.'),
    file_too_large_disc: () => T('Jeden z plików jest większy niż cała płyta. Użyj większej płyty (DVD DL, Blu-ray).'),
    usb_no_admin: () => T('Zapis na pendrive wymaga zgody administratora. Kliknij „Tak” w okienku Windows.'),
    usb_changed: () => T('Pendrive został odłączony albo zamieniony. Wybierz go ponownie.'),
    usb_system_disk: () => T('Tego dysku nie można użyć – są na nim pliki systemu Windows.'),
    usb_not_removable: () => T('To nie jest pendrive ani karta pamięci.'),
    usb_file_too_big: () => T('Obraz zawiera plik większy niż 4 GB. Spróbuj trybu „Obraz 1:1”.'),
    usb_split_failed: () => T('Nie udało się podzielić dużego pliku instalacyjnego Windows.'),
    usb_format_failed: () => T('Nie udało się sformatować pendrive’a.'),
    usb_too_small: () => T('Pendrive jest za mały na ten obraz.'),
    usb_bad_args: () => T('Wybierz obraz ISO i pendrive.'),
    dvd_too_long: () => T('Filmy są za długie na jedną płytę DVD. Wybierz płytę dwuwarstwową albo usuń część filmów.'),
    dvd_too_big: () => T('Płyta DVD-Video nie zmieściła się na płycie. Usuń część filmów.'),
    dvd_bad_input: () => T('Nie udało się przygotować filmu do płyty DVD.'),
    tags_failed: () => T('Nie udało się zapisać tagów. Plik może być otwarty w innym programie.'),
    image_unknown: () => T('Nie rozpoznano formatu obrazu płyty.'),
    image_audio: () => T('To obraz płyty audio – nagraj go w trybie Audio CD (dodaj plik CUE).'),
  };
  const errText = (code, msg) => (ERR[code] ? ERR[code]() : T('Wystąpił błąd.') + (msg ? ' (' + msg + ')' : ''));

  function about() {
    const link = (u, t) => '<a href="' + u + '" target="_blank" rel="noopener">' + esc(t) + '</a>';
    dialog({ title: NAME, anim: true, html: '<p>' + T('Wersja {v}', { v: VERSION }) + '<br>' + T('Autor: {a}', { a: 'pakersoft.com' }) + '<br>' + T('Licencja: GNU GPL v3 – program jest darmowy.') + '</p>' +
      '<p>' + link(SITE, T('Strona programów Paker')) + ' · ' + link('https://github.com/' + REPO, T('Kod źródłowy')) + '</p>' +
      '<p class="note">' + T('Korzysta z FFmpeg (GPL), MusicBrainz, Cover Art Archive, AccurateRip i modułu IMAPI2 systemu Windows.') + '</p>' });
  }

  /* ====================== napędy ====================== */
  let drivesLoading = null;
  async function loadDrives(force) {
    if (!desktop) return [];
    if (drivesLoading && !force) return drivesLoading;
    drivesLoading = D.drives().then((r) => { drives = Array.isArray(r) ? r : []; drivesLoaded = true; return drives; }, () => { drivesLoaded = true; return drives; });
    return drivesLoading;
  }
  const writers = () => drives.filter((d) => d.writer);
  const driveName = (d) => d.letter + ':' + (d.vendor || d.product ? ' ' + [d.vendor, d.product].filter(Boolean).join(' ') : '');
  function driveSelect(id, list, cur, emptyText) {
    if (!list.length) return '<select id="' + id + '" disabled><option>' + esc(emptyText) + '</option></select>';
    return '<select id="' + id + '">' + list.map((d) => '<option value="' + d.letter + '"' + (d.letter === cur ? ' selected' : '') + '>' + esc(driveName(d)) + '</option>').join('') + '</select>';
  }
  async function loadInfo(letter) {
    if (!desktop || !letter) return null;
    const r = await D.info(letter);
    media[letter] = r && !r.error ? r : { media: { present: false } };
    return media[letter];
  }
  const xOf = (type) => (type >= 1 && type <= 3 ? 75 : type >= 17 ? 2195 : 676); // sektorów na 1x
  function mediaLine(letter) {
    const m = media[letter];
    if (!m) return '<div class="media">' + ic('disc') + '<div class="m"><b>' + T('Sprawdzam płytę…') + '</b></div></div>';
    const md = m.media || {};
    const audio = (m.tracks || []).filter((t) => !t.data).length;
    let title, sub;
    if (!md.present && !(m.tracks || []).length) { title = T('Brak płyty'); sub = T('Włóż płytę do napędu.'); }
    else {
      title = md.name || (audio ? T('CD audio') : T('Płyta'));
      if (md.blank) sub = T('Pusta, wolne: {s}', { s: fmtSize(md.freeSectors * 2048) });
      else if (md.writable && md.freeSectors > 0) sub = T('Można dopisać, wolne: {s}', { s: fmtSize(md.freeSectors * 2048) });
      else if (audio) sub = T('Ścieżki audio: {n}', { n: audio });
      else if (m.volume) sub = (m.volume.label || T('bez nazwy')) + ' · ' + fmtSize(m.volume.size);
      else sub = T('Tylko do odczytu');
    }
    return '<div class="media">' + ic('disc') + '<div class="m"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div></div>';
  }
  function speedSelect(letter, cur) {
    const m = media[letter], md = (m && m.media) || {};
    const sp = (md.speeds || []).slice().sort((a, b) => b - a);
    const x = xOf(md.type);
    const opts = ['<option value="0">' + T('Maksymalna') + '</option>'].concat(sp.map((s) => '<option value="' + s + '"' + (+cur === s ? ' selected' : '') + '>' + Math.max(1, Math.round(s / x)) + '×</option>'));
    return '<select id="speed">' + opts.join('') + '</select>';
  }

  /* odświeżanie stanu płyty, gdy zakładka nagrywania jest otwarta */
  let pollT = null;
  function poll(letter, after) {
    clearTimeout(pollT);
    if (!desktop || !letter) return;
    pollT = setTimeout(async function tick() {
      if (busy()) { pollT = setTimeout(tick, 5000); return; }
      const before = JSON.stringify(media[letter] || null);
      await loadInfo(letter).catch(() => {});
      if (JSON.stringify(media[letter] || null) !== before && after) after();
      pollT = setTimeout(tick, 5000);
    }, 4000);
  }
  const busy = () => Array.from(jobs.values()).some((j) => j.state === 'running');

  /* ====================== upuszczanie plików ====================== */
  let dropTarget = null; // funkcja przyjmująca listę ścieżek (komputer) albo plików (przeglądarka)
  document.addEventListener('dragover', (e) => { if (!dropTarget) return; e.preventDefault(); document.body.classList.add('drop-on'); });
  document.addEventListener('dragleave', (e) => { if (e.target === document.documentElement || !e.relatedTarget) document.body.classList.remove('drop-on'); });
  document.addEventListener('drop', (e) => {
    document.body.classList.remove('drop-on');
    if (!dropTarget) return; e.preventDefault();
    const files = Array.from(e.dataTransfer.files || []);
    if (!files.length) return;
    if (desktop) dropTarget(files.map((f) => D.filePath(f)).filter(Boolean)); else dropTarget(files);
  });

  /* ====================== wspólne kawałki ====================== */
  const emptyState = (title, text, buttons, fl) => '<div class="empty">' + (fl ? flowOf(fl, 'big') : '<img src="icon-anim.webp" alt="">') + '<b>' + esc(title) + '</b><span>' + esc(text) + '</span><div class="row">' + (buttons || '') + '</div></div>';
  const pathRow = (id, val, label) => '<label class="f"><span>' + esc(label) + '</span><div class="path"><code title="' + esc(val) + '">' + esc(val || T('nie wybrano')) + '</code><button class="btn ic" id="' + id + '" title="' + esc(T('Wybierz')) + '">' + ic('folder') + '</button></div></label>';
  const chk = (id, on, label, sub) => '<label class="chk"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span>' + esc(label) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></label>';
  const capBar = (used, total, lblUsed, lblTotal, marks) => {
    const over = total > 0 && used > total;
    const w = total > 0 ? Math.min(100, (used / total) * 100) : 0;
    return '<div class="cap"><div class="capbar"><i class="' + (over ? 'over' : '') + '" style="width:' + w.toFixed(1) + '%"></i>' + (marks || []).map((m) => '<b style="left:' + m + '%"></b>').join('') + '</div><div class="caplbl"><span><b>' + esc(lblUsed) + '</b></span><span>' + esc(lblTotal) + '</span></div>' + (over ? '<div class="note bad">' + T('Za dużo danych na tę płytę.') + '</div>' : '') + '</div>';
  };

  /* ====================== zakładka: Zgrywanie CD ====================== */
  async function ripReadDisc(force) {
    if (!rip.drive) return;
    ripDisc.state = 'reading'; renderRip();
    const r = await loadInfo(rip.drive);
    const tracks = (r && r.tracks) || [];
    const key = tracks.map((t) => t.lba).join(',') + ':' + ((r && r.leadout) || 0);
    if (!force && ripDisc.key === key && ripDisc.tracks.length) { ripDisc.state = 'ready'; renderRip(); return; }
    ripDisc.key = key; ripDisc.toc = r && tracks.length ? { tracks, leadout: r.leadout } : null;
    ripDisc.releases = []; ripDisc.rel = -1; ripDisc.mbid = ''; ripDisc.coverData = ''; ripDisc.coverFile = ''; ripDisc.ar = {};
    const ct = (r && r.cdtext) || {};
    const ti = ct.title || [], pe = ct.performer || [];
    ripDisc.album = { artist: pe[0] || '', album: ti[0] || '', year: '', genre: '' };
    ripDisc.tracks = tracks.filter((t) => !t.data).map((t) => ({ n: t.n, lba: t.lba, end: t.end, on: true, title: ti[t.n] || '', artist: pe[t.n] && pe[t.n] !== pe[0] ? pe[t.n] : '' }));
    ripDisc.state = ripDisc.tracks.length ? 'ready' : 'nodisc';
    renderRip();
    if (ripDisc.tracks.length) ripLookup();
  }
  async function ripLookup() {
    if (!ripDisc.toc) return;
    ripDisc.lookup = 'busy'; renderRip();
    const r = await D.lookup(ripDisc.toc).catch(() => ({ found: false, error: 'offline' }));
    ripDisc.lookup = r.found ? 'ok' : r.error ? 'offline' : 'none';
    ripDisc.releases = r.releases || [];
    if (r.found) applyRelease(0); else renderRip();
  }
  async function applyRelease(i) {
    const rel = ripDisc.releases[i]; if (!rel) return;
    ripDisc.rel = i; ripDisc.mbid = rel.id;
    ripDisc.album.artist = rel.artist; ripDisc.album.album = rel.title; ripDisc.album.year = rel.date || ripDisc.album.year;
    ripDisc.tracks.forEach((t, k) => { const rt = rel.tracks[k]; if (rt) { t.title = rt.title; t.artist = rt.artist && rt.artist !== rel.artist ? rt.artist : ''; } });
    ripDisc.coverData = ''; ripDisc.coverFile = '';
    renderRip();
    const c = await D.coverPreview(rel.id).catch(() => null);
    if (c && ripDisc.mbid === rel.id) { ripDisc.coverData = c.data; ripDisc.coverFile = c.file; renderRip(); }
  }
  function renderRip() {
    dropTarget = null;
    const v = $('#view'); if (tab !== 'rip') return;
    const rd = drives;
    if (!rip.drive || !rd.some((d) => d.letter === rip.drive)) rip.drive = rd.length ? rd[0].letter : '';
    const A = ripDisc.album, trs = ripDisc.tracks;
    let main;
    if (!drivesLoaded) main = emptyState(T('Szukam napędów…'), '');
    else if (!rd.length) main = emptyState(T('Nie znaleziono napędu CD/DVD'), T('Podłącz napęd i kliknij Odśwież.'), '<button class="btn" id="rRef">' + ic('refresh') + T('Odśwież') + '</button>');
    else if (ripDisc.state === 'reading') main = emptyState(T('Czytam płytę…'), '');
    else if (!trs.length) main = emptyState(T('Włóż płytę CD audio'), T('Ścieżki pojawią się tutaj. Nazwy utworów pobiorę z CD-Text i z bazy MusicBrainz.'), '<button class="btn" id="rRead">' + ic('refresh') + T('Czytaj płytę') + '</button>', 'rip');
    else {
      const total = trs.reduce((a, t) => a + (t.end - t.lba) / 75, 0);
      const arCell = (n) => {
        const a = ripDisc.ar[n]; if (!a) return '';
        if (a.status === 'ok') return '<span class="ar ok" title="AccurateRip">' + ic('check') + T('zgodne ({c})', { c: a.conf }) + '</span>';
        if (a.status === 'mismatch') return '<span class="ar bad" title="AccurateRip">' + ic('warn') + T('niezgodne') + '</span>';
        if (a.status === 'notfound') return '<span class="ar unk" title="AccurateRip">' + T('brak w bazie') + '</span>';
        if (a.status === 'offline') return '<span class="ar unk" title="AccurateRip">' + T('bez internetu') + '</span>';
        return a.suspicious ? '<span class="ar bad">' + ic('warn') + T('błędy odczytu') + '</span>' : '<span class="ar ok">' + ic('check') + '</span>';
      };
      main = '<div class="album"><div class="cover" id="rCover" title="' + esc(T('Wybierz własną okładkę')) + '">' + (ripDisc.coverData ? '<img src="' + ripDisc.coverData + '" alt="">' : ic('image')) + '</div><div class="fields">' +
        '<label class="f wide"><span>' + T('Album') + '</span><input type="text" id="rAlbum" value="' + esc(A.album) + '"></label>' +
        '<label class="f"><span>' + T('Wykonawca') + '</span><input type="text" id="rArtist" value="' + esc(A.artist) + '"></label>' +
        '<div class="row"><label class="f"><span>' + T('Rok') + '</span><input type="text" id="rYear" value="' + esc(A.year) + '"></label><label class="f"><span>' + T('Gatunek') + '</span><input type="text" id="rGenre" value="' + esc(A.genre) + '"></label></div>' +
        '</div></div>' +
        (ripDisc.releases.length > 1 ? '<div class="rels"><span class="note">' + T('Wydania:') + '</span>' + ripDisc.releases.map((r, i) => '<button data-rel="' + i + '" class="' + (i === ripDisc.rel ? 'on' : '') + '">' + esc([r.title, r.date, r.country].filter(Boolean).join(' · ')) + '</button>').join('') + '</div>' : '') +
        '<div class="pb"><table class="list"><thead><tr><th class="c"><input type="checkbox" id="rAll"' + (trs.every((t) => t.on) ? ' checked' : '') + '></th><th>#</th><th>' + T('Tytuł') + '</th><th>' + T('Wykonawca') + '</th><th class="r">' + T('Czas') + '</th><th></th></tr></thead><tbody>' +
        trs.map((t, i) => '<tr><td class="c"><input type="checkbox" data-on="' + i + '"' + (t.on ? ' checked' : '') + '></td><td class="n">' + t.n + '</td><td><input type="text" data-title="' + i + '" value="' + esc(t.title) + '" placeholder="' + esc(T('Ścieżka {n}', { n: t.n })) + '"></td><td><input type="text" data-artist="' + i + '" value="' + esc(t.artist) + '" placeholder="' + esc(A.artist) + '"></td><td class="r">' + fmtDur((t.end - t.lba) / 75) + '</td><td class="x">' + arCell(t.n) + '</td></tr>').join('') +
        '</tbody></table></div>' +
        '<div class="pf"><span class="note">' + T('Ścieżki: {n} · {t}', { n: trs.length, t: fmtDur(total) }) + '</span><span class="note">' + (ripDisc.lookup === 'busy' ? T('Szukam w MusicBrainz…') : ripDisc.lookup === 'ok' ? T('Nazwy z MusicBrainz') : ripDisc.lookup === 'none' ? T('Płyty nie ma w MusicBrainz – wpisz nazwy ręcznie.') : ripDisc.lookup === 'offline' ? T('Brak połączenia z MusicBrainz.') : '') + '</span></div>';
    }
    const head = '<div class="ph"><h2>' + T('Zgrywanie płyty CD') + '</h2>' + (rd.length ? '<div style="flex:0 1 260px">' + driveSelect('rDrive', rd, rip.drive, '') + '</div><button class="btn ic" id="rRead2" title="' + esc(T('Czytaj płytę')) + '">' + ic('refresh') + '</button><button class="btn ic" id="rLook" title="' + esc(T('Szukaj w internecie')) + '"' + (trs.length ? '' : ' disabled') + '>' + ic('search') + '</button><button class="btn ic" id="rEject" title="' + esc(T('Wysuń płytę')) + '">' + ic('eject') + '</button>' : '') + '</div>';
    const side = '<div class="opts"><div class="sec">' + T('Zapis') + '</div>' + fmtControls('r', rip) +
      pathRow('rOut', rip.outDir, T('Folder docelowy')) +
      '<label class="f"><span>' + T('Nazwy plików') + '</span><select id="rPat">' + [['{artist} - {album}/{n} {title}', T('Wykonawca - Album / 01 Tytuł')], ['{artist}/{album}/{n} {title}', T('Wykonawca / Album / 01 Tytuł')], ['{artist} - {album}/{n} {artist} - {title}', T('Wykonawca - Album / 01 Wykonawca - Tytuł')], ['{n} {title}', T('01 Tytuł (bez folderu)')]].map((p) => '<option value="' + esc(p[0]) + '"' + (rip.pattern === p[0] ? ' selected' : '') + '>' + esc(p[1]) + '</option>').join('') + '</select></label>' +
      '<label class="f"><span>' + T('Pliki wynikowe') + '</span><select id="rSingle"><option value="0"' + (rip.single ? '' : ' selected') + '>' + T('Osobny plik dla każdego utworu') + '</option><option value="1"' + (rip.single ? ' selected' : '') + '>' + T('Cała płyta w jednym pliku + CUE') + '</option></select></label>' +
      '<div class="sec">' + T('Odczyt') + '</div>' +
      chk('rSecure', rip.secure, T('Dokładny odczyt'), T('Czyta każdy fragment dwa razy i porównuje. Wolniej, ale pewniej.')) +
      chk('rSlow', rip.slow, T('Wolny odczyt'), T('Dla porysowanych płyt – napęd czyta wolniej i dokładniej.')) +
      chk('rAcc', rip.accurate, T('Sprawdź w AccurateRip'), T('Porównuje zgrane ścieżki z sumami tysięcy innych zgrań tej płyty.')) +
      '<label class="f"><span>' + T('Przesunięcie odczytu napędu (próbki)') + '</span><input type="number" id="rOff" value="' + (+rip.offset || 0) + '" step="1" title="' + esc(T('Dla zgodności z AccurateRip wpisz przesunięcie swojego napędu (np. +6, +667). Znajdziesz je na liście napędów AccurateRip.')) + '"></label>' +
      '<div class="note long">' + T('Dla zgodności z AccurateRip wpisz przesunięcie swojego napędu (np. +6, +667). Znajdziesz je na liście napędów AccurateRip.') + '</div>' +
      '<div class="sec">' + T('Dodatki') + '</div>' +
      chk('rNorm', rip.normalize, T('Wyrównaj głośność'), T('EBU R128, wszystkie utwory równie głośno.')) +
      (rip.single ? '' : chk('rPl', rip.playlist, T('Utwórz listę odtwarzania (M3U)')) + chk('rCue', rip.cue, T('Zapisz plik CUE'), T('Opis płyty z utworami – pozwala nagrać identyczną kopię.'))) +
      chk('rLog', rip.log, T('Zapisz raport zgrywania (.log)'), T('Sumy kontrolne, wynik AccurateRip i błędy odczytu każdego utworu.')) +
      chk('rEj', rip.ejectAfter, T('Wysuń płytę po zgraniu')) + '</div><div class="go">' +
      '<button class="btn pri big" id="rGo"' + (trs.some((t) => t.on) && rip.outDir ? '' : ' disabled') + '>' + ic('rip') + T('Zgraj zaznaczone') + '</button></div>';
    v.innerHTML = '<div class="split"><section class="pane">' + head + main + '</section><aside class="side">' + side + '</aside></div>';
    // zdarzenia
    const rs = $('#rDrive'); if (rs) rs.onchange = () => { rip.drive = rs.value; saveRip(); ripDisc.key = ''; ripReadDisc(true); };
    [$('#rRead'), $('#rRead2')].forEach((b) => { if (b) b.onclick = () => ripReadDisc(true); });
    const rr = $('#rRef'); if (rr) rr.onclick = async () => { await loadDrives(true); renderRip(); ripReadDisc(true); };
    const rl = $('#rLook'); if (rl) rl.onclick = () => ripLookup();
    const re = $('#rEject'); if (re) re.onclick = async () => { await D.tray(rip.drive, true); ripDisc.tracks = []; ripDisc.state = 'nodisc'; ripDisc.key = ''; renderRip(); };
    const bindA = (id, k) => { const e = $(id); if (e) e.oninput = () => { A[k] = e.value; }; };
    bindA('#rAlbum', 'album'); bindA('#rArtist', 'artist'); bindA('#rYear', 'year'); bindA('#rGenre', 'genre');
    $$('[data-title]').forEach((e) => { e.oninput = () => { trs[+e.dataset.title].title = e.value; }; });
    $$('[data-artist]').forEach((e) => { e.oninput = () => { trs[+e.dataset.artist].artist = e.value; }; });
    $$('[data-on]').forEach((e) => { e.onchange = () => { trs[+e.dataset.on].on = e.checked; renderRip(); }; });
    const all = $('#rAll'); if (all) all.onchange = () => { trs.forEach((t) => { t.on = all.checked; }); renderRip(); };
    $$('[data-rel]').forEach((b) => { b.onclick = () => applyRelease(+b.dataset.rel); });
    const cv = $('#rCover'); if (cv) cv.onclick = async () => { const f = await D.pick({ kind: 'image' }); if (f && f[0]) { ripDisc.coverFile = f[0]; ripDisc.coverData = await D.imageData(f[0]); renderRip(); } };
    bindFmt('r', rip, saveRip, renderRip);
    const ro = $('#rOut'); if (ro) ro.onclick = async () => { const d = await D.pick({ dir: true, defaultPath: rip.outDir }); if (d) { rip.outDir = d; saveRip(); renderRip(); } };
    const rp = $('#rPat'); if (rp) rp.onchange = () => { rip.pattern = rp.value; saveRip(); };
    const bc = (id, k) => { const e = $(id); if (e) e.onchange = () => { rip[k] = e.checked; saveRip(); }; };
    bc('#rSecure', 'secure'); bc('#rAcc', 'accurate'); bc('#rNorm', 'normalize'); bc('#rPl', 'playlist'); bc('#rEj', 'ejectAfter'); bc('#rCue', 'cue'); bc('#rLog', 'log'); bc('#rSlow', 'slow');
    const rsg = $('#rSingle'); if (rsg) rsg.onchange = () => { rip.single = rsg.value === '1'; if (rip.single && !fmtById(rip.format).lossless) { rip.format = 'flac'; rip.quality = '5'; toast(T('Do jednego pliku z CUE najlepiej nadaje się FLAC – ustawiłem go.')); } saveRip(); renderRip(); };
    const of = $('#rOff'); if (of) of.onchange = () => { rip.offset = Math.max(-3000, Math.min(3000, parseInt(of.value, 10) || 0)); saveRip(); };
    const g = $('#rGo'); if (g) g.onclick = () => {
      const sel = trs.filter((t) => t.on);
      if (!sel.length) return;
      ripDisc.ar = {};
      startJob({ type: 'rip', title: T('Zgrywanie: {a}', { a: A.album || T('płyta CD') }), drive: rip.drive, toc: ripDisc.toc, tracks: trs.map((t) => ({ n: t.n, lba: t.lba, end: t.end, on: t.on, title: t.title, artist: t.artist })), artist: A.artist, album: A.album, year: A.year, genre: A.genre, mbid: ripDisc.mbid, coverFile: ripDisc.coverFile, format: rip.format, quality: rip.quality, outDir: rip.outDir, pattern: rip.pattern, secure: rip.secure, offset: +rip.offset || 0, accurate: rip.accurate, normalize: rip.normalize, playlist: rip.playlist, ejectAfter: rip.ejectAfter, single: rip.single, cue: rip.cue, log: rip.log, slow: rip.slow, driveName: (drives.find((d) => d.letter === rip.drive) ? driveName(drives.find((d) => d.letter === rip.drive)) : rip.drive + ':') });
      renderRip();
    };
  }

  /* ====================== zakładka: Konwersja ====================== */
  async function addConv(list) {
    if (desktop) {
      const items = await D.loadAudio(list);
      const key = (x) => x.path + '|' + (x.seg ? x.seg.start : '');
      const have = new Set(convFiles.map(key));
      const fresh = items.filter((x) => !have.has(key(x)));
      if (!fresh.length) { if (!items.length) toast(T('Nie znaleziono plików audio.')); return; }
      convFiles = convFiles.concat(fresh.map((x) => ({ path: x.path, name: x.seg ? String(x.seg.n).padStart(2, '0') + ' ' + (x.title || base(x.path)) : x.name, dur: x.dur, codec: x.codec, size: x.size, bad: !x.ok, seg: x.seg, title: x.title, artist: x.artist, album: x.album, state: '' })));
      renderConv();
    } else {
      const files = Array.from(list).filter((f) => /^audio\/|^video\//.test(f.type) || /\.(mp3|flac|wav|m4a|aac|ogg|oga|opus|wma|aiff?|ape|wv|mka|mp4|webm|mkv|amr|ac3)$/i.test(f.name));
      if (!files.length) { toast(T('Nie znaleziono plików audio.')); return; }
      for (const f of files) {
        const item = { path: f.name, name: f.name, dur: 0, size: f.size, file: f, state: '' };
        convFiles.push(item);
        try {
          const u = URL.createObjectURL(f); const a = new Audio(); a.preload = 'metadata';
          a.onloadedmetadata = () => { item.dur = isFinite(a.duration) ? a.duration : 0; URL.revokeObjectURL(u); renderConvList(); };
          a.onerror = () => URL.revokeObjectURL(u); a.src = u;
        } catch (e) { /* brak podglądu */ }
      }
      renderConv();
    }
  }
  function convRow(f, i) {
    const st = f.state === 'done' ? (android && f.blob ? '<button class="btn" data-save="' + i + '">' + ic('dl') + T('Zapisz') + '</button>' : f.url ? '<a class="btn" href="' + f.url + '" download="' + esc(f.outName) + '">' + ic('dl') + T('Pobierz') + '</a>' : '<span class="ar ok">' + ic('check') + '</span>') : f.state === 'run' ? '<span class="note">' + pct(f.p) + '</span>' : f.state === 'err' ? '<span class="ar bad">' + ic('warn') + '</span>' : '';
    return '<tr><td class="n">' + (i + 1) + '</td><td><div class="fn">' + playBtn('c' + i) + '<span title="' + esc(f.path) + '">' + esc(f.name) + '</span>' + (f.bad ? '<small class="note bad">' + T('nieczytelny') + '</small>' : '') + '</div></td><td class="r">' + esc((f.codec || extOf(f.name)).toUpperCase()) + '</td><td class="r">' + (f.dur ? fmtDur(f.dur) : '') + '</td><td class="r">' + (f.size ? fmtSize(f.size) : '') + '</td><td class="x">' + st + '<button class="mini" data-rm="' + i + '" title="' + esc(T('Usuń z listy')) + '">' + ic('x') + '</button></td></tr>';
  }
  function renderConvList() {
    const tb = $('#cList'); if (!tb) return;
    tb.innerHTML = convFiles.map(convRow).join('');
    $$('[data-rm]', tb).forEach((b) => { b.onclick = () => { convFiles.splice(+b.dataset.rm, 1); renderConv(); }; });
    $$('[data-play]', tb).forEach((b) => { b.onclick = () => play(convFiles[+b.dataset.play.slice(1)], convFiles); });
    $$('[data-save]', tb).forEach((b) => { b.onclick = () => { const f = convFiles[+b.dataset.save]; if (f && f.blob) saveBlob(f.blob, f.outName); }; });
    const tot = $('#cTot'); if (tot) tot.textContent = T('Pliki: {n} · {t}', { n: convFiles.length, t: fmtDur(convFiles.reduce((a, f) => a + (f.dur || 0), 0)) });
  }
  function renderConv() {
    const v = $('#view'); if (tab !== 'conv') return;
    dropTarget = addConv;
    const running = convFiles.some((f) => f.state === 'run');
    const head = '<div class="ph"><h2>' + T('Konwersja plików audio') + '</h2><button class="btn" id="cAdd">' + ic('add') + T('Dodaj pliki') + '</button>' + (desktop ? '<button class="btn" id="cAddDir">' + ic('folder') + T('Dodaj folder') + '</button>' : '') + '<button class="btn ghost" id="cClr"' + (convFiles.length ? '' : ' disabled') + '>' + ic('trash') + T('Wyczyść') + '</button></div>';
    const main = convFiles.length ? '<div class="pb"><table class="list"><thead><tr><th>#</th><th>' + T('Plik') + '</th><th class="r">' + T('Format') + '</th><th class="r">' + T('Czas') + '</th><th class="r">' + T('Rozmiar') + '</th><th></th></tr></thead><tbody id="cList"></tbody></table></div><div class="pf"><span class="note" id="cTot"></span></div>'
      : emptyState(T('Przeciągnij tutaj pliki audio'), T('MP3, FLAC, WAV, M4A, OGG, Opus, WMA, AIFF i dźwięk z plików wideo.') + (desktop ? ' ' + T('Także listy M3U/PLS i obrazy płyt z plikiem CUE.') : ''), '<button class="btn pri" id="cAdd2">' + ic('add') + T('Dodaj pliki') + '</button>' + (desktop ? '<button class="btn" id="cAddDir2">' + ic('folder') + T('Dodaj folder') + '</button>' : ''), 'conv');
    const side = '<div class="opts"><div class="sec">' + T('Na jaki format') + '</div>' + fmtControls('c', conv) +
      (desktop ? '<div class="sec">' + T('Gdzie zapisać') + '</div><div class="seg"><button data-out="same" class="' + (conv.outMode === 'same' ? 'on' : '') + '">' + T('Obok oryginału') + '</button><button data-out="dir" class="' + (conv.outMode === 'dir' ? 'on' : '') + '">' + T('W folderze') + '</button></div>' + (conv.outMode === 'dir' ? pathRow('cOut', conv.outDir, T('Folder docelowy')) : '') : '<div class="note">' + (android ? T('Gotowe pliki trafiają do folderu Pobrane/Paker/Audio i Płyty. Nic nie jest wysyłane do internetu – konwersja odbywa się na telefonie.') : T('Gotowe pliki pobierzesz przyciskiem przy każdym pliku. Nic nie jest wysyłane do internetu – konwersja odbywa się w przeglądarce.')) + '</div>') +
      '<div class="sec">' + T('Opcje') + '</div>' +
      chk('cNorm', conv.normalize, T('Wyrównaj głośność'), T('EBU R128, wszystkie utwory równie głośno.')) +
      chk('cTags', conv.keepTags, T('Zachowaj tagi i okładki')) +
      (web && !android ? '<div class="note">' + T('Duże pliki konwertuje szybciej wersja na Windows.') + ' <a href="' + DOWNLOAD + '" target="_blank" rel="noopener">' + T('Pobierz dla Windows') + '</a></div>' : '') + '</div><div class="go">' +
      '<button class="btn pri big" id="cGo"' + (convFiles.length && !running ? '' : ' disabled') + '>' + ic('conv') + T('Konwertuj') + '</button></div>';
    v.innerHTML = '<div class="split"><section class="pane">' + head + main + '</section><aside class="side">' + side + '</aside></div>';
    renderConvList();
    const pickAdd = async () => {
      if (desktop) { const f = await D.pick({ kind: 'audio', multi: true }); if (f) addConv(f); }
      else { const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = 'audio/*,video/*,.flac,.opus,.wma,.ape,.wv,.mka'; inp.onchange = () => addConv(inp.files); inp.click(); }
    };
    const pickDir = async () => { const f = await D.pick({ folder: true }); if (f) addConv(f); };
    [$('#cAdd'), $('#cAdd2')].forEach((b) => { if (b) b.onclick = pickAdd; });
    [$('#cAddDir'), $('#cAddDir2')].forEach((b) => { if (b) b.onclick = pickDir; });
    const cl = $('#cClr'); if (cl) cl.onclick = () => { convFiles.forEach((f) => { if (f.url) URL.revokeObjectURL(f.url); }); convFiles = []; renderConv(); };
    bindFmt('c', conv, saveConv, renderConv);
    $$('[data-out]').forEach((b) => { b.onclick = () => { conv.outMode = b.dataset.out; saveConv(); renderConv(); }; });
    const co = $('#cOut'); if (co) co.onclick = async () => { const d = await D.pick({ dir: true, defaultPath: conv.outDir }); if (d) { conv.outDir = d; saveConv(); renderConv(); } };
    const cn = $('#cNorm'); if (cn) cn.onchange = () => { conv.normalize = cn.checked; saveConv(); };
    const ct = $('#cTags'); if (ct) ct.onchange = () => { conv.keepTags = ct.checked; saveConv(); };
    const go = $('#cGo'); if (go) go.onclick = () => {
      if (desktop) {
        if (conv.outMode === 'dir' && !conv.outDir) { toast(T('Wybierz folder docelowy.')); return; }
        startJob({ type: 'convert', title: T('Konwersja → {f} (pliki: {n})', { n: convFiles.length, f: fmtById(conv.format).name }), files: convFiles.filter((f) => !f.bad).map((f) => ({ path: f.path, dur: f.dur, seg: f.seg, title: f.title, artist: f.artist, album: f.album })), format: conv.format, quality: conv.quality, outDir: conv.outMode === 'dir' ? conv.outDir : '', normalize: conv.normalize, keepTags: conv.keepTags });
      } else webConvert();
    };
  }

  /* zapis gotowego pliku: w przeglądarce pobranie, na Androidzie do Pobrane/Paker/Audio i Płyty (kawałkami przez most) */
  async function saveBlob(blob, name) {
    if (!android) { const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return true; }
    const id = A.saveBegin(name, blob.type || ''); if (!id) { toast(T('Nie udało się zapisać pliku.')); return false; }
    const CH = 768 * 1024;
    for (let o = 0; o < blob.size; o += CH) {
      const buf = new Uint8Array(await blob.slice(o, o + CH).arrayBuffer());
      let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      if (!A.saveChunk(id, btoa(bin))) { A.saveEnd(id); toast(T('Nie udało się zapisać pliku.')); return false; }
    }
    return !!A.saveEnd(id);
  }

  /* konwersja w przeglądarce (ffmpeg.wasm, jeden wątek, bez wysyłania plików) */
  let ffw = null;
  async function ffLoad(onP) {
    if (ffw) return ffw;
    await new Promise((res, rej) => { if (window.FFmpegWASM) return res(); const s = document.createElement('script'); s.src = 'lib/ffmpeg/ffmpeg.js'; s.onload = res; s.onerror = () => rej(new Error('load')); document.head.appendChild(s); });
    const ff = new window.FFmpegWASM.FFmpeg();
    ff.on('progress', (e) => { if (onP.cur) onP.cur(e.progress); });
    const abs = (p) => new URL(p, location.href).href;
    await ff.load({ coreURL: abs('lib/ffmpeg/ffmpeg-core.js'), wasmURL: abs('lib/ffmpeg/ffmpeg-core.wasm') });
    ffw = ff; return ff;
  }
  const WEBF = { mp3: (q) => (q === 'v0' ? ['-c:a', 'libmp3lame', '-q:a', '0'] : ['-c:a', 'libmp3lame', '-b:a', q + 'k']).concat(['-id3v2_version', '3']), flac: (q) => ['-c:a', 'flac', '-compression_level', q], m4a: (q) => ['-c:a', 'aac', '-b:a', q + 'k'], ogg: (q) => ['-c:a', 'libvorbis', '-q:a', q], opus: (q) => ['-c:a', 'libopus', '-b:a', q + 'k'], wma: (q) => ['-c:a', 'wmav2', '-b:a', q + 'k'], wav: () => ['-c:a', 'pcm_s16le'], aiff: () => ['-c:a', 'pcm_s16be'] };
  async function webConvert() {
    const job = { id: 'w' + Date.now(), type: 'convert', title: T('Konwersja → {f} (pliki: {n})', { n: convFiles.length, f: fmtById(conv.format).name }), state: 'running', p: 0, a: 'loading' };
    jobs.set(job.id, job); renderQueue();
    const hook = {};
    let ff;
    try { ff = await ffLoad(hook); } catch (e) { job.state = 'error'; job.error = 'ffmpeg_missing'; renderQueue(); toast(T('Nie udało się wczytać konwertera.')); return; }
    const F = fmtById(conv.format); const ext = F.id;
    const todo = convFiles.filter((f) => f.state !== 'done');
    for (let i = 0; i < todo.length; i++) {
      const f = todo[i];
      f.state = 'run'; f.p = 0; renderConvList();
      job.a = 'converting'; job.info = { i: i + 1, n: todo.length, name: f.name }; renderQueue();
      hook.cur = (p) => { f.p = Math.max(0, Math.min(1, p)); job.p = (i + f.p) / todo.length; renderQueue(); const row = $('#cList'); if (row) renderConvList(); };
      const inName = 'in' + i + '.' + (extOf(f.name) || 'bin');
      const outName = 'out' + i + '.' + ext;
      try {
        await ff.writeFile(inName, new Uint8Array(await f.file.arrayBuffer()));
        const args = ['-i', inName, '-map', '0:a:0', '-map_metadata', conv.keepTags ? '0' : '-1'];
        if (conv.normalize) args.push('-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', ext === 'opus' ? '48000' : '44100');
        args.push(...WEBF[ext](String(conv.quality)));
        if (ext === 'm4a') args.push('-f', 'mp4');
        args.push(outName);
        const rc = await ff.exec(args);
        if (rc !== 0) throw new Error('ffmpeg ' + rc);
        const data = await ff.readFile(outName);
        f.outName = f.name.replace(/\.[^.]+$/, '') + '.' + ext;
        f.blob = new Blob([data.buffer], { type: ext === 'mp3' ? 'audio/mpeg' : ext === 'm4a' ? 'audio/mp4' : 'audio/' + ext });
        if (!android) f.url = URL.createObjectURL(f.blob);
        f.state = 'done';
        await saveBlob(f.blob, f.outName);
      } catch (e) { f.state = 'err'; }
      try { await ff.deleteFile(inName); } catch (e) { /* ignoruj */ }
      try { await ff.deleteFile(outName); } catch (e) { /* ignoruj */ }
      renderConvList();
    }
    job.state = todo.some((f) => f.state === 'err') ? 'error' : 'done'; job.p = 1; renderQueue(); renderConv();
  }

  /* ====================== zakładka: Nagrywanie ====================== */
  const IMG_RE = /\.(iso|img|bin|cue|nrg|mdf)$/i;
  const CAP = { cd: 700 * 1024 * 1024, dvd: 4.7e9, dl: 8.5e9, bd: 25e9 };
  async function addData(paths) {
    const have = new Set(dataItems.map((x) => x.path));
    const s = await D.sizes(paths.filter((p) => !have.has(p)));
    dataItems = dataItems.concat(s.map((x) => ({ path: x.path, name: base(x.path), size: x.size, files: x.files, dir: x.dir, big: x.big })));
    renderBurn();
  }
  async function addVideo(paths) {
    toast(T('Sprawdzam filmy…'));
    const info = await D.probeVideo(paths);
    if (!info.length) { toast(T('Nie znaleziono plików wideo.')); return; }
    const ok = info.filter((x) => x.ok);
    videoFiles = videoFiles.concat(ok.map((x) => ({ path: x.path, name: base(x.path), dur: x.dur, size: x.size, w: x.w, h: x.h, dar: x.dar, audio: x.audio, interlaced: x.interlaced, thumb: x.thumb })));
    if (ok.length < info.length) toast(T('Pominięto pliki, których nie da się odczytać.'));
    renderBurn();
  }
  function dvdPlan() {
    const total = videoFiles.reduce((a, x) => a + (x.dur || 0), 0);
    const cap = (burn.dvdDisc === 'dvd9' ? 4173824 : 2295104) * 2048;
    const kbps = total ? Math.min(8000, ((cap * 0.965 - 4e6) * 8) / 1000 / total * 0.96 - 192) : 8000;
    const q = kbps >= 5500 ? [T('bardzo dobra'), 'ok'] : kbps >= 3500 ? [T('dobra'), 'ok'] : kbps >= 2000 ? [T('średnia'), 'warn'] : kbps >= 600 ? [T('słaba'), 'bad'] : [T('za długie'), 'bad'];
    return { total, kbps, q, max: ((cap * 0.965 - 4e6) * 8) / 1000 / (2000 + 192) };
  }
  async function addAudioTo(listName, paths) {
    const info = await D.loadAudio(paths);
    if (!info.length) { toast(T('Nie znaleziono plików audio.')); return; }
    const items = info.filter((x) => x.ok).map((x) => ({ path: x.path, name: x.seg ? (x.title || base(x.path)) : base(x.path), dur: x.dur, size: x.seg ? Math.round(x.dur * 176400) : x.size, tags: x.tags || {}, seg: x.seg, title: x.title }));
    if (listName === 'audio') audioFiles = audioFiles.concat(items); else mp3Files = mp3Files.concat(items);
    if (items.length < info.length) toast(T('Pominięto pliki, których nie da się odczytać.'));
    renderBurn();
  }
  function listTable(items, kind) {
    if (!items.length) return null;
    return '<div class="pb"><table class="list"><thead><tr><th>#</th><th>' + (kind === 'data' ? T('Plik lub folder') : T('Utwór')) + '</th><th class="r">' + (kind === 'data' ? T('Rozmiar') : T('Czas')) + '</th><th></th></tr></thead><tbody>' +
      items.map((x, i) => '<tr><td class="n">' + (i + 1) + '</td><td><div class="fn">' + (kind === 'data' ? ic(x.dir ? 'folder' : 'file') : playBtn('b' + i)) + '<span title="' + esc(x.path) + '">' + esc(kind === 'data' ? x.name : (x.tags && x.tags.title ? (x.tags.artist ? x.tags.artist + ' – ' : '') + x.tags.title : x.name)) + '</span>' + (x.dir ? '<small>' + T('pliki: {n}', { n: num.format(x.files || 0) }) + '</small>' : '') + '</div></td><td class="r">' + (kind === 'data' ? fmtSize(x.size) : fmtDur(x.dur)) + '</td><td class="x">' + (kind !== 'data' ? '<button class="mini" data-mv="' + i + ':-1" title="' + esc(T('W górę')) + '">' + ic('up') + '</button><button class="mini" data-mv="' + i + ':1" title="' + esc(T('W dół')) + '">' + ic('down') + '</button>' : '') + '<button class="mini" data-del="' + i + '" title="' + esc(T('Usuń z listy')) + '">' + ic('x') + '</button></td></tr>').join('') + '</tbody></table></div>';
  }
  function renderBurn() {
    const v = $('#view'); if (tab !== 'burn') return;
    const W = writers();
    if (!burn.drive || !W.some((d) => d.letter === burn.drive)) burn.drive = W.length ? W[0].letter : '';
    const m = media[burn.drive], md = (m && m.media) || {};
    const mode = burn.mode;
    const items = mode === 'data' ? dataItems : mode === 'audio' ? audioFiles : mode === 'mp3' ? mp3Files : mode === 'video' ? videoFiles : [];
    const list = (arr) => { if (mode === 'data') dataItems = arr; else if (mode === 'audio') audioFiles = arr; else if (mode === 'video') videoFiles = arr; else mp3Files = arr; };
    dropTarget = mode === 'video' ? addVideo : mode === 'iso' ? (p) => { const f = p.find((x) => IMG_RE.test(x)); if (f) { isoPath = f; renderBurn(); } } : mode === 'data' ? addData : (p) => addAudioTo(mode === 'audio' ? 'audio' : 'mp3', p);
    const modes = [['data', T('Płyta z danymi'), 'data'], ['audio', T('Audio CD'), 'music'], ['mp3', T('MP3 do auta'), 'car'], ['video', T('DVD-Video'), 'film'], ['iso', T('Obraz ISO'), 'iso']];
    const hint = { data: T('Pliki i foldery na CD, DVD lub Blu-ray. Odczyta je każdy komputer.'), audio: T('Klasyczna płyta CD do każdego odtwarzacza i radia. Do 80 minut muzyki.'), mp3: T('Setki utworów MP3 na jednej płycie – dla radia samochodowego, które czyta MP3.'), video: T('Filmy z telefonu lub aparatu na płytę DVD, którą odtworzy zwykły odtwarzacz DVD. Każdy film to osobny tytuł z rozdziałami.'), iso: T('Nagraj gotowy obraz płyty (np. instalator systemu) jeden do jednego.') + ' ' + T('Obsługuje ISO, BIN/CUE, NRG, IMG i MDF.') }[mode];
    let main;
    if (mode === 'iso') {
      main = isoPath ? '<div class="empty">' + flowOf('iso', 'big') + '<b>' + esc(base(isoPath)) + '</b><span title="' + esc(isoPath) + '">' + esc(isoPath) + '</span><div class="row"><button class="btn" id="bIsoPick">' + ic('iso') + T('Inny obraz…') + '</button></div></div>'
        : emptyState(T('Wybierz obraz płyty (ISO)'), hint, '<button class="btn pri" id="bIsoPick">' + ic('iso') + T('Wybierz plik ISO') + '</button>', 'iso');
    } else {
      main = (mode === 'video' ? videoTable(items) : listTable(items, mode === 'data' ? 'data' : 'audio')) || emptyState(mode === 'data' ? T('Przeciągnij tutaj pliki i foldery') : mode === 'video' ? T('Przeciągnij tutaj filmy') : T('Przeciągnij tutaj utwory'), hint, '<button class="btn pri" id="bAdd2">' + ic('add') + T('Dodaj pliki') + '</button><button class="btn" id="bAddDir2">' + ic('folder') + T('Dodaj folder') + '</button>', mode);
    }
    // pojemność
    let cap = '';
    if (mode === 'data' || mode === 'mp3') {
      const used = mode === 'data' ? dataItems.reduce((a, x) => a + x.size, 0) : mp3Files.reduce((a, x) => a + (/\.mp3$/i.test(x.path) && !x.seg && !burn.normalize ? x.size : (x.dur || 0) * (+burn.mp3q || 192) * 125), 0);
      const total = md.present && md.freeSectors ? md.freeSectors * 2048 : used > CAP.dvd ? CAP.bd : used > CAP.cd ? CAP.dvd : CAP.cd;
      cap = capBar(used, total, fmtSize(used), md.present && md.freeSectors ? T('wolne: {s}', { s: fmtSize(total) }) : T('{s} ({m})', { s: fmtSize(total), m: total === CAP.cd ? 'CD' : total === CAP.dvd ? 'DVD' : 'Blu-ray' }));
      if (mode === 'data' && used > total && md.present) cap += '<div class="note">' + T('Nie szkodzi – program podzieli dane na kilka płyt.') + '</div>';
      if (mode === 'data' && dataItems.some((x) => x.big)) cap += '<div class="note">' + T('Pliki większe niż 4 GB zapiszę w systemie UDF (czytają go Windows, macOS i Linux).') + '</div>';
    } else if (mode === 'video') {
      const pl = dvdPlan();
      cap = capBar(pl.total, Math.max(pl.total, pl.max), fmtDur(pl.total), T('jakość: {q}', { q: pl.q[0] }));
      if (pl.total && pl.q[1] !== 'ok') cap += '<div class="note ' + pl.q[1] + '">' + (pl.kbps >= 600 ? T('Im więcej filmów, tym niższa jakość. Płyta dwuwarstwowa pomieści je w lepszej jakości.') : T('Filmy są za długie na jedną płytę DVD. Wybierz płytę dwuwarstwową albo usuń część filmów.')) + '</div>';
    } else if (mode === 'audio') {
      const secs = audioFiles.reduce((a, x) => a + Math.max(4, x.dur || 0), 0) + Math.max(0, audioFiles.length - 1) * 2;
      const total = md.present && md.freeSectors && md.type >= 2 && md.type <= 3 ? md.freeSectors / 75 : 80 * 60;
      cap = capBar(secs, total, fmtDur(secs), T('{m} min', { m: Math.round(total / 60) }), total >= 79 * 60 ? [(74 / 80) * 100] : []);
      if (audioFiles.length > 99) cap += '<div class="note bad">' + T('Audio CD mieści najwyżej 99 ścieżek.') + '</div>';
    }
    const head = '<div class="ph"><div class="seg" style="flex:1 1 auto">' + modes.map((x) => '<button data-mode="' + x[0] + '" class="' + (mode === x[0] ? 'on' : '') + '">' + ic(x[2]) + '<span>' + esc(x[1]) + '</span></button>').join('') + '</div>' +
      (mode !== 'iso' ? '<button class="btn ic" id="bAdd" title="' + esc(T('Dodaj pliki')) + '">' + ic('add') + '</button><button class="btn ic" id="bAddDir" title="' + esc(T('Dodaj folder')) + '">' + ic('folder') + '</button><button class="btn ghost ic" id="bClr" title="' + esc(T('Wyczyść')) + '"' + (items.length ? '' : ' disabled') + '>' + ic('trash') + '</button>' : '') + '</div>';
    const drv = '<div class="drv"><div class="row">' + driveSelect('bDrive', W, burn.drive, T('Brak nagrywarki')) + '<button class="btn ic" id="bRef" title="' + esc(T('Odśwież')) + '">' + ic('refresh') + '</button><button class="btn ic" id="bEj" title="' + esc(T('Wysuń płytę')) + '"' + (burn.drive ? '' : ' disabled') + '>' + ic('eject') + '</button></div>' + (burn.drive ? mediaLine(burn.drive) : '<div class="note">' + T('Nie znaleziono nagrywarki CD/DVD/Blu-ray.') + '</div>') + '</div>';
    let opts = '';
    if (mode === 'data') opts = '<label class="f"><span>' + T('Nazwa płyty') + '</span><input type="text" id="bLabel" maxlength="32" value="' + esc(burn.label) + '" placeholder="' + esc(T('np. Zdjęcia 2026')) + '"></label>' + chk('bVer', burn.verify, T('Sprawdź płytę po nagraniu'), T('Porównuje każdy plik na płycie z oryginałem.')) + chk('bClose', burn.close, T('Zamknij płytę'), T('Nic więcej nie da się dopisać. Wyłącz, żeby dograć pliki później.')) + chk('bApp', burn.append, T('Dopisz do płyty z danymi'), T('Zachowuje to, co już jest na płycie (nowa sesja).'));
    else if (mode === 'mp3') opts = '<label class="f"><span>' + T('Nazwa płyty') + '</span><input type="text" id="bLabel" maxlength="32" value="' + esc(burn.label) + '" placeholder="MP3"></label><label class="f"><span>' + T('Jakość MP3 dla plików w innym formacie') + '</span><select id="bMq">' + ['128', '160', '192', '256', '320'].map((q) => '<option value="' + q + '"' + (burn.mp3q === q ? ' selected' : '') + '>' + q + ' kbps</option>').join('') + '</select></label>' + chk('bNorm', burn.normalize, T('Wyrównaj głośność'), T('Wszystkie utwory równie głośno – nie trzeba kręcić gałką w aucie.'));
    else if (mode === 'audio') opts = chk('bNorm', burn.normalize, T('Wyrównaj głośność'), T('EBU R128, wszystkie utwory równie głośno.')) + chk('bGap', burn.gapless, T('Bez przerw między utworami'), T('Dla koncertów, miksów i albumów, w których utwory przechodzą jeden w drugi.')) + (burn.gapless ? '' : '<div class="note">' + T('Między utworami będą 2 sekundy przerwy.') + '</div>');
    let dvdBar = '';
    if (mode === 'video') {
      const sel = (id, val, arr) => '<select id="' + id + '">' + arr.map((o) => '<option value="' + o[0] + '"' + (String(val) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
      dvdBar = '<div class="dvdopts"><label class="f"><span>' + T('Nazwa płyty') + '</span><input type="text" id="bDLabel" maxlength="32" value="' + esc(burn.dvdLabel) + '" placeholder="' + esc(T('np. Wakacje 2026')) + '"></label>' +
        '<label class="f"><span>' + T('System') + '</span>' + sel('bDSys', burn.dvdSys, [['pal', 'PAL'], ['ntsc', 'NTSC']]) + '</label>' +
        '<label class="f"><span>' + T('Obraz') + '</span>' + sel('bDAsp', burn.dvdAspect, [['auto', T('Automatycznie')], ['16:9', '16:9'], ['4:3', '4:3']]) + '</label>' +
        '<label class="f"><span>' + T('Płyta') + '</span>' + sel('bDDisc', burn.dvdDisc, [['dvd5', 'DVD 4,7 GB'], ['dvd9', 'DVD DL 8,5 GB']]) + '</label>' +
        '<label class="f"><span>' + T('Rozdziały') + '</span>' + sel('bDChap', burn.dvdChap, [[0, T('bez rozdziałów')], [3, T('co {n} min', { n: 3 })], [5, T('co {n} min', { n: 5 })], [10, T('co {n} min', { n: 10 })]]) + '</label></div>';
      opts = (burn.dvdOut === 'burn' ? chk('bVer', burn.verify, T('Sprawdź płytę po nagraniu'), T('Czyta całą płytę i porównuje z obrazem.')) : '<div class="note">' + (burn.dvdOut === 'iso' ? T('Plik ISO nagrasz później albo otworzysz w programie do filmów (np. VLC).') : T('Folder VIDEO_TS otworzysz w programie do filmów albo nagrasz na płytę później.')) + '</div>');
    }
    else if (mode === 'iso') opts = '<label class="f"><span>' + T('Liczba kopii') + '</span><input type="number" id="bCopies" min="1" max="99" value="' + (burn.copies || 1) + '"></label>' + chk('bVer', burn.verify, T('Sprawdź płytę po nagraniu'), T('Czyta całą płytę i porównuje z obrazem.'));
    const dvdFile = mode === 'video' && burn.dvdOut !== 'burn';
    const ready = (burn.drive || dvdFile) && (mode === 'iso' ? !!isoPath : items.length > 0) && (mode !== 'video' || dvdPlan().kbps >= 600);
    const outSeg = mode === 'video' ? '<div class="sec">' + T('Co zrobić') + '</div><div class="seg out3">' + [['burn', T('Nagraj'), 'burn'], ['iso', T('Plik ISO'), 'iso'], ['folder', T('Folder'), 'folder']].map((o) => '<button data-dout="' + o[0] + '" class="' + (burn.dvdOut === o[0] ? 'on' : '') + '">' + ic(o[2]) + esc(o[1]) + '</button>').join('') + '</div>' : '';
    const side = '<div class="opts">' + outSeg + (dvdFile ? '' : '<div class="sec">' + T('Nagrywarka') + '</div>' + drv +
      (burn.drive ? '<label class="f"><span>' + T('Prędkość') + '</span>' + speedSelect(burn.drive, burn.speed) + '</label>' : '')) +
      (cap ? '<div class="sec">' + T('Miejsce na płycie') + '</div>' + cap : '') +
      '<div class="sec">' + T('Opcje') + '</div>' + opts + '</div><div class="go">' +
      '<button class="btn pri big" id="bGo"' + (ready ? '' : ' disabled') + '>' + ic(dvdFile ? 'iso' : 'burn') + (dvdFile ? (burn.dvdOut === 'iso' ? T('Zapisz plik ISO') : T('Zapisz folder DVD')) : T('Nagraj płytę')) + '</button></div>';
    const strip = (mode !== 'iso' && items.length) ? '<div class="strip">' + flowOf(mode) + '<span>' + esc(hint) + '</span></div>' : '';
    v.innerHTML = '<div class="split"><section class="pane">' + head + strip + main + dvdBar + '</section><aside class="side">' + side + '</aside></div>';
    // zdarzenia
    $$('[data-mode]').forEach((b) => { b.onclick = () => { burn.mode = b.dataset.mode; saveBurn(); renderBurn(); }; });
    const addF = async () => { const f = await D.pick({ kind: mode === 'data' ? '' : mode === 'video' ? 'video' : 'audio', multi: true }); if (f) dropTarget(f); };
    const addD = async () => { const f = await D.pick({ folder: true }); if (f) dropTarget(f); };
    [$('#bAdd'), $('#bAdd2')].forEach((b) => { if (b) b.onclick = addF; });
    [$('#bAddDir'), $('#bAddDir2')].forEach((b) => { if (b) b.onclick = addD; });
    $$('[data-play]').forEach((b) => { b.onclick = () => play(items[+b.dataset.play.slice(1)], items); });
    const bc = $('#bClr'); if (bc) bc.onclick = () => { list([]); renderBurn(); };
    $$('[data-del]').forEach((b) => { b.onclick = () => { const a = items.slice(); a.splice(+b.dataset.del, 1); list(a); renderBurn(); }; });
    $$('[data-mv]').forEach((b) => { b.onclick = () => { const [i, d] = b.dataset.mv.split(':').map(Number); const a = items.slice(); const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; list(a); renderBurn(); }; });
    const ip = $('#bIsoPick'); if (ip) ip.onclick = async () => { const f = await D.pick({ kind: 'image-any' }); if (f && f[0]) { isoPath = f[0]; renderBurn(); } };
    const bd = $('#bDrive'); if (bd) bd.onchange = () => { burn.drive = bd.value; burn.speed = 0; saveBurn(); renderBurn(); refreshMedia(burn.drive, renderBurn); };
    const br = $('#bRef'); if (br) br.onclick = async () => { await loadDrives(true); await loadInfo(burn.drive); renderBurn(); };
    const be = $('#bEj'); if (be) be.onclick = async () => { await D.tray(burn.drive, true); media[burn.drive] = { media: { present: false } }; renderBurn(); };
    const sp = $('#speed'); if (sp) sp.onchange = () => { burn.speed = +sp.value; };
    const lb = $('#bLabel'); if (lb) lb.oninput = () => { burn.label = lb.value; };
    const bo = (id, k) => { const e = $(id); if (e) e.onchange = () => { burn[k] = e.checked; saveBurn(); if (k === 'normalize') renderBurn(); }; };
    bo('#bVer', 'verify'); bo('#bClose', 'close'); bo('#bApp', 'append'); bo('#bNorm', 'normalize');
    const bg = $('#bGap'); if (bg) bg.onchange = () => { burn.gapless = bg.checked; saveBurn(); renderBurn(); };
    const mq = $('#bMq'); if (mq) mq.onchange = () => { burn.mp3q = mq.value; saveBurn(); renderBurn(); };
    const cp = $('#bCopies'); if (cp) cp.onchange = () => { burn.copies = Math.max(1, Math.min(99, parseInt(cp.value, 10) || 1)); };
    $$('[data-dout]').forEach((b) => { b.onclick = () => { burn.dvdOut = b.dataset.dout; saveBurn(); renderBurn(); }; });
    const dsel = (id, k, n) => { const e = $(id); if (e) e.onchange = () => { burn[k] = n ? +e.value : e.value; saveBurn(); renderBurn(); }; };
    dsel('#bDSys', 'dvdSys'); dsel('#bDAsp', 'dvdAspect'); dsel('#bDDisc', 'dvdDisc'); dsel('#bDChap', 'dvdChap', true);
    const dl = $('#bDLabel'); if (dl) dl.oninput = () => { burn.dvdLabel = dl.value; };
    const go = $('#bGo'); if (go) go.onclick = () => (mode === 'video' && dvdFile ? startDvdFile() : startBurn());
    poll(burn.drive, () => { if (tab === 'burn') renderBurn(); });
  }
  async function refreshMedia(letter, after) { media[letter] = null; if (after) after(); await loadInfo(letter); if (after) after(); }
  async function startBurn() {
    const md = ((media[burn.drive] || {}).media) || {};
    if (!md.present) { await dialog({ title: T('Brak płyty'), text: T('Włóż czystą płytę do nagrywarki i spróbuj ponownie.') }); refreshMedia(burn.drive, renderBurn); return; }
    const RW = [3, 7, 10, 13, 19].includes(md.type);
    let eraseFirst = false;
    if (RW && !md.blank && !(burn.mode === 'data' && burn.append)) {
      eraseFirst = await dialog({ title: T('Płyta RW nie jest pusta'), text: T('Wyczyścić ją przed nagraniem? Wszystko, co jest teraz na płycie, zostanie usunięte.'), ok: T('Wyczyść i nagraj'), cancel: T('Anuluj') });
      if (!eraseFirst) return;
    }
    if (!eraseFirst && !md.writable && !(burn.mode === 'data' && burn.append)) { await dialog({ title: T('Ta płyta nie nadaje się do nagrania'), text: T('Płyta jest zamknięta, tylko do odczytu albo zapełniona. Włóż czystą płytę lub wyczyść płytę RW w zakładce Narzędzia.') }); return; }
    const capB = (md.blank || eraseFirst ? (md.totalSectors || md.freeSectors) : md.freeSectors) * 2048;
    const usedB = dataItems.reduce((a, x) => a + x.size, 0);
    if (burn.mode === 'data' && capB > 0 && usedB > capB * 0.97) {
      const nDisc = Math.ceil(usedB / (capB * 0.95));
      const ok2 = await dialog({ title: T('Dane nie zmieszczą się na jednej płycie'), text: T('Podzielić je na kilka płyt (potrzebne: {n})? Każdy plik trafi w całości na jedną płytę, a na każdej będzie spis wszystkich płyt. Program poprosi o kolejne czyste płyty.', { n: nDisc }), ok: T('Podziel i nagraj'), cancel: T('Anuluj'), anim: true });
      if (!ok2) return;
      if (eraseFirst) startJob({ type: 'erase', title: T('Czyszczenie płyty ({d}:)', { d: burn.drive }), drive: burn.drive, full: false });
      startJob({ type: 'burnSpan', title: T('Nagrywanie na kilka płyt: {n}', { n: burn.label || T('pozycje: {n}', { n: dataItems.length }) }), drive: burn.drive, speed: burn.speed || 0, items: dataItems.map((x) => ({ path: x.path })), label: burn.label, verify: burn.verify, capacity: capB });
      return;
    }
    const ok = await dialog({ title: T('Nagrać płytę?'), text: T('Nie wyjmuj płyty i nie zamykaj programu, dopóki nagrywanie się nie skończy.'), ok: T('Nagraj'), cancel: T('Anuluj'), anim: true });
    if (!ok) return;
    const common = { drive: burn.drive, speed: burn.speed || 0 };
    if (eraseFirst) startJob({ type: 'erase', title: T('Czyszczenie płyty ({d}:)', { d: burn.drive }), drive: burn.drive, full: false });
    if (burn.mode === 'data') startJob(Object.assign({ type: 'burnData', title: T('Nagrywanie danych: {n}', { n: burn.label || T('pozycje: {n}', { n: dataItems.length }) }), items: dataItems.map((x) => ({ path: x.path })), label: burn.label, close: burn.close, verify: burn.verify, append: burn.append, eject: true }, common));
    else if (burn.mode === 'audio') startJob(Object.assign({ type: 'burnAudio', title: T('Nagrywanie Audio CD (utwory: {n})', { n: audioFiles.length }), files: audioFiles.map((x) => ({ path: x.path, dur: x.dur, seg: x.seg, title: x.title })), normalize: burn.normalize, gapless: burn.gapless }, common));
    else if (burn.mode === 'mp3') startJob(Object.assign({ type: 'burnMp3', title: T('Nagrywanie płyty MP3 (utwory: {n})', { n: mp3Files.length }), files: mp3Files.map((x) => ({ path: x.path, dur: x.dur, seg: x.seg, title: x.title })), label: burn.label || 'MP3', quality: burn.mp3q, normalize: burn.normalize }, common));
    else if (burn.mode === 'video') startJob(Object.assign(dvdJob(), common, { output: 'burn', verify: burn.verify }));
    else startJob(Object.assign({ type: 'burnIso', title: T('Nagrywanie obrazu: {n}', { n: base(isoPath) }), iso: isoPath, copies: burn.copies || 1, verify: burn.verify }, common));
  }
  function dvdJob() {
    const label = (burn.dvdLabel || '').trim() || T('Filmy');
    return { type: 'dvdVideo', title: T('Płyta DVD-Video: {n}', { n: label }), label, files: videoFiles.map((x) => ({ path: x.path, dur: x.dur, dar: x.dar, audio: x.audio, interlaced: x.interlaced })), system: burn.dvdSys, aspect: burn.dvdAspect, disc: burn.dvdDisc, chapters: burn.dvdChap };
  }
  async function startDvdFile() {
    const j = dvdJob();
    if (burn.dvdOut === 'iso') {
      const f = await D.pick({ save: true, kind: 'iso', name: j.label.replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.iso' });
      if (!f) return;
      startJob(Object.assign(j, { output: 'iso', iso: f }));
    } else {
      const d = await D.pick({ dir: true });
      if (!d) return;
      startJob(Object.assign(j, { output: 'folder', folder: d }));
    }
  }
  function videoTable(items) {
    if (!items.length) return null;
    return '<div class="pb"><table class="list vids"><thead><tr><th>#</th><th>' + T('Film') + '</th><th class="r">' + T('Czas') + '</th><th></th></tr></thead><tbody>' +
      items.map((x, i) => '<tr><td class="n">' + (i + 1) + '</td><td><div class="fn">' + (x.thumb ? '<img class="thumb" src="' + x.thumb + '" alt="">' : ic('film')) + '<span title="' + esc(x.path) + '">' + esc(x.name) + '</span><small>' + x.w + '×' + x.h + (x.audio ? '' : ' · ' + T('bez dźwięku')) + '</small></div></td><td class="r">' + fmtDur(x.dur) + '</td><td class="x"><button class="mini" data-mv="' + i + ':-1" title="' + esc(T('W górę')) + '">' + ic('up') + '</button><button class="mini" data-mv="' + i + ':1" title="' + esc(T('W dół')) + '">' + ic('down') + '</button><button class="mini" data-del="' + i + '" title="' + esc(T('Usuń z listy')) + '">' + ic('x') + '</button></td></tr>').join('') + '</tbody></table></div>';
  }

  /* ====================== zakładka: Obrazy ISO ====================== */
  function renderIso() {
    const v = $('#view'); if (tab !== 'iso') return;
    const all = drives, W = writers();
    if (!iso.drive || !all.some((d) => d.letter === iso.drive)) iso.drive = all.length ? all[0].letter : '';
    if (!iso.src || !all.some((d) => d.letter === iso.src)) iso.src = all.length ? all[0].letter : '';
    if (!iso.dst || !W.some((d) => d.letter === iso.dst)) iso.dst = W.length ? W[0].letter : '';
    dropTarget = async (p) => { const isoF = p.find((x) => IMG_RE.test(x)); if (isoF && p.length === 1) { if (/\.iso$/i.test(isoF)) iso.mountPath = isoF; else iso.convSrc = isoF; renderIso(); return; } const s = await D.sizes(p); iso.items = iso.items.concat(s.map((x) => ({ path: x.path, name: base(x.path), size: x.size, dir: x.dir }))); renderIso(); };
    const tot = iso.items.reduce((a, x) => a + x.size, 0);
    const c1 = '<div class="card"><div class="ch">' + flowOf('isoFiles') + '<h3>' + T('ISO z plików i folderów') + '</h3></div><p>' + T('Spakuj pliki w obraz płyty, który nagrasz później albo zamontujesz jak napęd.') + '</p>' +
      (iso.items.length ? '<ul class="items">' + iso.items.map((x, i) => '<li>' + ic(x.dir ? 'folder' : 'file') + '<span title="' + esc(x.path) + '">' + esc(x.name) + '</span><small>' + fmtSize(x.size) + '</small><button class="mini" data-idel="' + i + '">' + ic('x') + '</button></li>').join('') + '</ul><div class="note">' + T('Razem: {s}', { s: fmtSize(tot) }) + '</div>' : '<div class="note">' + T('Przeciągnij pliki tutaj albo dodaj je przyciskami.') + '</div>') +
      '<div class="row"><button class="btn" id="iAdd">' + ic('file') + T('Pliki') + '</button><button class="btn" id="iAddDir">' + ic('folder') + T('Folder') + '</button><button class="btn ghost ic" id="iClr"' + (iso.items.length ? '' : ' disabled') + '>' + ic('trash') + '</button></div>' +
      '<label class="f"><span>' + T('Nazwa płyty') + '</span><input type="text" id="iLabel" maxlength="32" value="' + esc(iso.label) + '"></label>' +
      '<div class="act"><button class="btn pri" id="iMake"' + (iso.items.length ? '' : ' disabled') + '>' + ic('iso') + T('Utwórz ISO…') + '</button></div></div>';
    const c2 = '<div class="card"><div class="ch">' + flowOf('isoDisc') + '<h3>' + T('ISO z płyty') + '</h3></div><p>' + T('Zrób kopię zapasową płyty z danymi (CD, DVD, Blu-ray) do pliku ISO.') + '</p>' +
      '<label class="f"><span>' + T('Napęd') + '</span>' + driveSelect('iDrv', all, iso.drive, T('Brak napędu')) + '</label>' + (iso.drive ? mediaLine(iso.drive) : '') +
      '<div class="act"><button class="btn pri" id="iRead"' + (iso.drive ? '' : ' disabled') + '>' + ic('dl') + T('Zapisz jako ISO…') + '</button></div></div>';
    const c3 = '<div class="card"><div class="ch">' + flowOf('copy') + '<h3>' + T('Kopiuj płytę') + '</h3></div><p>' + T('Kopia 1:1 płyty z danymi albo CD audio. Wystarczy jeden napęd – program poprosi o zmianę płyty.') + '</p>' +
      '<div class="row"><label class="f"><span>' + T('Z napędu') + '</span>' + driveSelect('iSrc', all, iso.src, T('Brak napędu')) + '</label><label class="f"><span>' + T('Na nagrywarkę') + '</span>' + driveSelect('iDst', W, iso.dst, T('Brak nagrywarki')) + '</label></div>' +
      chk('iVer', iso.verify, T('Sprawdź kopię po nagraniu')) + chk('iKeep', iso.keepIso, T('Zachowaj też plik ISO')) +
      '<div class="act"><button class="btn pri" id="iCopy"' + (iso.src && iso.dst ? '' : ' disabled') + '>' + ic('copy') + T('Kopiuj') + '</button></div></div>';
    const c4 = '<div class="card"><div class="ch">' + flowOf('mount') + '<h3>' + T('Zamontuj ISO') + '</h3></div><p>' + T('Otwórz obraz płyty jak zwykły napęd w Eksploratorze, bez nagrywania.') + '</p>' +
      '<div class="path"><code title="' + esc(iso.mountPath) + '">' + esc(iso.mountPath || T('nie wybrano')) + '</code><button class="btn ic" id="iMPick">' + ic('folder') + '</button></div>' +
      (iso.mounted ? '<div class="note ok">' + T('Zamontowano jako napęd {d}:', { d: iso.mounted }) + '</div>' : '') +
      '<div class="act"><button class="btn pri" id="iMount"' + (iso.mountPath ? '' : ' disabled') + '>' + ic('mount') + T('Zamontuj') + '</button><button class="btn" id="iUnmount"' + (iso.mountPath ? '' : ' disabled') + '>' + ic('eject') + T('Odmontuj') + '</button><button class="btn" id="iBurnIt"' + (iso.mountPath ? '' : ' disabled') + '>' + ic('burn') + T('Nagraj na płytę') + '</button></div></div>';
    const c5 = '<div class="card"><div class="ch">' + flowOf('convImg') + '<h3>' + T('Zamień obraz na ISO') + '</h3></div><p>' + T('Zamienia obrazy BIN/CUE, NRG (Nero), IMG i MDF (Alcohol) na zwykłe ISO, które otworzy każdy program.') + '</p>' +
      '<div class="path"><code title="' + esc(iso.convSrc || '') + '">' + esc(iso.convSrc || T('nie wybrano')) + '</code><button class="btn ic" id="iCPick">' + ic('folder') + '</button></div>' +
      '<div class="act"><button class="btn pri" id="iConv"' + (iso.convSrc ? '' : ' disabled') + '>' + ic('iso') + T('Zamień na ISO…') + '</button></div></div>';
    const GB = 1024 * 1024 * 1024;
    const ul = (iso.usbList || []).filter((d) => iso.usbBig || +d.size <= 256 * GB);
    const hiddenBig = (iso.usbList || []).length - ul.length;
    if (!ul.some((d) => String(d.n) === String(iso.usbDisk))) iso.usbDisk = ul.length ? String(ul[0].n) : '';
    const uDisk = ul.find((d) => String(d.n) === String(iso.usbDisk));
    const mode = iso.usbMode || (iso.usbKind && iso.usbKind.hybrid ? 'dd' : 'files');
    const c6 = '<div class="card"><div class="ch">' + flowOf('usb') + '<h3>' + T('Pendrive startowy z ISO') + '</h3></div>' +
      '<div class="path"><code title="' + esc(iso.usbIso) + '">' + esc(iso.usbIso ? base(iso.usbIso) : T('wybierz obraz ISO (Windows, Linux…)')) + '</code><button class="btn ic" id="uPick">' + ic('folder') + '</button></div>' +
      '<div class="path"><select id="uDisk"' + (ul.length ? '' : ' disabled') + '>' + (ul.length ? ul.map((d) => '<option value="' + d.n + '"' + (String(d.n) === iso.usbDisk ? ' selected' : '') + '>' + esc((d.letters.length ? d.letters.map((l) => l + ':').join(' ') + ' ' : '') + d.name + ' (' + fmtSize(+d.size) + ')') + '</option>').join('') : '<option>' + esc(iso.usbList ? T('Włóż pendrive') : T('Szukam pendrive’ów…')) + '</option>') + '</select><button class="btn ic" id="uRef" title="' + esc(T('Odśwież')) + '">' + ic('refresh') + '</button></div>' +
      (hiddenBig ? '<label class="chk small"><input type="checkbox" id="uBig"><span>' + T('Pokaż duże dyski USB ({n})', { n: hiddenBig }) + '</span></label>' : '') +
      (iso.usbIso ? '<div class="seg"><button data-um="files" class="' + (mode === 'files' ? 'on' : '') + '" title="' + esc(T('Do instalatorów Windows i większości obrazów. Działa w komputerach z UEFI i starszych z BIOS.')) + '">' + T('Kopiuj pliki') + '</button><button data-um="dd" class="' + (mode === 'dd' ? 'on' : '') + '" title="' + esc(T('Obraz 1:1 – do większości dystrybucji Linuksa.')) + '">' + T('Obraz 1:1') + '</button></div>' : '') +
      '<div class="act"><button class="btn pri danger" id="uGo"' + (iso.usbIso && uDisk ? '' : ' disabled') + '>' + ic('usb') + T('Utwórz pendrive') + '</button></div></div>';
    v.innerHTML = '<div class="cards">' + c1 + c2 + c3 + c4 + c5 + c6 + '</div>';
    if (!iso.usbList && !iso.usbLoading) { iso.usbLoading = true; D.usbList().then((l) => { iso.usbList = l || []; iso.usbLoading = false; renderIso(); }); }
    $('#uRef').onclick = () => { iso.usbList = null; renderIso(); };
    const ub = $('#uBig'); if (ub) ub.onchange = () => { iso.usbBig = ub.checked; renderIso(); };
    const ud = $('#uDisk'); if (ud) ud.onchange = () => { iso.usbDisk = ud.value; };
    $$('[data-um]').forEach((b) => { b.onclick = () => { iso.usbMode = b.dataset.um; renderIso(); }; });
    $('#uPick').onclick = async () => { const f = await D.pick({ kind: 'iso' }); if (f && f[0]) { iso.usbIso = f[0]; iso.usbMode = ''; iso.usbKind = await D.isoKind(f[0]); renderIso(); } };
    $('#uGo').onclick = async () => {
      const d = ul.find((x) => String(x.n) === String(iso.usbDisk)); if (!d) return;
      if (iso.usbKind && iso.usbKind.size > +d.size) { toast(T('Obraz jest większy niż pendrive.')); return; }
      const what = (d.letters.length ? d.letters.map((l) => l + ':').join(' ') + ' – ' : '') + d.name + ' (' + fmtSize(+d.size) + ')';
      const ok = await dialog({ title: T('Usunąć wszystko z pendrive’a?'), text: T('Wszystkie pliki na dysku {d} zostaną bezpowrotnie usunięte. Upewnij się, że to właściwy pendrive.', { d: what }), confirm: T('Rozumiem – usuń wszystko z {d}', { d: d.letters.length ? d.letters.map((l) => l + ':').join(' ') : d.name }), ok: T('Usuń i zapisz'), cancel: T('Anuluj'), danger: true });
      if (!ok) return;
      startJob({ type: 'usb', title: T('Pendrive startowy: {n}', { n: base(iso.usbIso) }), disk: String(d.n), size: String(d.size), serial: d.serial, name: d.name, iso: iso.usbIso, mode, label: base(iso.usbIso).replace(/\.iso$/i, ''), verify: true });
      iso.usbList = null;
    };
    $('#iCPick').onclick = async () => { const f = await D.pick({ kind: 'image-any' }); if (f && f[0]) { iso.convSrc = f[0]; renderIso(); } };
    $('#iConv').onclick = async () => { const out = await D.pick({ save: true, kind: 'iso', name: base(iso.convSrc).replace(/\.[^.]+$/, '') + '.iso' }); if (out) startJob({ type: 'convertImage', title: T('Zamiana na ISO: {n}', { n: base(iso.convSrc) }), src: iso.convSrc, out }); };
    $('#iAdd').onclick = async () => { const f = await D.pick({ multi: true }); if (f) dropTarget(f); };
    $('#iAddDir').onclick = async () => { const f = await D.pick({ folder: true }); if (f) dropTarget(f); };
    $('#iClr').onclick = () => { iso.items = []; renderIso(); };
    $$('[data-idel]').forEach((b) => { b.onclick = () => { iso.items.splice(+b.dataset.idel, 1); renderIso(); }; });
    $('#iLabel').oninput = (e) => { iso.label = e.target.value; };
    $('#iMake').onclick = async () => {
      const out = await D.pick({ save: true, kind: 'iso', name: (iso.label || (iso.items[0] && iso.items[0].name) || 'disc').replace(/[\\/:*?"<>|]+/g, ' ') + '.iso' });
      if (!out) return;
      startJob({ type: 'isoFromFiles', title: T('Tworzenie ISO: {n}', { n: base(out) }), items: iso.items.map((x) => ({ path: x.path })), out, label: iso.label });
    };
    const dv = $('#iDrv'); if (dv) dv.onchange = () => { iso.drive = dv.value; refreshMedia(iso.drive, renderIso); };
    $('#iRead').onclick = async () => {
      const m = media[iso.drive] || {};
      if (m.tracks && m.tracks.length && m.tracks.every((t) => !t.data)) { await dialog({ title: T('To jest płyta CD audio'), text: T('Płytę audio zgrasz w zakładce Zgrywanie CD, a skopiujesz w karcie Kopiuj płytę.') }); return; }
      const name = ((m.volume && m.volume.label) || 'disc').replace(/[\\/:*?"<>|]+/g, ' ');
      const out = await D.pick({ save: true, kind: 'iso', name: name + '.iso' });
      if (!out) return;
      startJob({ type: 'isoFromDisc', title: T('Zapis płyty do ISO: {n}', { n: base(out) }), drive: iso.drive, out });
    };
    const sr = $('#iSrc'); if (sr) sr.onchange = () => { iso.src = sr.value; };
    const ds = $('#iDst'); if (ds) ds.onchange = () => { iso.dst = ds.value; };
    $('#iVer').onchange = (e) => { iso.verify = e.target.checked; };
    $('#iKeep').onchange = (e) => { iso.keepIso = e.target.checked; };
    $('#iCopy').onclick = async () => {
      let isoOut = '';
      if (iso.keepIso) { isoOut = await D.pick({ save: true, kind: 'iso', name: 'disc.iso' }); if (!isoOut) return; }
      const ok = await dialog({ title: T('Kopiować płytę?'), text: iso.src === iso.dst ? T('Najpierw odczytam płytę. Potem napęd się otworzy – włóż wtedy czystą płytę.') : T('Włóż czystą płytę do nagrywarki {d}:.', { d: iso.dst }), ok: T('Kopiuj'), cancel: T('Anuluj'), anim: true });
      if (!ok) return;
      startJob({ type: 'copyDisc', title: T('Kopiowanie płyty {a}: → {b}:', { a: iso.src, b: iso.dst }), src: iso.src, dst: iso.dst, verify: iso.verify, keepIso: iso.keepIso, isoOut, offset: +rip.offset || 0 });
    };
    $('#iMPick').onclick = async () => { const f = await D.pick({ kind: 'iso' }); if (f && f[0]) { iso.mountPath = f[0]; iso.mounted = ''; renderIso(); } };
    $('#iMount').onclick = async () => { const r = await D.mount(iso.mountPath); if (r.ok) { iso.mounted = r.letter || '?'; toast(T('Zamontowano jako napęd {d}:', { d: iso.mounted })); if (r.letter) D.showItem(r.letter + ':\\'); } else toast(T('Nie udało się zamontować obrazu.')); renderIso(); };
    $('#iUnmount').onclick = async () => { const r = await D.unmount(iso.mountPath); if (r.ok) { iso.mounted = ''; toast(T('Odmontowano.')); } renderIso(); };
    $('#iBurnIt').onclick = () => { isoPath = iso.mountPath; burn.mode = 'iso'; saveBurn(); go('burn'); };
    if (iso.drive && !media[iso.drive]) refreshMedia(iso.drive, () => { if (tab === 'iso') renderIso(); });
  }

  /* ====================== zakładka: Narzędzia ====================== */
  function renderTools() {
    const v = $('#view'); if (tab !== 'tools') return;
    dropTarget = null;
    const W = writers();
    if (!tools.drive || !W.some((d) => d.letter === tools.drive)) tools.drive = W.length ? W[0].letter : '';
    const md = ((media[tools.drive] || {}).media) || {};
    const rw = [3, 7, 10, 13, 19, 5].includes(md.type);
    const c1 = '<div class="card"><div class="ch">' + flowOf('erase') + '<h3>' + T('Wyczyść płytę RW') + '</h3></div>' +
      '<label class="f"><span>' + T('Nagrywarka') + '</span>' + driveSelect('tDrv', W, tools.drive, T('Brak nagrywarki')) + '</label>' + (tools.drive ? mediaLine(tools.drive) : '') +
      (tools.drive && md.present && !rw ? '<div class="note warn">' + T('Ta płyta nie jest płytą RW – nie da się jej wyczyścić.') + '</div>' : '') +
      '<div class="act"><div class="seg"><button data-full="0" class="' + (!tools.full ? 'on' : '') + '" title="' + esc(T('Usuwa spis zawartości. Zwykle wystarcza i trwa około minuty.')) + '">' + T('Szybko') + '</button><button data-full="1" class="' + (tools.full ? 'on' : '') + '" title="' + esc(T('Nadpisuje całą płytę. Trwa nawet kilkadziesiąt minut.')) + '">' + T('Dokładnie') + '</button></div><button class="btn pri danger" id="tErase"' + (tools.drive && rw ? '' : ' disabled') + '>' + ic('erase') + T('Wyczyść') + '</button></div></div>';
    const rows = drives.map((d) => { const m = media[d.letter]; const mm = (m && m.media) || {}; return '<tr><td><b>' + d.letter + ':</b></td><td>' + esc([d.vendor, d.product, d.rev].filter(Boolean).join(' ') || '—') + '</td><td>' + (d.writer ? T('nagrywarka') : T('odczyt')) + '</td><td>' + esc(m ? (mm.present ? mm.name || T('płyta') : (m.tracks || []).length ? T('CD audio') : T('brak płyty')) : '…') + '</td><td><button class="mini" data-ej="' + d.letter + '" title="' + esc(T('Wysuń płytę')) + '">' + ic('eject') + '</button><button class="mini" data-cl="' + d.letter + '" title="' + esc(T('Zamknij tackę')) + '">' + ic('up') + '</button></td></tr>'; }).join('');
    const c2 = '<div class="card"><div class="ch">' + flowOf('drives') + '<h3>' + T('Napędy i płyty') + '</h3></div>' + (drives.length ? '<table class="drives"><thead><tr><th>' + T('Napęd') + '</th><th>' + T('Model') + '</th><th>' + T('Rodzaj') + '</th><th>' + T('Płyta') + '</th><th></th></tr></thead><tbody>' + rows + '</tbody></table>' : '<p>' + T('Nie znaleziono napędu CD/DVD/Blu-ray.') + '</p>') +
      '<div class="act"><button class="btn" id="tRef">' + ic('refresh') + T('Odśwież') + '</button></div></div>';
    if (!tools.sDrive || !drives.some((d) => d.letter === tools.sDrive)) tools.sDrive = drives.length ? drives[0].letter : '';
    const scanBusy = scanSt.job && jobs.get(scanSt.job) && /queued|running/.test(jobs.get(scanSt.job).state);
    const c3 = '<div class="card wide"><div class="ch">' + flowOf('scan') + '<h3>' + T('Test powierzchni płyty') + '</h3></div><p>' + T('Sprawdza każdy sektor i pokazuje, gdzie płyta jest porysowana albo zaczyna się psuć.') + '</p>' +
      '<div class="row2"><label class="f"><span>' + T('Napęd') + '</span>' + driveSelect('sDrv', drives, tools.sDrive, T('Brak napędu')) + '</label>' +
      '<div class="f"><span>' + T('Prędkość') + '</span><div class="seg"><button data-slow="0" class="' + (!tools.slow ? 'on' : '') + '">' + T('Szybko') + '</button><button data-slow="1" class="' + (tools.slow ? 'on' : '') + '">' + T('Wolno i dokładniej') + '</button></div></div></div>' +
      '<div class="scanbox"><div class="smap" id="sMap">' + scanCells() + '</div><div class="sside" id="sSide">' + scanSide() + '</div></div>' +
      '<div class="act">' + (scanBusy ? '<button class="btn danger" id="sStop">' + ic('x') + T('Przerwij') + '</button>' : '<button class="btn pri" id="sGo"' + (tools.sDrive ? '' : ' disabled') + '>' + ic('scan') + T('Sprawdź płytę') + '</button>') + '</div></div>';
    if (!tools.rDrive || !drives.some((d) => d.letter === tools.rDrive)) tools.rDrive = drives.length ? drives[0].letter : '';
    const rMed = media[tools.rDrive] || {};
    const rAudio = !tools.rSrc && (rMed.tracks || []).length && (rMed.tracks || []).every((t) => !t.data);
    const c4 = '<div class="card"><div class="ch">' + flowOf('salvage') + '<h3>' + T('Ratuj pliki z porysowanej płyty') + '</h3></div><p>' + T('Kopiuje wszystko, co da się odczytać, a nieczytelne fragmenty zastępuje zerami.') + '</p>' +
      '<label class="f"><span>' + T('Skąd') + '</span><div class="path">' + driveSelect('rDrv', drives, tools.rSrc ? '' : tools.rDrive, T('Brak napędu')) + '<button class="btn ic" id="rSrc" title="' + esc(T('Wybierz folder na płycie')) + '">' + ic('folder') + '</button></div></label>' +
      (tools.rSrc ? '<div class="note">' + esc(tools.rSrc) + ' <a href="#" id="rSrcX">' + T('cała płyta') + '</a></div>' : '') +
      pathRow('rOut', tools.rOut, T('Gdzie zapisać')) +
      (rAudio ? '<div class="note warn">' + T('To płyta audio – zgraj ją w zakładce Zgrywanie CD.') + '</div>' : '') +
      '<div class="act"><div class="seg"><button data-deep="0" class="' + (!tools.deep ? 'on' : '') + '">' + T('Szybko') + '</button><button data-deep="1" class="' + (tools.deep ? 'on' : '') + '">' + T('Więcej prób') + '</button></div><button class="btn pri" id="rGo"' + ((tools.rSrc || tools.rDrive) && tools.rOut && !rAudio ? '' : ' disabled') + '>' + ic('rescue') + T('Ratuj pliki') + '</button></div></div>';
    v.innerHTML = '<div class="cards tools"><div class="stack">' + c3 + c2 + '</div><div class="stack">' + c4 + c1 + '</div></div>';
    const sd = $('#sDrv'); if (sd) sd.onchange = () => { tools.sDrive = sd.value; scanSt.map = null; scanSt.res = null; renderTools(); };
    $$('[data-slow]').forEach((b) => { b.onclick = () => { tools.slow = b.dataset.slow === '1'; renderTools(); }; });
    $$('[data-deep]').forEach((b) => { b.onclick = () => { tools.deep = b.dataset.deep === '1'; renderTools(); }; });
    const sg = $('#sGo'); if (sg) sg.onclick = async () => {
      scanSt.drive = tools.sDrive; scanSt.map = new Array(scanSt.cells).fill(-1); scanSt.res = null; scanSt.p = 0;
      scanSt.job = await startJob({ type: 'scan', title: T('Test powierzchni ({d}:)', { d: tools.sDrive }), drive: tools.sDrive, cells: scanSt.cells, speed: tools.slow ? 1400 : 0 });
      renderTools();
    };
    const ss = $('#sStop'); if (ss) ss.onclick = () => D.jobCancel(scanSt.job);
    const rd = $('#rDrv'); if (rd) rd.onchange = () => { tools.rDrive = rd.value; tools.rSrc = ''; refreshMedia(tools.rDrive, renderTools); };
    $('#rSrc').onclick = async () => { const d = await D.pick({ dir: true, defaultPath: tools.rDrive ? tools.rDrive + ':\\' : undefined }); if (d) { tools.rSrc = d; renderTools(); } };
    const rx = $('#rSrcX'); if (rx) rx.onclick = (e) => { e.preventDefault(); tools.rSrc = ''; renderTools(); };
    $('#rOut').onclick = async () => { const d = await D.pick({ dir: true, defaultPath: tools.rOut || undefined }); if (d) { tools.rOut = d; renderTools(); } };
    $('#rGo').onclick = () => {
      const src = tools.rSrc || tools.rDrive + ':\\';
      const name = (tools.rSrc ? tools.rSrc.split(/[\\/]/).filter(Boolean).pop() : '') || T('Płyta {d}', { d: tools.rDrive });
      const out = tools.rOut.replace(/[\\/]+$/, '') + '\\' + name.replace(/[\\/:*?"<>|]+/g, ' ').trim() + ' – ' + T('odzyskane');
      startJob({ type: 'salvage', title: T('Ratowanie plików ({d})', { d: src }), src, out, retries: tools.deep ? 6 : 2 });
    };
    const td = $('#tDrv'); if (td) td.onchange = () => { tools.drive = td.value; refreshMedia(tools.drive, renderTools); };
    $$('[data-full]').forEach((b) => { b.onclick = () => { tools.full = b.dataset.full === '1'; renderTools(); }; });
    $('#tErase').onclick = async () => {
      const ok = await dialog({ title: T('Wyczyścić płytę?'), text: T('Wszystko na płycie w napędzie {d}: zostanie usunięte.', { d: tools.drive }), ok: T('Wyczyść'), cancel: T('Anuluj') });
      if (ok) startJob({ type: 'erase', title: T('Czyszczenie płyty ({d}:)', { d: tools.drive }), drive: tools.drive, full: tools.full });
    };
    $$('[data-ej]').forEach((b) => { b.onclick = async () => { await D.tray(b.dataset.ej, true); media[b.dataset.ej] = { media: { present: false } }; renderTools(); }; });
    $$('[data-cl]').forEach((b) => { b.onclick = async () => { await D.tray(b.dataset.cl, false); setTimeout(() => refreshMedia(b.dataset.cl, renderTools), 4000); }; });
    $('#tRef').onclick = async () => { await loadDrives(true); renderTools(); for (const d of drives) await loadInfo(d.letter); renderTools(); };
    for (const d of drives) if (!media[d.letter]) loadInfo(d.letter).then(() => { if (tab === 'tools') renderTools(); });
  }
  function scanCells() {
    const m = scanSt.drive === tools.sDrive && scanSt.map ? scanSt.map : null;
    const filled = m ? Math.floor(scanSt.p * scanSt.cells) : 0;
    let h = '';
    for (let i = 0; i < scanSt.cells; i++) { const v = m ? (m[i] >= 0 ? m[i] : i < filled ? 0 : -1) : -1; h += '<i class="c' + (v < 0 ? 'e' : v) + '"></i>'; }
    return h;
  }
  function scanSide() {
    const leg = '<div class="leg"><span><i class="c0"></i>' + T('dobre') + '</span><span><i class="c1"></i>' + T('słabe') + '</span><span><i class="c2"></i>' + T('nieczytelne') + '</span></div>';
    const r = scanSt.drive === tools.sDrive ? scanSt.res : null;
    const j = scanSt.job && jobs.get(scanSt.job);
    if (j && scanSt.drive === tools.sDrive && /queued|running/.test(j.state)) {
      const inf = j.info || {};
      return '<b class="big">' + Math.round((j.p || 0) * 100) + '%</b><div>' + T('Nieczytelne sektory: {n}', { n: num.format(inf.bad || 0) }) + '</div><div>' + T('Słabe sektory: {n}', { n: num.format(inf.slow || 0) }) + '</div>' + leg;
    }
    if (!r) return '<div class="muted">' + T('Włóż płytę i kliknij „Sprawdź płytę”. Test trwa tyle, co odczyt całej płyty.') + '</div>' + leg;
    const verdict = r.bad > 0 ? ['bad', T('Płyta jest uszkodzona'), T('Części danych nie da się odczytać. Użyj „Ratuj pliki”.')]
      : r.slow > 0 ? ['warn', T('Płyta zaczyna się psuć'), T('Niektóre miejsca czytają się z trudem. Zrób kopię.')]
        : ['ok', T('Płyta jest w dobrym stanie'), T('Wszystkie sektory odczytały się bez problemu.')];
    const mins = Math.floor(r.secs / 60), sec = Math.round(r.secs % 60);
    return '<b class="verdict ' + verdict[0] + '">' + verdict[1] + '</b><div class="muted">' + verdict[2] + '</div><div>' + T('Nieczytelne sektory: {n}', { n: num.format(r.bad) }) + '</div><div>' + T('Słabe sektory: {n}', { n: num.format(r.slow) }) + '</div><div class="muted">' + T('Sektory: {n} · czas {t}', { n: num.format(r.sectors), t: mins + ':' + String(sec).padStart(2, '0') }) + '</div>' + leg;
  }
  function scanUpdate() {
    if (tab !== 'tools') return;
    const m = $('#sMap'), sd = $('#sSide'); if (!m || !sd) return;
    m.innerHTML = scanCells(); sd.innerHTML = scanSide();
  }

  /* ====================== odtwarzacz (podgląd utworów) ====================== */
  const player = { el: null, item: null, list: null, idx: -1 };
  async function play(item, list) {
    if (!player.el) { player.el = new Audio(); player.el.onended = () => step(1); player.el.ontimeupdate = () => renderPlayer(true); player.el.onpause = player.el.onplay = () => renderPlayer(); }
    player.item = item; player.list = list || [item]; player.idx = player.list.indexOf(item);
    let url = null;
    if (desktop) { const r = await D.playable(item.path); url = r && r.url; }
    else if (item.file) url = URL.createObjectURL(item.file);
    if (!url) { toast(T('Tego pliku nie da się odtworzyć.')); return; }
    player.el.src = url; player.el.currentTime = item.seg ? item.seg.start : 0;
    try { await player.el.play(); } catch (e) { toast(T('Tego pliku nie da się odtworzyć.')); }
    renderPlayer();
  }
  function step(d) { const l = player.list || []; const i = player.idx + d; if (i >= 0 && i < l.length) play(l[i], l); else { stopPlay(); } }
  function stopPlay() { if (player.el) { player.el.pause(); player.el.removeAttribute('src'); } player.item = null; renderPlayer(); }
  function renderPlayer(timeOnly) {
    let b = $('#player');
    if (!player.item) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'player'; $('#app').insertBefore(b, $('#queue')); timeOnly = false; }
    const a = player.el, it = player.item;
    const start = it.seg ? it.seg.start : 0, len = it.dur || (a.duration || 0);
    const cur = Math.max(0, (a.currentTime || 0) - start);
    if (it.seg && it.seg.end && a.currentTime >= it.seg.end) { step(1); return; }
    if (timeOnly && $('#plT')) { $('#plT').textContent = fmtDur(cur) + ' / ' + fmtDur(len); $('#plS').value = len ? (cur / len) * 1000 : 0; return; }
    const title = it.title || (it.tags && it.tags.title) || it.name || base(it.path);
    const artist = it.artist || (it.tags && it.tags.artist) || '';
    b.innerHTML = '<button class="btn ic" id="plPrev" title="' + esc(T('Poprzedni')) + '">' + ic('prev') + '</button><button class="btn ic pri" id="plPlay">' + ic(a.paused ? 'play' : 'pause') + '</button><button class="btn ic" id="plNext" title="' + esc(T('Następny')) + '">' + ic('next') + '</button>' +
      '<div class="plI"><b>' + esc(title) + '</b><span>' + esc(artist) + '</span></div><input type="range" id="plS" min="0" max="1000" value="' + (len ? (cur / len) * 1000 : 0) + '"><span class="note" id="plT">' + fmtDur(cur) + ' / ' + fmtDur(len) + '</span><button class="btn ic ghost" id="plX" title="' + esc(T('Zamknij odtwarzacz')) + '">' + ic('x') + '</button>';
    $('#plPlay').onclick = () => { if (a.paused) a.play(); else a.pause(); };
    $('#plPrev').onclick = () => step(-1); $('#plNext').onclick = () => step(1); $('#plX').onclick = stopPlay;
    $('#plS').oninput = (e) => { a.currentTime = start + (e.target.value / 1000) * len; };
  }
  const playBtn = (key) => '<button class="mini" data-play="' + key + '" title="' + esc(T('Odtwórz')) + '">' + ic('play') + '</button>';

  /* ====================== zakładka: Tagi (edytor tagów) ====================== */
  const TAGK = [['title', T('Tytuł')], ['artist', T('Wykonawca')], ['album', T('Album')], ['track', '#'], ['date', T('Rok')], ['genre', T('Gatunek')]];
  let tagFiles = []; // {path, name, dur, tags(oryginał), edit{}, sel, cover:'keep'|'remove'|ścieżka, coverData}
  const tg = { pattern: '{n} - {artist} - {title}', rename: false, renamePattern: '{n} {artist} - {title}' };
  const tval = (f, k) => (f.edit[k] != null ? f.edit[k] : (f.tags[k] || (k === 'album_artist' ? f.tags.album_artist || '' : '')));
  const dirty = (f) => Object.keys(f.edit).some((k) => (f.edit[k] || '') !== (f.tags[k] || '')) || f.cover !== 'keep' || !!f.renameTo;
  async function addTags(list) {
    const items = await D.loadAudio(list);
    const have = new Set(tagFiles.map((f) => f.path));
    const fresh = items.filter((x) => x.ok && !x.seg && !have.has(x.path));
    if (!fresh.length) { toast(T('Nie znaleziono plików audio.')); return; }
    tagFiles = tagFiles.concat(fresh.map((x) => ({ path: x.path, name: x.name, dur: x.dur, tags: x.tags || {}, edit: {}, sel: false, cover: 'keep', hasCover: !!x.cover })));
    renderTags();
  }
  const titleCase = (s) => String(s || '').toLocaleLowerCase(LANG).replace(/(^|[\s(\[\-–"„])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase(LANG));
  function fromName(f) {
    const stem = f.name.replace(/\.[^.]+$/, '');
    const keys = []; const rx = tg.pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\\{(\w+)\\\}/g, (m, k) => { keys.push(k); return k === 'n' ? '(\\d+)' : '(.+?)'; });
    const m = new RegExp('^' + rx + '$').exec(stem); if (!m) return false;
    keys.forEach((k, i) => { const v = m[i + 1].trim(); if (k === 'n') f.edit.track = String(parseInt(v, 10)); else f.edit[k] = v; });
    return true;
  }
  function renderTags() {
    const v = $('#view'); if (tab !== 'tags') return;
    dropTarget = addTags;
    const sel = tagFiles.filter((f) => f.sel); const tgt = sel.length ? sel : tagFiles;
    const changed = tagFiles.filter(dirty).length;
    const head = '<div class="ph"><h2>' + T('Edytor tagów') + '</h2><button class="btn" id="tgAdd">' + ic('add') + T('Dodaj pliki') + '</button><button class="btn" id="tgDir">' + ic('folder') + T('Dodaj folder') + '</button><button class="btn ghost" id="tgClr"' + (tagFiles.length ? '' : ' disabled') + '>' + ic('trash') + T('Wyczyść') + '</button></div>';
    const main = tagFiles.length ? '<div class="pb"><table class="list tags"><thead><tr><th class="c"><input type="checkbox" id="tgAll"' + (tagFiles.length && tagFiles.every((f) => f.sel) ? ' checked' : '') + '></th><th></th>' + TAGK.map((k) => '<th>' + esc(k[1]) + '</th>').join('') + '<th class="r">' + T('Czas') + '</th></tr></thead><tbody>' +
      tagFiles.map((f, i) => '<tr class="' + (dirty(f) ? 'chg' : '') + '"><td class="c"><input type="checkbox" data-tsel="' + i + '"' + (f.sel ? ' checked' : '') + '></td><td class="x" style="width:28px">' + playBtn('t' + i) + '</td>' + TAGK.map((k) => '<td' + (k[0] === 'track' || k[0] === 'date' ? ' style="width:64px"' : '') + '><input type="text" data-tk="' + k[0] + '" data-ti="' + i + '" value="' + esc(tval(f, k[0])) + '" title="' + esc(f.name) + '"></td>').join('') + '<td class="r">' + fmtDur(f.dur) + '</td></tr>').join('') + '</tbody></table></div><div class="pf"><span class="note">' + T('Pliki: {n} · {t}', { n: tagFiles.length, t: fmtDur(tagFiles.reduce((a, f) => a + (f.dur || 0), 0)) }) + '</span>' + (changed ? '<span class="note warn">' + T('Niezapisane zmiany: {n}', { n: changed }) + '</span>' : '') + '</div>'
      : emptyState(T('Przeciągnij tutaj pliki muzyczne'), T('Popraw tytuły, wykonawców, albumy i okładki w wielu plikach naraz. Działa z MP3, FLAC, M4A, OGG, Opus i WMA.'), '<button class="btn pri" id="tgAdd2">' + ic('add') + T('Dodaj pliki') + '</button><button class="btn" id="tgDir2">' + ic('folder') + T('Dodaj folder') + '</button>');
    const one = sel.length === 1 ? sel[0] : null;
    const common = (k) => { const vals = new Set(tgt.map((f) => tval(f, k))); return vals.size === 1 ? [...vals][0] : ''; };
    const many = (k) => new Set(tgt.map((f) => tval(f, k))).size > 1;
    const fld = (k, label) => '<label class="f"><span>' + esc(label) + '</span><input type="text" data-bulk="' + k + '" value="' + esc(common(k)) + '" placeholder="' + (many(k) ? esc(T('(różne)')) : '') + '"></label>';
    const coverBox = '<div class="row" style="align-items:center"><div class="cover" id="tgCov" style="width:96px;height:96px" title="' + esc(T('Wybierz okładkę')) + '">' + (tagFiles.coverPreview ? '<img src="' + tagFiles.coverPreview + '" alt="">' : ic('image')) + '</div><div style="display:flex;flex-direction:column;gap:6px"><button class="btn" id="tgCovPick">' + ic('image') + T('Z pliku…') + '</button><button class="btn" id="tgCovNet">' + ic('search') + T('Znajdź w internecie') + '</button><button class="btn ghost" id="tgCovDel">' + ic('trash') + T('Usuń okładkę') + '</button></div></div>';
    const side = '<div class="opts"><div class="sec">' + (sel.length ? T('Zaznaczone pliki: {n}', { n: sel.length }) : T('Wszystkie pliki')) + '</div>' +
      fld('artist', T('Wykonawca')) + fld('album_artist', T('Wykonawca albumu')) + fld('album', T('Album')) + '<div class="row">' + fld('date', T('Rok')) + fld('genre', T('Gatunek')) + '</div>' +
      '<div class="note">' + T('Wpisz wartość, żeby ustawić ją we wszystkich zaznaczonych plikach.') + '</div>' +
      '<div class="sec">' + T('Okładka') + '</div>' + coverBox +
      '<div class="sec">' + T('Szybkie poprawki') + '</div>' +
      '<label class="f"><span>' + T('Tagi z nazwy pliku') + '</span><div class="path"><select id="tgPat" style="flex:1">' + ['{n} - {artist} - {title}', '{artist} - {title}', '{n} {title}', '{n} - {title}', '{n}. {title}', '{title}'].map((p) => '<option' + (p === tg.pattern ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select><button class="btn" id="tgFromName">' + T('Uzupełnij') + '</button></div></label>' +
      '<div class="row" style="flex-wrap:wrap"><button class="btn" id="tgNum">' + T('Numeruj po kolei') + '</button><button class="btn" id="tgCase">' + T('Wielkie Litery W Tytułach') + '</button></div>' +
      chk('tgRen', tg.rename, T('Zmień nazwy plików według tagów'), T('Na przykład „01 Wykonawca - Tytuł.mp3”.')) + '</div>' +
      '<div class="go"><button class="btn pri big" id="tgSave"' + (changed || tg.rename ? '' : ' disabled') + '>' + ic('check') + T('Zapisz zmiany') + '</button></div>';
    v.innerHTML = '<div class="split"><section class="pane">' + head + main + '</section><aside class="side">' + side + '</aside></div>';
    const pickAdd = async () => { const f = await D.pick({ kind: 'audio', multi: true }); if (f) addTags(f); };
    const pickDir = async () => { const f = await D.pick({ folder: true }); if (f) addTags(f); };
    [$('#tgAdd'), $('#tgAdd2')].forEach((b) => { if (b) b.onclick = pickAdd; });
    [$('#tgDir'), $('#tgDir2')].forEach((b) => { if (b) b.onclick = pickDir; });
    $('#tgClr').onclick = async () => { if (tagFiles.some(dirty) && !(await dialog({ title: T('Odrzucić niezapisane zmiany?'), ok: T('Odrzuć'), cancel: T('Anuluj') }))) return; tagFiles = []; renderTags(); };
    const all = $('#tgAll'); if (all) all.onchange = () => { tagFiles.forEach((f) => { f.sel = all.checked; }); loadCoverPreview(); };
    $$('[data-tsel]').forEach((e) => { e.onchange = () => { tagFiles[+e.dataset.tsel].sel = e.checked; loadCoverPreview(); }; });
    $$('[data-tk]').forEach((e) => { e.oninput = () => { tagFiles[+e.dataset.ti].edit[e.dataset.tk] = e.value; }; e.onchange = () => renderTags(); });
    $$('[data-bulk]').forEach((e) => { e.onchange = () => { tgt.forEach((f) => { f.edit[e.dataset.bulk] = e.value; }); renderTags(); }; });
    $$('[data-play]').forEach((b) => { b.onclick = () => { const f = tagFiles[+b.dataset.play.slice(1)]; play(Object.assign({}, f, { tags: Object.assign({}, f.tags, f.edit) }), tagFiles); }; });
    const setCover = (file, data) => { tgt.forEach((f) => { f.cover = file; }); tagFiles.coverPreview = data; renderTags(); };
    $('#tgCov').onclick = $('#tgCovPick').onclick = async () => { const f = await D.pick({ kind: 'image' }); if (f && f[0]) setCover(f[0], await D.imageData(f[0])); };
    $('#tgCovNet').onclick = async () => {
      const al = common('album'), ar = common('artist') || common('album_artist');
      if (!al) { toast(T('Najpierw wpisz album.')); return; }
      toast(T('Szukam okładki…'));
      const r = await D.findCover(ar, al);
      if (r) setCover(r.file, r.data); else toast(T('Nie znaleziono okładki.'));
    };
    $('#tgCovDel').onclick = () => setCover('remove', '');
    $('#tgPat').onchange = (e) => { tg.pattern = e.target.value; };
    $('#tgFromName').onclick = () => { let ok = 0; tgt.forEach((f) => { if (fromName(f)) ok++; }); toast(T('Uzupełniono: {n} z {m}', { n: ok, m: tgt.length })); renderTags(); };
    $('#tgNum').onclick = () => { tgt.forEach((f, i) => { f.edit.track = String(i + 1); }); renderTags(); };
    $('#tgCase').onclick = () => { tgt.forEach((f) => { f.edit.title = titleCase(tval(f, 'title')); }); renderTags(); };
    $('#tgRen').onchange = (e) => { tg.rename = e.target.checked; renderTags(); };
    $('#tgSave').onclick = () => {
      const list = tagFiles.filter((f) => dirty(f) || tg.rename);
      if (!list.length) return;
      if (player.item && list.some((f) => f.path === player.item.path)) stopPlay();
      const files = list.map((f) => {
        const t = {}; for (const k of Object.keys(f.edit)) if ((f.edit[k] || '') !== (f.tags[k] || '')) t[k] = f.edit[k];
        const all2 = Object.assign({}, f.tags, f.edit);
        const rename = tg.rename ? ((all2.track ? String(parseInt(all2.track, 10) || '').padStart(2, '0') + ' ' : '') + [all2.artist, all2.title].filter(Boolean).join(' - ')).trim() : '';
        return { path: f.path, tags: t, cover: f.cover, rename: rename || '' };
      });
      startJob({ type: 'tags', title: T('Zapis tagów (pliki: {n})', { n: files.length }), files });
    };
  }
  async function loadCoverPreview() {
    const sel = tagFiles.filter((f) => f.sel); const f = (sel.length ? sel : tagFiles)[0];
    tagFiles.coverPreview = '';
    if (f && f.cover !== 'keep' && f.cover !== 'remove') tagFiles.coverPreview = await D.imageData(f.cover);
    else if (f && f.cover === 'keep' && f.hasCover) tagFiles.coverPreview = await D.coverOf(f.path);
    renderTags();
  }

  /* ====================== zakładka: Nadruki (płyty, naklejki, okładki) ====================== */
  const FONTS = ['Segoe UI', 'Arial Black', 'Georgia', 'Impact', 'Trebuchet MS', 'Courier New', 'Comic Sans MS', 'Times New Roman'];
  const des = Object.assign({ kind: 'disc', title: '', artist: '', sub: '', tracks: '', bg: '#0d1526', fg: '#ffffff', acc: '#f08a24', font: 'Segoe UI', tsize: 9, zoom: 1, ix: 0, iy: 0, dim: 30, curved: true, showTracks: true, outer: 118, inner: 23, sOuter: 117, sInner: 41, page: 'cd', guides: true, offX: 0, offY: 0, y1: 76, y2: 221 }, store.get('design', {}), { img: '' });
  if (cover.title && !des.title) { des.title = cover.title; des.artist = cover.artist; des.tracks = cover.tracks; }
  const saveDes = () => { const o = Object.assign({}, des); delete o.img; store.set('design', o); };
  const KINDS = [['disc', T('Nadruk na płytę'), 'disc'], ['sticker', T('Naklejka na płytę'), 'image'], ['cdcase', T('Okładka CD'), 'iso'], ['dvdcase', T('Okładka DVD'), 'copy']];
  const sx = (s) => esc(s);
  const trackLines = () => des.tracks.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => { const p = l.split('\t'); return { t: p[0], d: p[1] || '' }; });
  function imgLayer(x, y, w, h, clip) {
    if (!des.img) return '';
    const z = Math.max(1, +des.zoom || 1), W = w * z, H = h * z;
    const X = x - (W - w) / 2 + (+des.ix || 0) * w / 100, Y = y - (H - h) / 2 + (+des.iy || 0) * h / 100;
    return '<image href="' + des.img + '" x="' + X.toFixed(2) + '" y="' + Y.toFixed(2) + '" width="' + W.toFixed(2) + '" height="' + H.toFixed(2) + '" preserveAspectRatio="xMidYMid slice"' + (clip ? ' clip-path="url(#' + clip + ')"' : '') + '/>' +
      (des.dim > 0 ? '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#000" opacity="' + (des.dim / 100).toFixed(2) + '"' + (clip ? ' clip-path="url(#' + clip + ')"' : '') + '/>' : '');
  }
  const txt = (x, y, size, s, o) => '<text x="' + x + '" y="' + y + '" font-family="' + sx(des.font) + '" font-size="' + size + '" fill="' + (o && o.fill || des.fg) + '" text-anchor="' + (o && o.anchor || 'middle') + '"' + (o && o.weight ? ' font-weight="' + o.weight + '"' : '') + (o && o.extra || '') + '>' + sx(s) + '</text>';
  // płyta: środek w (0,0), jednostki mm
  function discSvg(D, hole, id, guides) {
    const R = D / 2, h = hole / 2, ts = +des.tsize || 9;
    let body = '<defs><clipPath id="c' + id + '"><circle r="' + R + '"/></clipPath><mask id="m' + id + '"><circle r="' + R + '" fill="#fff"/><circle r="' + h + '" fill="#000"/></mask>' +
      '<path id="top' + id + '" d="M ' + (-(R - ts * 1.2)) + ' 0 A ' + (R - ts * 1.2) + ' ' + (R - ts * 1.2) + ' 0 0 1 ' + (R - ts * 1.2) + ' 0"/>' +
      '<path id="bot' + id + '" d="M ' + (-(R - ts * 0.55)) + ' 0 A ' + (R - ts * 0.55) + ' ' + (R - ts * 0.55) + ' 0 0 0 ' + (R - ts * 0.55) + ' 0"/></defs>';
    body += '<g mask="url(#m' + id + ')"><rect x="' + (-R) + '" y="' + (-R) + '" width="' + D + '" height="' + D + '" fill="' + des.bg + '" clip-path="url(#c' + id + ')"/>' + imgLayer(-R, -R, D, D, 'c' + id);
    if (des.curved) {
      body += '<text font-family="' + sx(des.font) + '" font-size="' + ts + '" font-weight="700" fill="' + des.fg + '" text-anchor="middle"><textPath href="#top' + id + '" startOffset="50%">' + sx(des.title) + '</textPath></text>';
      body += '<text font-family="' + sx(des.font) + '" font-size="' + (ts * 0.6).toFixed(2) + '" fill="' + des.acc + '" text-anchor="middle"><textPath href="#bot' + id + '" startOffset="50%">' + sx(des.artist) + '</textPath></text>';
    } else {
      body += txt(0, -R * 0.52, ts, des.title, { weight: 700 }) + txt(0, -R * 0.52 + ts * 0.85, ts * 0.6, des.artist, { fill: des.acc });
    }
    if (des.sub) body += txt(0, -h - 4, ts * 0.45, des.sub, { fill: des.fg, extra: ' opacity=".85"' });
    const tl = trackLines();
    if (des.showTracks && tl.length) {
      const fs2 = Math.min(3, Math.max(1.8, 30 / tl.length));
      const two = tl.length > 9; const col = two ? Math.ceil(tl.length / 2) : tl.length;
      const y0 = h + 5;
      tl.forEach((l, i) => {
        const c = two ? (i < col ? -1 : 1) : 0; const r = two ? i % col : i;
        const x = two ? c * (R * 0.42) : 0;
        body += txt(x, y0 + r * fs2 * 1.25, fs2, (i + 1) + '. ' + l.t, { fill: des.fg, extra: ' opacity=".9"' });
      });
    }
    body += '</g>';
    if (guides) body += '<circle r="' + R + '" fill="none" stroke="#999" stroke-width=".2" stroke-dasharray="1 1"/><circle r="' + h + '" fill="none" stroke="#999" stroke-width=".2" stroke-dasharray="1 1"/>';
    return body;
  }
  function cdFront(x, y, id) {
    const S = 120, ts = +des.tsize || 9;
    return '<g transform="translate(' + x + ' ' + y + ')"><defs><clipPath id="f' + id + '"><rect width="' + S + '" height="' + S + '"/></clipPath><linearGradient id="g' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></linearGradient></defs>' +
      '<rect width="' + S + '" height="' + S + '" fill="' + des.bg + '"/>' + imgLayer(0, 0, S, S, 'f' + id) + (des.img ? '<rect width="' + S + '" height="' + S + '" fill="url(#g' + id + ')"/>' : '') +
      txt(8, S - 14, ts, des.title, { anchor: 'start', weight: 700 }) + txt(8, S - 6.5, ts * 0.6, des.artist, { anchor: 'start', fill: des.acc }) + '</g>';
  }
  function tracksBlock(x, y, w, h, size) {
    const tl = trackLines(); if (!tl.length) return '';
    const fs2 = size || Math.min(3.6, Math.max(2.2, (h - 4) / (tl.length * 1.35)));
    return tl.map((l, i) => txt(x, y + i * fs2 * 1.35, fs2, (i + 1) + '. ' + l.t, { anchor: 'start' }) + (l.d ? txt(x + w, y + i * fs2 * 1.35, fs2, l.d, { anchor: 'end', extra: ' opacity=".75"' }) : '')).join('');
  }
  function cdBack(x, y, id) {
    const W = 151, H = 118, sp = 6.5, ts = +des.tsize || 9;
    const spine = (sx0, rot) => '<g transform="translate(' + (sx0 + sp / 2) + ' ' + H / 2 + ') rotate(' + rot + ')">' + txt(0, 1.1, 3.2, [des.artist, des.title].filter(Boolean).join(' – '), { weight: 700 }) + '</g>';
    return '<g transform="translate(' + x + ' ' + y + ')"><defs><clipPath id="b' + id + '"><rect width="' + W + '" height="' + H + '"/></clipPath></defs><rect width="' + W + '" height="' + H + '" fill="' + des.bg + '"/>' + (des.img ? '<g opacity=".35">' + imgLayer(0, 0, W, H, 'b' + id) + '</g>' : '') +
      spine(0, 90) + spine(W - sp, -90) + '<line x1="' + sp + '" y1="0" x2="' + sp + '" y2="' + H + '" stroke="#999" stroke-width=".2"/><line x1="' + (W - sp) + '" y1="0" x2="' + (W - sp) + '" y2="' + H + '" stroke="#999" stroke-width=".2"/>' +
      txt(sp + 8, 14, ts * 0.75, des.title, { anchor: 'start', weight: 700 }) + txt(sp + 8, 20, ts * 0.5, des.artist, { anchor: 'start', fill: des.acc }) +
      tracksBlock(sp + 8, 29, W - 2 * sp - 16, H - 36) + '</g>';
  }
  function dvdCase(x, y, id) {
    const W = 273, H = 183, back = 129, sp = 14, ts = +des.tsize || 9;
    return '<g transform="translate(' + x + ' ' + y + ')"><defs><clipPath id="d' + id + '"><rect x="' + (back + sp) + '" width="' + (W - back - sp) + '" height="' + H + '"/></clipPath><clipPath id="e' + id + '"><rect width="' + back + '" height="' + H + '"/></clipPath></defs>' +
      '<rect width="' + W + '" height="' + H + '" fill="' + des.bg + '"/>' + imgLayer(back + sp, 0, W - back - sp, H, 'd' + id) + (des.img ? '<g opacity=".3">' + imgLayer(0, 0, back, H, 'e' + id) + '</g>' : '') +
      txt(back + sp + 10, H - 22, ts * 1.4, des.title, { anchor: 'start', weight: 700 }) + txt(back + sp + 10, H - 11, ts * 0.8, des.artist, { anchor: 'start', fill: des.acc }) +
      '<g transform="translate(' + (back + sp / 2) + ' ' + H / 2 + ') rotate(90)">' + txt(0, 1.6, 5, [des.title, des.artist].filter(Boolean).join(' – '), { weight: 700 }) + '</g>' +
      '<line x1="' + back + '" y1="0" x2="' + back + '" y2="' + H + '" stroke="#999" stroke-width=".2"/><line x1="' + (back + sp) + '" y1="0" x2="' + (back + sp) + '" y2="' + H + '" stroke="#999" stroke-width=".2"/>' +
      txt(12, 18, ts * 0.8, des.title, { anchor: 'start', weight: 700 }) + txt(12, 25, ts * 0.5, des.sub || des.artist, { anchor: 'start', fill: des.acc }) + tracksBlock(12, 35, back - 24, H - 45) + '</g>';
  }
  /* cała strona do druku: [szerokość, wysokość] w mm i zawartość SVG */
  function designPage(forPrint) {
    const k = des.kind, ox = +des.offX || 0, oy = +des.offY || 0;
    if (k === 'disc') {
      if (des.page === 'cd' || !forPrint) { const P = Math.max(120, des.outer + 2); return [P, P, '<g transform="translate(' + (P / 2 + ox) + ' ' + (P / 2 + oy) + ')">' + discSvg(+des.outer, +des.inner, 'p', !forPrint) + '</g>']; }
      return [210, 297, '<g transform="translate(' + (105 + ox) + ' ' + (148.5 + oy) + ')">' + discSvg(+des.outer, +des.inner, 'p', true) + '</g>'];
    }
    if (k === 'sticker') {
      if (!forPrint) { const P = +des.sOuter + 4; return [P, P, '<g transform="translate(' + P / 2 + ' ' + P / 2 + ')">' + discSvg(+des.sOuter, +des.sInner, 'p', true) + '</g>']; }
      return [210, 297, [des.y1, des.y2].map((yy, i) => '<g transform="translate(' + (105 + ox) + ' ' + (+yy + oy) + ')">' + discSvg(+des.sOuter, +des.sInner, 's' + i, des.guides) + '</g>').join('')];
    }
    if (k === 'cdcase') return forPrint ? [210, 297, cdFront(45, 12, 'a') + cdBack(29.5, 150, 'b')] : [151, 252, cdFront(15.5, 0, 'a') + cdBack(0, 132, 'b')];
    return forPrint ? [297, 210, dvdCase(12, 13.5, 'a')] : [273, 183, dvdCase(0, 0, 'a')];
  }
  const svgOf = (w, h, inner, sizeMm) => '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ' + w + ' ' + h + '"' + (sizeMm ? ' width="' + w + 'mm" height="' + h + 'mm"' : '') + '>' + inner + '</svg>';
  function designHtml() {
    const [w, h, inner] = designPage(true);
    return '<!doctype html><html><head><meta charset="utf-8"><style>@page{size:' + w + 'mm ' + h + 'mm;margin:0}html,body{margin:0;padding:0}svg{display:block}</style></head><body>' + svgOf(w, h, inner, true) + '</body></html>';
  }
  async function designPng() {
    const [w, h, inner] = designPage(false);
    const px = (mm) => Math.round(mm / 25.4 * 300);
    const svg = svgOf(w, h, inner, false).replace('<svg ', '<svg width="' + px(w) + '" height="' + px(h) + '" ');
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const im = new Image(); await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = url; });
    const c = document.createElement('canvas'); c.width = px(w); c.height = px(h); c.getContext('2d').drawImage(im, 0, 0); URL.revokeObjectURL(url);
    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    await saveBlob(blob, (des.title || 'nadruk').replace(/[\\/:*?"<>|]+/g, ' ') + '.png');
  }
  function webPrint(html) {
    const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;left:-9999px';
    document.body.appendChild(f); f.srcdoc = html;
    f.onload = () => { setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { /* ignoruj */ } setTimeout(() => f.remove(), 60000); }, 300); };
  }
  function renderDesign() {
    const v = $('#view'); if (tab !== 'design') return;
    dropTarget = async (list) => { const f = list[0]; if (!f) return; if (desktop) { if (/\.(jpe?g|png|webp|gif|bmp)$/i.test(f)) { des.img = await D.imageData(f); renderDesign(); } } else if (/^image\//.test(f.type)) { const r = new FileReader(); r.onload = () => { des.img = r.result; renderDesign(); }; r.readAsDataURL(f); } };
    const [w, h, inner] = designPage(false);
    const k = des.kind;
    const head = '<div class="ph"><div class="seg" style="flex:1 1 auto">' + KINDS.map((x) => '<button data-kind="' + x[0] + '" class="' + (k === x[0] ? 'on' : '') + '">' + ic(x[2]) + '<span>' + esc(x[1]) + '</span></button>').join('') + '</div></div>';
    const prev = '<div class="pb" style="display:flex;align-items:center;justify-content:center;padding:14px;background:repeating-conic-gradient(var(--card2) 0 25%,var(--card) 0 50%) 0 0/16px 16px"><div id="dPrev" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center">' + svgOf(w, h, inner, false).replace('<svg ', '<svg style="max-width:100%;max-height:100%;width:auto;height:100%;filter:drop-shadow(0 4px 14px rgba(0,0,0,.35))" ') + '</div></div>';
    const hint = { disc: T('Do drukarek z tacką na płyty (np. Epson, Canon). W oknie drukowania wybierz tackę CD/DVD.'), sticker: T('Arkusz A4 z dwiema naklejkami na płyty. Wydrukuj najpierw na zwykłej kartce i przyłóż do arkusza.'), cdcase: T('Przód i tył do pudełka CD na jednej kartce A4, z liniami grzbietów.'), dvdcase: T('Okładka do pudełka DVD na kartce A4 w poziomie: tył, grzbiet i przód.') }[k];
    const col = (id, val, label) => '<label class="f" style="flex:none;width:auto"><span>' + esc(label) + '</span><input type="color" id="' + id + '" value="' + val + '" style="width:46px;height:32px;padding:2px;border:1px solid var(--line);border-radius:8px;background:var(--card2)"></label>';
    const rng = (id, val, min, max, step, label) => '<label class="f"><span>' + esc(label) + '</span><input type="range" id="' + id + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" style="accent-color:var(--acc)"></label>';
    const num2 = (id, val, label, step) => '<label class="f"><span>' + esc(label) + '</span><input type="number" id="' + id + '" value="' + val + '" step="' + (step || 0.5) + '"></label>';
    let size = '';
    if (k === 'disc') size = '<div class="sec">' + T('Wymiary i drukarka') + '</div><div class="row">' + num2('dOuter', des.outer, T('Średnica (mm)')) + num2('dInner', des.inner, T('Otwór (mm)')) + '</div>' +
      '<label class="f"><span>' + T('Strona') + '</span><select id="dPage"><option value="cd"' + (des.page === 'cd' ? ' selected' : '') + '>' + T('Tacka CD/DVD w drukarce (120 × 120 mm)') + '</option><option value="a4"' + (des.page === 'a4' ? ' selected' : '') + '>' + T('Kartka A4 (do wycięcia)') + '</option></select></label>';
    else if (k === 'sticker') size = '<div class="sec">' + T('Arkusz naklejek') + '</div><div class="row">' + num2('dSOuter', des.sOuter, T('Średnica (mm)')) + num2('dSInner', des.sInner, T('Otwór (mm)')) + '</div><div class="row">' + num2('dY1', des.y1, T('Środek 1. naklejki od góry (mm)')) + num2('dY2', des.y2, T('Środek 2. naklejki od góry (mm)')) + '</div>' + chk('dGuides', des.guides, T('Linie cięcia'));
    const calib = (k === 'disc' || k === 'sticker') ? '<div class="row">' + num2('dOffX', des.offX, T('Przesunięcie w poziomie (mm)')) + num2('dOffY', des.offY, T('Przesunięcie w pionie (mm)')) + '</div><div class="note">' + T('Jeśli nadruk wychodzi przesunięty, popraw te wartości i wydrukuj ponownie.') + '</div>' : '';
    const opts = '<div class="note">' + esc(hint) + '</div>' +
      '<div class="sec">' + T('Treść') + '</div>' +
      '<label class="f"><span>' + T('Tytuł') + '</span><input type="text" id="dTitle" value="' + esc(des.title) + '"></label>' +
      '<label class="f"><span>' + T('Wykonawca') + '</span><input type="text" id="dArtist" value="' + esc(des.artist) + '"></label>' +
      '<label class="f"><span>' + T('Dodatkowy napis (np. data, opis)') + '</span><input type="text" id="dSub" value="' + esc(des.sub) + '"></label>' +
      '<label class="f"><span>' + T('Utwory (jeden w wierszu)') + '</span><textarea id="dTracks" style="min-height:70px">' + esc(des.tracks) + '</textarea></label>' +
      (desktop ? '<div class="row" style="flex-wrap:wrap"><button class="btn" id="dFromRip"' + (ripDisc.tracks.length ? '' : ' disabled') + '>' + T('Weź z płyty CD') + '</button><button class="btn" id="dFromAudio"' + (audioFiles.length ? '' : ' disabled') + '>' + T('Weź z listy Audio CD') + '</button></div>' : '') +
      '<div class="sec">' + T('Wygląd') + '</div>' +
      '<div class="row"><button class="btn" id="dImg">' + ic('image') + (des.img ? T('Zmień zdjęcie') : T('Dodaj zdjęcie')) + '</button>' + (des.img ? '<button class="btn ghost ic" id="dImgX" title="' + esc(T('Usuń zdjęcie')) + '">' + ic('trash') + '</button>' : '') + '</div>' +
      (des.img ? rng('dZoom', des.zoom, 1, 3, 0.05, T('Powiększenie zdjęcia')) + '<div class="row">' + rng('dIx', des.ix, -50, 50, 1, T('Zdjęcie w poziomie')) + rng('dIy', des.iy, -50, 50, 1, T('Zdjęcie w pionie')) + '</div>' + rng('dDim', des.dim, 0, 80, 5, T('Przyciemnienie zdjęcia')) : '') +
      '<div class="row" style="align-items:flex-end">' + col('dBg', des.bg, T('Tło')) + col('dFg', des.fg, T('Tekst')) + col('dAcc', des.acc, T('Akcent')) + '<label class="f"><span>' + T('Czcionka') + '</span><select id="dFont">' + FONTS.map((f) => '<option' + (f === des.font ? ' selected' : '') + ' style="font-family:\'' + f + '\'">' + f + '</option>').join('') + '</select></label></div>' +
      rng('dTs', des.tsize, 4, 16, 0.5, T('Wielkość tytułu')) +
      ((k === 'disc' || k === 'sticker') ? chk('dCurved', des.curved, T('Napisy po łuku płyty')) + chk('dShowT', des.showTracks, T('Lista utworów na płycie')) : '') +
      size + calib;
    const goBtns = '<div class="row"><button class="btn pri" id="dPrint" style="flex:1">' + ic('print') + T('Drukuj') + '</button>' + (desktop ? '<button class="btn" id="dPdf" title="PDF">' + ic('dl') + 'PDF</button>' : '') + '<button class="btn" id="dPng" title="PNG 300 dpi">' + ic('image') + 'PNG</button></div>';
    v.innerHTML = '<div class="split"><section class="pane">' + head + prev + '</section><aside class="side"><div class="opts">' + opts + '</div><div class="go">' + goBtns + '</div></aside></div>';
    const upd = () => { saveDes(); const [w2, h2, in2] = designPage(false); const p = $('#dPrev'); if (p) p.innerHTML = svgOf(w2, h2, in2, false).replace('<svg ', '<svg style="max-width:100%;max-height:100%;width:auto;height:100%;filter:drop-shadow(0 4px 14px rgba(0,0,0,.35))" '); };
    $$('[data-kind]').forEach((b) => { b.onclick = () => { des.kind = b.dataset.kind; saveDes(); renderDesign(); }; });
    const bindV = (id, key, numeric, full) => { const e = $(id); if (!e) return; e.oninput = () => { des[key] = numeric ? (parseFloat(e.value) || 0) : e.value; if (full) { saveDes(); renderDesign(); } else upd(); }; };
    bindV('#dTitle', 'title'); bindV('#dArtist', 'artist'); bindV('#dSub', 'sub'); bindV('#dTracks', 'tracks');
    bindV('#dZoom', 'zoom', true); bindV('#dIx', 'ix', true); bindV('#dIy', 'iy', true); bindV('#dDim', 'dim', true); bindV('#dTs', 'tsize', true);
    bindV('#dBg', 'bg'); bindV('#dFg', 'fg'); bindV('#dAcc', 'acc'); bindV('#dFont', 'font');
    bindV('#dOuter', 'outer', true); bindV('#dInner', 'inner', true); bindV('#dSOuter', 'sOuter', true); bindV('#dSInner', 'sInner', true); bindV('#dY1', 'y1', true); bindV('#dY2', 'y2', true); bindV('#dOffX', 'offX', true); bindV('#dOffY', 'offY', true);
    const pg = $('#dPage'); if (pg) pg.onchange = () => { des.page = pg.value; saveDes(); };
    const cb = (id, key) => { const e = $(id); if (e) e.onchange = () => { des[key] = e.checked; upd(); }; };
    cb('#dCurved', 'curved'); cb('#dShowT', 'showTracks'); cb('#dGuides', 'guides');
    $('#dImg').onclick = async () => {
      if (desktop) { const f = await D.pick({ kind: 'image' }); if (f && f[0]) { des.img = await D.imageData(f[0]); renderDesign(); } }
      else { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.onchange = () => { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { des.img = r.result; renderDesign(); }; r.readAsDataURL(f); }; inp.click(); }
    };
    const ix = $('#dImgX'); if (ix) ix.onclick = () => { des.img = ''; renderDesign(); };
    const fr = $('#dFromRip'); if (fr) fr.onclick = () => { const A = ripDisc.album; des.title = A.album; des.artist = A.artist; des.tracks = ripDisc.tracks.map((t) => (t.title || T('Ścieżka {n}', { n: t.n })) + '\t' + fmtDur((t.end - t.lba) / 75)).join('\n'); if (ripDisc.coverData) des.img = ripDisc.coverData; saveDes(); renderDesign(); };
    const fa = $('#dFromAudio'); if (fa) fa.onclick = () => { des.tracks = audioFiles.map((x) => ((x.tags && x.tags.title) ? (x.tags.artist ? x.tags.artist + ' – ' : '') + x.tags.title : x.name.replace(/\.[^.]+$/, '')) + '\t' + fmtDur(x.dur)).join('\n'); saveDes(); renderDesign(); };
    $('#dPrint').onclick = () => { if (desktop) D.print(designHtml()); else if (android) A.print(designHtml(), des.title || NAME); else webPrint(designHtml()); };
    const pd = $('#dPdf'); if (pd) pd.onclick = async () => { const f = await D.pick({ save: true, kind: 'pdf', name: (des.title || 'nadruk').replace(/[\\/:*?"<>|]+/g, ' ') + '.pdf' }); if (f) { const r = await D.savePdf(designHtml(), f); if (r) D.showItem(r); else toast(T('Wystąpił błąd.')); } };
    $('#dPng').onclick = () => designPng().catch(() => toast(T('Wystąpił błąd.')));
  }

  /* ====================== przeglądarka: funkcje tylko w Windows ====================== */
  function winOnly() {
    const feats = [T('Zgrywanie płyt CD do MP3, FLAC i innych'), T('Nazwy utworów z CD-Text i MusicBrainz'), T('Sprawdzanie zgrania w AccurateRip'), T('Płyty z danymi, Audio CD i MP3 do auta'), T('Nagrywanie i tworzenie obrazów ISO'), T('Kopiowanie płyt'), T('Czyszczenie płyt RW'), T('Okładki do pudełek CD'), T('Edytor tagów i odtwarzacz'), T('Test powierzchni płyty'), T('Ratuj pliki z porysowanej płyty'), T('DVD-Video'), T('Pendrive startowy z ISO')];
    return '<div class="winonly"><img src="icon-anim.webp" alt=""><h2>' + T('Ta funkcja działa w programie na Windows') + '</h2><p>' + (android ? T('Telefon nie ma napędu CD/DVD. Zainstaluj darmowy program na komputerze z Windows – zrobi wszystko, co tutaj, i dużo więcej:') : T('Przeglądarka nie ma dostępu do napędu CD/DVD. Pobierz darmowy program na Windows – zrobi wszystko, co tutaj, i dużo więcej:')) + '</p><ul>' + feats.map((f) => '<li>' + esc(f) + '</li>').join('') + '</ul><div class="row"><a class="btn pri" href="' + DOWNLOAD + '" target="_blank" rel="noopener">' + ic('dl') + T('Pobierz dla Windows') + '</a><button class="btn" id="wConv">' + ic('conv') + (android ? T('Konwertuj na telefonie') : T('Konwertuj w przeglądarce')) + '</button></div></div>';
  }
  function bindWinOnly() { dropTarget = null; const b = $('#wConv'); if (b) b.onclick = () => go('conv'); }

  /* ====================== kolejka zadań ====================== */
  const ACT = { validating: () => T('sprawdzam płytę'), formatting: () => T('formatuję płytę'), initializing: () => T('przygotowuję napęd'), calibrating: () => T('kalibruję laser'), writing: () => T('nagrywam'), finalizing: () => T('zamykam płytę'), done: () => T('kończę'), verifying: () => T('sprawdzam'), preparing: () => T('przygotowuję pliki'), converting: () => T('konwertuję'), reading: () => T('czytam płytę'), encoding: () => T('koduję'), erasing: () => T('czyszczę płytę'), loading: () => T('wczytuję konwerter'), 'hash-iso': () => T('liczę sumę obrazu'), scanning: () => T('sprawdzam powierzchnię'), authoring: () => T('układam płytę DVD'), usbformat: () => T('formatuję pendrive'), usbwrite: () => T('zapisuję na pendrive'), splitting: () => T('dzielę duży plik'), imaging: () => T('tworzę obraz płyty'), salvaging: () => T('ratuję pliki') };
  async function startJob(spec) {
    if (!desktop) return;
    const id = await D.jobStart(spec);
    if (!jobs.has(id)) jobs.set(id, { id, type: spec.type, title: spec.title, state: 'queued', p: 0 });
    renderQueue();
    toast(T('Dodano do kolejki zadań.'));
    return id;
  }
  if (desktop) D.onJob(async (o) => {
    const j = Object.assign(jobs.get(o.id) || {}, o);
    jobs.set(o.id, j);
    if (o.warn === 'gapless_unsupported') toast(T('Ten napęd nie nagrywa bez przerw – nagrywam z 2-sekundowymi przerwami.'));
    if (o.type === 'scan' && o.id === scanSt.job) {
      scanSt.p = o.p || 0;
      if (o.scan && o.scan.cells) { scanSt.cells = o.scan.cells; if (!scanSt.map || scanSt.map.length !== o.scan.cells) scanSt.map = new Array(o.scan.cells).fill(-1); }
      if (o.scan && o.scan.cell != null && scanSt.map) scanSt.map[o.scan.cell] = Math.max(scanSt.map[o.scan.cell], o.scan.s);
      if (o.state === 'done' && o.result && o.result.scan) { const r = o.result.scan; scanSt.res = r; scanSt.map = r.map.split('').map(Number); scanSt.p = 1; }
      if (/done|error|cancelled/.test(o.state)) { jobs.set(o.id, Object.assign(jobs.get(o.id) || {}, o)); if (tab === 'tools') renderTools(); } else scanUpdate();
    }
    if (o.trackDone) { ripDisc.ar[o.trackDone.track] = o.trackDone; if (tab === 'rip') renderRip(); }
    if (o.ask === 'next-disc') {
      const ok = await dialog({ title: T('Włóż następną czystą płytę'), text: T('Kopia {i} z {n}. Włóż czystą płytę i kliknij Dalej.', { i: o.i, n: o.n }), ok: T('Dalej'), cancel: T('Zakończ'), anim: true });
      D.jobAnswer(o.id, ok ? 'ok' : 'cancel');
    }
    if (o.ask === 'blank-disc') {
      const ok = await dialog({ title: T('Włóż czystą płytę'), text: T('Płyta została odczytana. Wyjmij ją, włóż czystą płytę i kliknij Dalej.'), ok: T('Dalej'), cancel: T('Anuluj'), anim: true });
      D.jobAnswer(o.id, ok ? 'ok' : 'cancel');
    }
    if (o.state === 'done' || o.state === 'error' || o.state === 'cancelled') {
      j.ended = Date.now();
      if (o.state === 'done') {
        toast(T('Gotowe: {t}', { t: j.title }));
        if (/^burn|^copy|^erase/.test(j.type)) { const L = j.type === 'copyDisc' ? null : burn.drive; if (L) media[L] = null; }
      } else if (o.state === 'error') dialog({ title: T('Nie udało się: {t}', { t: j.title }), text: errText(o.error, o.msg) });
      if (j.type === 'tags' && o.state === 'done' && o.result) {
        const map = new Map((o.result.renamed || []).map((r) => [r.from, r.to]));
        const paths = tagFiles.map((f) => map.get(f.path) || f.path); tagFiles = []; addTags(paths);
        if (o.result.failed && o.result.failed.length) toast(T('Nie zapisano: {f}', { f: o.result.failed.slice(0, 3).join(', ') }));
      }
      if (j.type === 'salvage' && o.state === 'done' && o.result && o.result.salvage) {
        const r = o.result.salvage;
        dialog({ title: r.damaged || r.failed ? T('Odzyskano część plików') : T('Odzyskano wszystkie pliki'), text: T('Pliki: {n}. W całości: {a}. Częściowo: {b}. Nie do odczytu: {c}. Szczegóły są w pliku „Raport odzysku”.', { n: num.format(r.files), a: num.format(r.files - r.damaged - r.failed), b: num.format(r.damaged), c: num.format(r.failed) }), ok: T('OK') });
      }
      if (j.type === 'rip' && o.state === 'done' && o.result && o.result.ar) for (const a of o.result.ar) ripDisc.ar[a.track] = a;
      if (tab === 'burn' || tab === 'tools') { loadInfo(burn.drive).then(() => render()).catch(() => {}); }
      if (tab === 'rip') renderRip();
    }
    renderQueue();
  });
  function jobLine(j) {
    const a = j.a && ACT[j.a] ? ACT[j.a]() : '';
    const inf = j.info && j.info.n ? ' ' + j.info.i + '/' + j.info.n + (j.info.name ? ' · ' + j.info.name : '') : '';
    if (j.state === 'queued') return T('w kolejce');
    if (j.state === 'running') return a + inf;
    if (j.state === 'done') return j.verified === false ? T('gotowe, weryfikacja wykryła różnice') : j.verified ? T('gotowe i sprawdzone') : T('gotowe');
    if (j.state === 'cancelled') return T('przerwano');
    return errText(j.error, j.msg);
  }
  /* instrukcja „Jak to działa”: wspólna dla strony i programu (pakersoft.com/pomoc); otwiera się na temacie bieżącej zakładki */
  function howTo() {
    if ($('#dlg')) return;
    if (!navigator.onLine) { dialog({ title: T('Jak to działa'), text: T('Do obejrzenia instrukcji potrzebny jest internet.') }); return; }
    const g = tab === 'burn' ? (burn.mode === 'video' ? 3 : 2) : ({ conv: 1, iso: 4, tools: 6 })[tab] || 0;
    const u = 'https://pakersoft.com/pomoc/?app=audio-discs&embed=1&g=' + g + '&lang=' + LANG + '&theme=' + (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
    const d = document.createElement('div'); d.id = 'dlg';
    d.innerHTML = '<div class="box guide" role="dialog" aria-label="' + esc(T('Jak to działa')) + '"><div class="gh"><h3>' + T('Jak to działa') + '</h3><button class="btn ic ghost" data-r="0" title="' + esc(T('Zamknij')) + '">' + ic('x') + '</button></div><iframe src="' + esc(u) + '" title="' + esc(T('Jak to działa')) + '"></iframe></div>';
    document.body.appendChild(d);
    const key = (e) => { if (e.key === 'Escape') close(); }, close = () => { d.remove(); document.removeEventListener('keydown', key, true); };
    document.addEventListener('keydown', key, true);
    $('[data-r]', d).onclick = close; $('[data-r]', d).focus();
    d.onmousedown = (e) => { if (e.target === d) close(); };
  }
  function renderQueue() {
    const q = $('#queue'); if (!q) return;
    const all = Array.from(jobs.values()).sort((a, b) => (b.id > a.id ? 1 : -1));
    const run = all.find((j) => j.state === 'running') || all.find((j) => j.state === 'queued');
    const waiting = all.filter((j) => j.state === 'queued').length;
    if (!run) {
      const last = all[0];
      q.innerHTML = '<div class="qi"><div class="qt"><b>' + (last ? esc(last.title) : T('Brak zadań')) + '</b><span>' + (last ? esc(jobLine(last)) : T('Tu zobaczysz postęp zgrywania, konwersji i nagrywania.')) + '</span></div></div>' +
        (last && last.result && last.result.dir ? '<button class="btn" id="qShow">' + ic('folder') + T('Pokaż pliki') + '</button>' : '') +
        (all.length ? '<button class="btn ghost" id="qAll">' + T('Zadania ({n})', { n: all.length }) + '</button>' : '');
    } else {
      const ind = run.state === 'running' && (!run.p || run.p <= 0.001) && /burn|erase|loading|initializing|validating|calibrating|formatting|finalizing/.test(run.a || run.type);
      q.innerHTML = '<div class="qi"><div class="qt"><b>' + esc(run.title) + '</b><span>' + esc(jobLine(run)) + '</span><em>' + (run.state === 'running' && !ind ? pct(run.p) : '') + '</em></div><div class="bar' + (ind ? ' ind' : '') + '"><i style="width:' + ((run.p || 0) * 100).toFixed(1) + '%"></i></div></div>' +
        (waiting ? '<span class="note">' + T('+{n} w kolejce', { n: waiting }) + '</span>' : '') +
        (typeof run.id === 'number' ? '<button class="btn danger" id="qStop">' + ic('x') + T('Przerwij') + '</button>' : '') +
        '<button class="btn ghost" id="qAll">' + T('Zadania ({n})', { n: all.length }) + '</button>';
    }
    q.insertAdjacentHTML('beforeend', '<button class="btn" id="howTo" title="' + esc(T('Jak to działa')) + '">' + ic('help') + '<span>' + T('Jak to działa') + '</span></button>');
    $('#howTo').onclick = howTo;
    const s = $('#qShow'); if (s) s.onclick = () => { const r = all[0].result; D.showItem(r.files && r.files.length === 1 ? r.files[0] : r.dir); };
    const st = $('#qStop'); if (st) st.onclick = async () => {
      const burning = /^burn|^copy|^erase/.test(run.type) && run.state === 'running';
      const ok = await dialog({ title: T('Przerwać zadanie?'), text: burning ? T('Przerwanie nagrywania zniszczy płytę jednorazowego zapisu.') : '', ok: T('Przerwij'), cancel: T('Kontynuuj') });
      if (ok) D.jobCancel(run.id);
    };
    const al = $('#qAll'); if (al) al.onclick = () => { jobsOpen = !jobsOpen; renderJobsPop(); };
    renderJobsPop();
  }
  function renderJobsPop() {
    let p = $('#qpop');
    if (!jobsOpen) { if (p) p.remove(); return; }
    if (!p) { p = document.createElement('div'); p.id = 'qpop'; document.body.appendChild(p); setTimeout(() => document.addEventListener('mousedown', outside, true), 0); }
    const all = Array.from(jobs.values()).sort((a, b) => (b.id > a.id ? 1 : -1));
    const shown = jobsMore ? all : all.slice(0, 3);
    const icon = (j) => j.state === 'done' ? '<span class="st ok">' + ic('check') + '</span>' : j.state === 'error' ? '<span class="st bad">' + ic('warn') + '</span>' : j.state === 'running' ? '<span class="st run">' + ic('play') + '</span>' : j.state === 'cancelled' ? '<span class="st wait">' + ic('x') + '</span>' : '<span class="st wait">' + ic('clock') + '</span>';
    p.innerHTML = shown.map((j) => '<div class="qj">' + icon(j) + '<div class="tx"><b>' + esc(j.title) + '</b><span>' + esc(jobLine(j)) + (j.state === 'running' ? ' · ' + pct(j.p) : '') + '</span></div>' +
      (j.state === 'done' && j.result && j.result.dir ? '<button class="mini" data-show="' + j.id + '" title="' + esc(T('Pokaż pliki')) + '">' + ic('folder') + '</button>' : '') +
      ((j.state === 'queued' || j.state === 'running') && typeof j.id === 'number' ? '<button class="mini" data-stop="' + j.id + '" title="' + esc(T('Przerwij')) + '">' + ic('x') + '</button>' : '') + '</div>').join('') +
      (all.length > 3 ? '<button class="more" id="qMore">' + (jobsMore ? T('Pokaż mniej') : T('Pokaż więcej')) + '</button>' : '');
    $$('[data-show]', p).forEach((b) => { b.onclick = () => { const r = jobs.get(+b.dataset.show).result; D.showItem(r.files && r.files.length === 1 ? r.files[0] : r.dir); }; });
    $$('[data-stop]', p).forEach((b) => { b.onclick = () => D.jobCancel(+b.dataset.stop); });
    const m = $('#qMore', p); if (m) m.onclick = () => { jobsMore = !jobsMore; renderJobsPop(); };
  }
  function outside(e) { const p = $('#qpop'); if (p && !p.contains(e.target) && !(e.target.closest && e.target.closest('#qAll'))) { jobsOpen = false; p.remove(); document.removeEventListener('mousedown', outside, true); } }

  /* ====================== start ====================== */
  render(); renderQueue();
  if (desktop) {
    loadDrives().then(async () => {
      drivesLoading = null;
      if (!rip.drive && drives.length) rip.drive = drives[0].letter;
      render();
      if (tab === 'rip' || drives.length) ripReadDisc(false).catch(() => {});
      const W = writers(); if (W.length) loadInfo(burn.drive && W.some((d) => d.letter === burn.drive) ? burn.drive : W[0].letter).then(() => { if (tab === 'burn' || tab === 'tools') render(); });
    }).catch(() => { drivesLoading = null; render(); });
  }
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && jobsOpen) { jobsOpen = false; renderJobsPop(); } });
  /* Android: przycisk Wstecz zamyka najpierw okna w programie */
  window.PakerBack = () => { const d = $('#dlg'); if (d) { const c = $('[data-r="0"]', d) || $('[data-r="1"]', d); if (c) c.click(); return 'closed'; } if (jobsOpen) { jobsOpen = false; renderJobsPop(); return 'closed'; } const sp = $('#splash'); if (sp && !sp.hidden) return 'closed'; if (tab !== 'conv' && android) { go('conv'); return 'closed'; } return 'none'; };
  /* pierwsze uruchomienie na Androidzie: animowana ikona, potem wybór języka */
  if (android && !store.get('welcomed', false)) {
    const s = document.createElement('div'); s.id = 'splash'; document.body.appendChild(s);
    s.innerHTML = '<img class="anim big" src="icon-anim.webp" alt=""><h1>' + esc(NAME) + '</h1>';
    setTimeout(() => {
      const codes = Object.keys(I.NAMES);
      s.innerHTML = '<img class="anim" src="icon-anim.webp" alt=""><h2>' + T('Wybierz język') + '</h2><div class="langs">' + codes.map((c) => '<button type="button" class="lb' + (c === LANG ? ' sel' : '') + '" data-c="' + c + '">' + I.NAMES[c] + '</button>').join('') + '</div>';
      s.querySelector('.langs').addEventListener('click', (e) => {
        const b = e.target.closest('.lb'); if (!b) return;
        store.set('welcomed', true);
        if (b.dataset.c !== LANG) { try { localStorage.setItem('paker-lang', b.dataset.c); } catch (er) { /* ignoruj */ } location.reload(); } else s.remove();
      });
    }, 1600);
  }
  if (desktop && D.onOpen) D.onOpen((o) => {
    const ps = o.paths || [];
    if (o.action === 'burn') { const f = ps.find((x) => IMG_RE.test(x)); if (f) { isoPath = f; burn.mode = 'iso'; saveBurn(); go('burn'); } else { burn.mode = 'data'; saveBurn(); go('burn'); addData(ps); } }
    else if (o.action === 'audiocd') { burn.mode = 'audio'; saveBurn(); go('burn'); addAudioTo('audio', ps); }
    else { go('conv'); addConv(ps); }
  });
  /* aktualizacja otwartego programu (desktop/praca.js): wracają listy plików, niezapisane tagi, opis płyty, projekt nadruku i zakładka */
  if (desktop) {
    window.pakerZapiszPrace = () => {
      if ($('#dlg') || ripDisc.state === 'reading' || ripDisc.lookup === 'busy') return false;
      const { usbList, usbKind, ...isoRest } = iso;
      return { tab, convFiles, dataItems, audioFiles, mp3Files, videoFiles, isoPath, iso: isoRest, tagFiles, tg, label: burn.label, copies: burn.copies, img: des.img, scan: { ...scanSt, job: 0 }, rip: ripDisc.key && ripDisc.tracks.length ? { key: ripDisc.key, album: ripDisc.album, tracks: ripDisc.tracks, mbid: ripDisc.mbid, rel: ripDisc.rel, coverData: ripDisc.coverData, coverFile: ripDisc.coverFile } : null };
    };
    window.pakerWroc = async (k) => {
      ({ convFiles, dataItems, audioFiles, mp3Files, videoFiles, isoPath, tagFiles } = k); Object.assign(iso, k.iso); Object.assign(tg, k.tg); Object.assign(scanSt, k.scan);
      burn.label = k.label; burn.copies = k.copies; if (k.img) des.img = k.img; go(k.tab);
      if (!k.rip) return; const { key, ...disc } = k.rip; // opis płyty wraca, gdy w napędzie jest ta sama płyta
      for (let i = 0; i < 600; i++) { await new Promise((r) => setTimeout(r, 200)); if (ripDisc.key && ripDisc.state !== 'reading' && ripDisc.lookup && ripDisc.lookup !== 'busy') break; }
      if (ripDisc.key === key) { Object.assign(ripDisc, disc); if (tab === 'rip') render(); }
    };
  }
  void docsDir; void sep;
})();
