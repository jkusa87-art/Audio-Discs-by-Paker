'use strict';
/*
 * Tworzenie płyty DVD-Video (folder VIDEO_TS) z plików MPEG-2 przygotowanych przez ffmpeg (-target dvd).
 * Każdy plik to osobny tytuł, rozdziały co kilka minut, bez menu – płyta sama zaczyna odtwarzanie
 * i przechodzi do kolejnych filmów.
 */
const fs = require('fs');
const path = require('path');

const SECT = 2048;
const VOB_SPLIT = 524272; // sektorów na plik VTS_01_n.VOB (tuż poniżej 1 GB)
const TIMELINE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20, 60, 120, 240]; // w pół-sekundach
const HALFSEC = 45000;

const r2 = (b, o) => (b[o] << 8) | b[o + 1];
const r4 = (b, o) => ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3];
const w1 = (b, o, v) => { b[o] = v & 255; };
const w2 = (b, o, v) => { b[o] = (v >> 8) & 255; b[o + 1] = v & 255; };
const w4 = (b, o, v) => { v = v >>> 0; b[o] = v >>> 24; b[o + 1] = (v >>> 16) & 255; b[o + 2] = (v >>> 8) & 255; b[o + 3] = v & 255; };

function readScr(b, o) {
  // 33-bitowy SCR z nagłówka paczki MPEG-2 (bajty o..o+5)
  const hi = (b[o] >> 3) & 7;
  return hi * 0x40000000 + ((((b[o] & 3) << 28) | (b[o + 1] << 20) | ((b[o + 2] >> 3) << 15) | ((b[o + 2] & 3) << 13) | (b[o + 3] << 5) | (b[o + 4] >> 3)) >>> 0);
}
function writeScr(b, o, scr) {
  const hi = Math.floor(scr / 0x40000000) & 7;
  const lo = scr % 0x40000000;
  b[o] = (b[o] & 0xc4) | (hi << 3) | 4 | ((lo >>> 28) & 3);
  b[o + 1] = (lo >>> 20) & 255;
  b[o + 2] = (((lo >>> 15) & 31) << 3) | 4 | ((lo >>> 13) & 3);
  b[o + 3] = (lo >>> 5) & 255;
  b[o + 4] = ((lo & 31) << 3) | 4 | (b[o + 4] & 3);
}
function readPts(b, o) {
  return ((b[o] >> 1) & 7) * 0x40000000 + (((b[o + 1] << 22) | ((b[o + 2] >> 1) << 15) | (b[o + 3] << 7) | (b[o + 4] >> 1)) >>> 0);
}
function writePts(b, o, pts) {
  const hi = Math.floor(pts / 0x40000000) & 7;
  const lo = pts % 0x40000000;
  b[o] = (b[o] & 0xf0) | (hi << 1) | 1;
  b[o + 1] = (lo >>> 22) & 255;
  b[o + 2] = (((lo >>> 15) & 127) << 1) | 1;
  b[o + 3] = (lo >>> 7) & 255;
  b[o + 4] = ((lo & 127) << 1) | 1;
}
const sysOffs = (b) => (b[14] === 0 && b[15] === 0 && b[16] === 1 && b[17] === 0xbb ? ((b[18] << 8) | b[19]) + 6 : 0);
const isPack = (b) => b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0xba;
const isNav = (b) => b[14] === 0 && b[15] === 0 && b[16] === 1 && b[17] === 0xbb && b[38] === 0 && b[39] === 0 && b[40] === 1 && b[41] === 0xbf &&
  b[1024] === 0 && b[1025] === 0 && b[1026] === 1 && b[1027] === 0xbf;

function shiftTs(b, offs) {
  if (!isPack(b)) return;
  const so = sysOffs(b);
  writeScr(b, 4, readScr(b, 4) + offs);
  const p = 14 + so, id = b[p + 3];
  if (b[p] === 0 && b[p + 1] === 0 && b[p + 2] === 1 && (id === 0xbd || (id >= 0xc0 && id <= 0xef)) && (b[p + 7] & 128)) {
    writePts(b, p + 9, readPts(b, p + 9) + offs);
    if (b[p + 7] & 64) writePts(b, p + 14, readPts(b, p + 14) + offs);
  }
}

function bcdTime(num, ntsc) {
  const denom = ntsc ? 90090 : 90000, frate = ntsc ? 30 : 25, rc = ntsc ? 3 : 1;
  const bcd = (v) => Math.floor(v / 10) * 16 + (v % 10);
  num += Math.floor(denom / (frate * 2)) + 1;
  let sec = Math.floor(num / denom);
  const min = Math.floor(sec / 60);
  const hr = bcd(Math.floor(min / 60)), mi = bcd(min % 60);
  sec = bcd(sec % 60);
  const fr = bcd(Math.floor(((num % denom) * frate) / denom));
  return ((hr << 24) | (mi << 16) | (sec << 8) | fr | (rc << 6)) >>> 0;
}

/* ---------- skanowanie strumienia wideo w poszukiwaniu nagłówków MPEG-2 ---------- */
class VideoScan {
  constructor() { this.z = 0; this.secHist = [-1, -1, -1]; this.pend = null; this.open = 0; }
  resetVobu() { this.firstgop = 1; this.lastref = 0; this.firsttemporal = -1; this.lastadjust = false; }
  closeRef(v, sect) { if (this.lastref && v.refs.length < 3) { v.refs.push(sect); this.lastref = 0; } }
  header(v, code, hb, prevSect) {
    if (code === 0x00) { // obraz
      const type = (hb[1] >> 3) & 7, temporal = (hb[0] << 2) | (hb[1] >> 6);
      this.closeRef(v, prevSect);
      if (this.firsttemporal === -1) this.firsttemporal = temporal;
      this.lastadjust = temporal < this.firsttemporal;
      if (type === 1 || type === 2) this.lastref = 1;
    } else if (code === 0xb3) {
      this.closeRef(v, prevSect);
      v.aspect = hb[3] >> 4;
      v.rate = hb[3] & 15;
      v.w = (hb[0] << 4) | (hb[1] >> 4); v.h = ((hb[1] & 15) << 8) | hb[2];
    } else if (code === 0xb5) {
      const ext = hb[0] & 0xf0;
      if (ext === 0x10 || ext === 0x20) this.closeRef(v, prevSect);
      else if (ext === 0x80) {
        let padj = 1;
        if ((hb[2] & 3) === 3) padj++;
        if (hb[3] & 2) padj++;
        v.numfields += padj;
        if (this.lastadjust && this.firstgop === 2) v.firstIfield += padj;
      }
    } else if (code === 0xb7) {
      v.seqend = true;
    } else if (code === 0xb8) {
      this.closeRef(v, prevSect);
      if (this.firstgop === 1) { this.firstgop = 2; this.firsttemporal = -1; this.lastadjust = false; } else if (this.firstgop === 2) this.firstgop = 0;
    }
  }
  feed(v, b, s, e, sect) {
    for (let i = s; i < e; i++) {
      const c = b[i];
      if (this.pend) {
        this.pend.hb.push(c);
        if (this.pend.hb.length === 4) { this.header(v, this.pend.code, this.pend.hb, this.pend.prev); this.pend = null; }
      } else if (this.z >= 2 && c === 1) {
        this.codeNext = true; this.codePrev = this.secHist[0];
      } else if (this.codeNext) {
        this.codeNext = false;
        if (c === 0x00 || c === 0xb3 || c === 0xb5 || c === 0xb7 || c === 0xb8) {
          if (c === 0xb7) this.header(v, c, [], this.codePrev); else this.pend = { code: c, hb: [], prev: this.codePrev };
        }
      }
      this.z = c === 0 ? this.z + 1 : 0;
      this.secHist[0] = this.secHist[1]; this.secHist[1] = this.secHist[2]; this.secHist[2] = sect;
    }
  }
}

/* ---------- etap 1: przepisanie VOB-ów i zebranie informacji o VOBU ---------- */
async function scanAndWrite(titles, outDir, onProgress, isCancelled) {
  const vobs = [];
  let cursect = 0, fnum = 1, fsect = 0, fd = null;
  const totalBytes = titles.reduce((a, t) => a + fs.statSync(t.file).size, 0) || 1;
  let doneBytes = 0;
  const SPLIT = (titles.split || VOB_SPLIT);
  const openOut = () => { fd = fs.openSync(path.join(outDir, 'VTS_01_' + fnum + '.VOB'), 'w'); fsect = 0; };
  openOut();
  const buf = Buffer.alloc(SECT * 256);
  for (let t = 0; t < titles.length; t++) {
    const vob = { id: t + 1, vobus: [], aud: [], video: { aspect: 0, rate: 0, w: 0, h: 0 } };
    vobs.push(vob);
    const vs = new VideoScan();
    let backoffs = null, lastScr = 0, cur = null, prevVidSect = -1;
    const finishVobu = () => { if (cur) { vs.closeRef(cur, prevVidSect); } };
    const ifd = fs.openSync(titles[t].file, 'r');
    try {
      for (;;) {
        if (isCancelled && isCancelled()) throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
        const n = fs.readSync(ifd, buf, 0, buf.length, null);
        if (n <= 0) break;
        const cnt = Math.floor(n / SECT);
        const out = [];
        for (let k = 0; k < cnt; k++) {
          const b = buf.subarray(k * SECT, (k + 1) * SECT);
          if (isPack(b)) {
            const scr = readScr(b, 4);
            if (backoffs === null) backoffs = scr;
            else if (scr === 0 && lastScr > 0) backoffs -= lastScr;
            lastScr = scr;
          }
          if (backoffs === null) continue;
          shiftTs(b, -backoffs);
          if (isNav(b)) {
            finishVobu();
            cur = { sector: cursect, fsect, fnum, last: cursect, firstpts: -1, firstIfield: 0, numfields: 0, refs: [], hasvideo: false, seqend: false, hdr: Buffer.from(b.subarray(0, 0x26)) };
            vob.vobus.push(cur);
            vs.resetVobu();
          }
          if (!cur) continue;
          cur.last = cursect;
          // znacznik końca programu za wypełnieniem zamieniamy na wypełnienie (jak robią autorzy płyt)
          let i = 14, j = -1;
          while (i <= 2044) {
            if (b[i] === 0 && b[i + 1] === 0 && b[i + 2] === 1) {
              if (b[i + 3] >= 0xbd && b[i + 3] <= 0xef) { j = i; i += 6 + r2(b, i + 4); continue; }
              if (b[i + 3] === 0xb9 && j >= 14 && b[j + 3] === 0xbe) { w2(b, j + 4, r2(b, j + 4) + 4); b.fill(0, i, i + 4); }
            }
            break;
          }
          const so = sysOffs(b), p = 14 + so;
          if (isPack(b) && b[p] === 0 && b[p + 1] === 0 && b[p + 2] === 1) {
            const id = b[p + 3];
            if (id === 0xe0) {
              cur.hasvideo = true;
              const f = p + 9 + b[p + 8], l = p + 6 + r2(b, p + 4);
              vs.feed(Object.assign(cur, {}), b, f, Math.min(l, SECT), cursect);
              if (cur.firstpts === -1 && (b[p + 7] & 128)) cur.firstpts = readPts(b, p + 9);
              Object.assign(vob.video, { aspect: cur.aspect || vob.video.aspect, rate: cur.rate || vob.video.rate, w: cur.w || vob.video.w, h: cur.h || vob.video.h });
              prevVidSect = cursect;
            } else if (id === 0xbd && (b[p + 7] & 128)) {
              const dptr = p + 9 + b[p + 8];
              const sid = b[dptr];
              if ((sid & 0xf8) === 0x80) {
                const pts0 = readPts(b, p + 9), pts1 = pts0 + 2880 * b[dptr + 1];
                const a = vob.aud;
                if (a.length && a[a.length - 1].p1 !== pts0) a[a.length - 1].p1 = pts0;
                a.push({ p0: pts0, p1: pts1, sect: cursect });
              }
            }
          }
          out.push(b);
          cursect++;
          fsect++;
          if (fsect === SPLIT) {
            if (out.length) { fs.writeSync(fd, Buffer.concat(out)); out.length = 0; }
            fs.closeSync(fd); fnum++; openOut();
          }
        }
        if (out.length) fs.writeSync(fd, Buffer.concat(out));
        doneBytes += n;
        if (onProgress) onProgress(doneBytes / totalBytes);
        await new Promise((r) => setImmediate(r));
      }
    } finally { fs.closeSync(ifd); }
    finishVobu();
    if (!vob.vobus.length) throw Object.assign(new Error('no VOBU in ' + titles[t].file), { code: 'dvd_bad_input' });
  }
  fs.closeSync(fd);
  return { vobs, lastFnum: fnum };
}

/* ---------- czasy VOBU, komórki (rozdziały) ---------- */
function timeVobus(vob, ntsc) {
  const fpts = ntsc ? 3003 : 3600;
  let final = -1;
  for (const a of vob.aud) if (a.p1 > final) final = a.p1;
  let align = -1;
  const calc = (base, nf) => {
    const bp = Math.floor((base * 2 - align + Math.floor(fpts / 2)) / fpts);
    if (Math.floor((align + bp * fpts) / 2) !== base) align = base * 2; else nf += bp;
    return Math.floor((align + nf * fpts) / 2);
  };
  const vs = vob.vobus;
  for (let j = 0; j < vs.length; j++) {
    const v = vs[j];
    if (!v.hasvideo || v.firstpts < 0) continue;
    if (align === -1) align = v.firstpts * 2;
    v.vp0 = calc(v.firstpts, -v.firstIfield);
    v.vp1 = calc(v.firstpts, -v.firstIfield + v.numfields);
    v.s0 = v.vp0;
    v.s1 = j + 1 === vs.length && final > v.vp1 ? final : v.vp1;
  }
  for (let j = 0; j < vs.length; j++) {
    const v = vs[j];
    if (v.s0 != null) continue;
    const prev = j ? vs[j - 1].s1 : 0;
    v.s0 = prev; v.s1 = j + 1 < vs.length && vs[j + 1].s0 != null ? vs[j + 1].s0 : Math.max(prev + fpts, final);
  }
}

function findVobu(vs, pts, l, h) {
  if (h < l) return l - 1;
  if (pts < vs[l].s0) return l - 1;
  if (pts >= vs[h].s1) return h + 1;
  while (l < h) { const m = (l + h + 1) >> 1; if (pts < vs[m].s0) h = m - 1; else l = m; }
  return l;
}

function markCells(vob, chapterSecs) {
  const vs = vob.vobus;
  const starts = new Set([0]);
  for (const sec of chapterSecs) {
    const pts = sec * 90000 + vs[0].s0;
    let i = findVobu(vs, pts, 0, vs.length - 1);
    if (i + 1 < vs.length && i >= 0 && Math.abs(pts - vs[i + 1].s0) < Math.abs(pts - vs[i].s0)) i++;
    if (i > 0 && i < vs.length) starts.add(i);
  }
  let cell = 0, first = 0;
  for (let j = 0; j < vs.length; j++) {
    if (starts.has(j)) { cell++; first = j; }
    vs[j].cell = cell; vs[j].vcid = vob.id * 256 + cell; vs[j].firstInCell = first;
  }
  let last = vs.length - 1;
  for (let j = vs.length - 1; j >= 0; j--) { vs[j].lastInCell = last; if (vs[j].firstInCell === j) last = j - 1; }
  vob.numcells = cell;
  if (cell > 255) throw new Error('too many cells');
  vob.cells = [];
  for (let c = 1; c <= cell; c++) {
    const s = vs.findIndex((v) => v.cell === c);
    let e = s; while (e + 1 < vs.length && vs[e + 1].cell === c) e++;
    vob.cells.push({ id: c, s, e });
  }
}

/* ---------- etap 2: uzupełnienie paczek NAV ---------- */
function getsect(vs, cur, to, skip, notfound) {
  if (skip) {
    const l = Math.min(cur, to) + 1, h = Math.max(cur, to) - 1;
    let found = false;
    for (let i = l; i <= h; i++) if (vs[i].hasvideo) { found = true; break; }
    skip = found ? 0x40000000 : 0;
  }
  if (to < 0 || to >= vs.length || vs[to].vcid !== vs[cur].vcid) return (notfound | skip) >>> 0;
  return (Math.abs(vs[to].sector - vs[cur].sector) | (vs[to].hasvideo ? 0x80000000 : 0) | skip) >>> 0;
}
function nextVideo(vs, cur, dir) {
  for (let i = cur + dir; i >= 0 && i < vs.length; i += dir) if (vs[i].hasvideo) return i;
  return -1;
}
function findAud(aud, p0, p1) {
  let l = 0, h = aud.length - 1;
  if (h < l) return -1;
  while (h > l) { const m = (l + h + 1) >> 1; if (p0 < aud[m].p0) h = m - 1; else l = m; }
  if (aud[l].p0 > p1) return -1;
  return aud[l].sect;
}

function fixNav(vobs, outDir, ntsc) {
  const fds = {};
  const fdOf = (n) => fds[n] || (fds[n] = fs.openSync(path.join(outDir, 'VTS_01_' + n + '.VOB'), 'r+'));
  for (const vob of vobs) {
    const vs = vob.vobus, hasAudio = vob.aud.length > 0;
    for (let i = 0; i < vs.length; i++) {
      const v = vs[i];
      const b = Buffer.alloc(SECT);
      v.hdr.copy(b, 0, 0, 0x26);
      w4(b, 0x26, 0x1bf); w2(b, 0x2a, 0x3d4); b[0x2c] = 0;
      w4(b, 0x400, 0x1bf); w2(b, 0x404, 0x3fa); b[0x406] = 1;
      const scr = readScr(b, 4);
      // PCI
      w4(b, 0x2d, v.sector);
      w4(b, 0x39, v.s0);
      w4(b, 0x3d, v.s1);
      if (v.seqend) w4(b, 0x41, v.vp1);
      w4(b, 0x45, bcdTime(v.s0 - vs[v.firstInCell].s0, ntsc));
      // DSI
      w4(b, 0x407, scr);
      w4(b, 0x40b, v.sector);
      if (v.refs.length) for (let j = 0; j < 3; j++) w4(b, 0x413 + j * 4, v.refs[Math.min(j, v.refs.length - 1)] - v.sector);
      w2(b, 0x41f, v.vcid >> 8);
      b[0x422] = v.vcid & 255;
      w4(b, 0x423, r4(b, 0x45));
      w4(b, 0x433, vs[0].s0);
      w4(b, 0x437, vs[vs.length - 1].s1);
      w4(b, 0x4f1, getsect(vs, i, nextVideo(vs, i, 1), 0, 0xbfffffff));
      w4(b, 0x541, getsect(vs, i, i + 1, 0, 0x3fffffff));
      w4(b, 0x545, getsect(vs, i, i - 1, 0, 0x3fffffff));
      w4(b, 0x595, getsect(vs, i, nextVideo(vs, i, -1), 0, 0xbfffffff));
      if (hasAudio) {
        let s = findAud(vob.aud, v.s0, v.s1);
        if (s >= 0) {
          s -= v.sector;
          if (s > 0x1fff || s < -0x1fff) s = 0;
          if (s < 0) s = -s | 0x8000;
        } else s = 0x3fff;
        w2(b, 0x599, s);
      }
      w4(b, 0x40f, v.last - v.sector);
      let vff = i, vrew = i;
      for (let j = 0; j < 19; j++) {
        const nff = findVobu(vs, v.s0 + TIMELINE[j] * HALFSEC, v.firstInCell, v.lastInCell);
        const nrew = findVobu(vs, v.s0 - TIMELINE[j] * HALFSEC, v.firstInCell, v.lastInCell);
        w4(b, 0x53d - j * 4, getsect(vs, i, nff, j >= 15 && nff > vff + 1, 0x3fffffff));
        w4(b, 0x549 + j * 4, getsect(vs, i, nrew, j >= 15 && nrew < vrew - 1, 0x3fffffff));
        vff = nff; vrew = nrew;
      }
      fs.writeSync(fdOf(v.fnum), b, 0, SECT, v.fsect * SECT);
    }
  }
  for (const k of Object.keys(fds)) fs.closeSync(fds[k]);
}

/* ---------- pliki IFO ---------- */
class Buf {
  constructor() { this.b = Buffer.alloc(SECT); }
  need(n) { if (n > this.b.length) { const nb = Buffer.alloc(Math.ceil(n / SECT) * SECT); this.b.copy(nb); this.b = nb; } }
  w1(o, v) { this.need(o + 1); w1(this.b, o, v); }
  w2(o, v) { this.need(o + 2); w2(this.b, o, v); }
  w4(o, v) { this.need(o + 4); w4(this.b, o, v); }
  sectors(len) { const n = Math.max(1, Math.ceil(len / SECT)); this.need(n * SECT); return this.b.subarray(0, n * SECT); }
}

function cellSpan(vob, c) { const vs = vob.vobus; return vs[c.e].s1 - vs[c.s].s0; }

function avInfo(b, o, A) {
  w2(b, o, 0x4000 | (A.ntsc ? 0 : 0x1000) | (A.wide ? 0xc00 : 0x300));
  b[o + 3] = 1; // jedna ścieżka dźwiękowa
  b[o + 4] = 0; // AC-3
  b[o + 5] = (3 << 6) | (A.channels - 1); // DRC, 48 kHz
}

function buildVtsIfo(vobs, A) {
  const n = vobs.length;
  // VTS_PTT_SRPT
  const ptt = new Buf();
  ptt.w2(0, n);
  let p = 8 + n * 4;
  vobs.forEach((vob, j) => {
    ptt.w4(8 + j * 4, p);
    for (let c = 1; c <= vob.numcells; c++) { ptt.w1(p + 1, j + 1); ptt.w1(p + 3, c); p += 4; }
  });
  ptt.w4(4, p - 1);
  const pttB = ptt.sectors(p);
  // VTS_PGCI
  const pg = new Buf();
  pg.w2(0, n);
  let len = n * 8 + 8;
  vobs.forEach((vob, i) => {
    pg.w1(8 + i * 8, 0x80 | (i + 1));
    pg.w4(8 + i * 8 + 4, len);
    const base = len;
    const span = vob.cells.reduce((a, c) => a + cellSpan(vob, c), 0);
    pg.need(base + 0x1000);
    const b = pg.b;
    b[base + 2] = vob.numcells; b[base + 3] = vob.numcells;
    w4(b, base + 4, bcdTime(span, A.ntsc));
    if (vob.aud.length) b[base + 12] = 0x80;
    for (let k = 0; k < 16; k++) w4(b, base + 164 + k * 4, 0x108080);
    let d = 0xec;
    // tabela poleceń: brak poleceń wstępnych, polecenie końcowe – następny tytuł albo koniec
    const cmd = base + d;
    w2(b, cmd, 0); w2(b, cmd + 2, 1); w2(b, cmd + 4, 0); w2(b, cmd + 6, 8 + 8 - 1);
    if (i + 1 < n) Buffer.from([0x30, 0x03, 0, 0, 0, i + 2, 0, 0]).copy(b, cmd + 8); // JumpVTS_TT kolejny tytuł
    else Buffer.from([0x30, 0x01, 0, 0, 0, 0, 0, 0]).copy(b, cmd + 8); // Exit
    w2(b, base + 228, d);
    d += 16;
    w2(b, base + 230, d);
    for (let c = 1; c <= vob.numcells; c++) b[base + d++] = c;
    d += d & 1;
    w2(b, base + 232, d);
    vob.cells.forEach((c, k) => {
      const vs = vob.vobus;
      b[base + d] = k === 0 ? 2 : 8;
      w4(b, base + d + 4, bcdTime(cellSpan(vob, c), A.ntsc));
      w4(b, base + d + 8, vs[c.s].sector);
      w4(b, base + d + 16, vs[c.e].sector);
      w4(b, base + d + 20, vs[c.e].last);
      d += 24;
    });
    w2(b, base + 234, d);
    vob.cells.forEach((c) => { b[base + d + 1] = vob.id; b[base + d + 3] = c.id; d += 4; });
    len += d;
  });
  pg.w4(4, len - 1);
  const pgB = pg.sectors(len);
  // VTS_TMAPT
  const tm = new Buf();
  const secunit = (ns) => (ns ? Math.ceil(ns / 2040) : 1);
  const durSec = (vob) => Math.floor((vob.cells.reduce((a, c) => a + cellSpan(vob, c), 0) - 1) / (A.ntsc ? 90090 : 90000));
  const blk = vobs.map((vob) => { const v = durSec(vob); return Math.floor(v / secunit(v)) * 4 + 4; });
  const tmSize = blk.reduce((a, x) => a + x, 0) + n * 4 + 8;
  tm.w2(0, n); tm.w4(4, tmSize - 1);
  let mb = 8 + 4 * n;
  vobs.forEach((vob, i) => { tm.w4(8 + i * 4, mb); mb += blk[i]; });
  let tp = 8 + 4 * n;
  vobs.forEach((vob) => {
    let num = durSec(vob); const units = secunit(num); num = Math.floor(num / units);
    tm.w1(tp, units); tm.w2(tp + 2, num); tp += 4;
    const vs = vob.vobus, den = A.ntsc ? 90090 : 90000;
    const at = (pts) => { // VOBU w danym czasie tytułu
      let acc = 0;
      for (const c of vob.cells) { const sp = cellSpan(vob, c); if (pts < sp) return vs[findVobu(vs, pts + vs[c.s].s0, c.s, vs.length - 1)]; acc += sp; pts -= sp; }
      return null;
    };
    let v1 = at(units * den);
    for (let j = 0; j < num; j++) {
      const v2 = at((j + 2) * units * den);
      tm.w4(tp, v1.sector);
      if (!v2 || v1.vcid !== v2.vcid) tm.b[tp] |= 0x80;
      tp += 4; v1 = v2;
    }
  });
  const tmB = tm.sectors(tmSize);
  // VTS_C_ADT
  const ca = new Buf();
  let cp = 8;
  for (const vob of vobs) for (const c of vob.cells) {
    ca.w2(cp, vob.id); ca.w1(cp + 2, c.id); ca.w4(cp + 4, vob.vobus[c.s].sector); ca.w4(cp + 8, vob.vobus[c.e].last); cp += 12;
  }
  ca.w2(0, n); ca.w4(4, cp - 1);
  const caB = ca.sectors(cp);
  // VTS_VOBU_ADMAP
  const all = []; for (const vob of vobs) for (const v of vob.vobus) all.push(v.sector);
  const va = new Buf();
  va.w4(0, all.length * 4 + 3);
  all.forEach((s, i) => va.w4(4 + i * 4, s));
  const vaB = va.sectors(4 + all.length * 4);
  // nagłówek VTSI_MAT
  const h = Buffer.alloc(SECT);
  h.write('DVDVIDEO-VTS', 0, 'ascii');
  h[33] = 0x11;
  w4(h, 128, 0x7ff);
  let ns = 1;
  w4(h, 0xc8, ns); ns += pttB.length / SECT;
  w4(h, 0xcc, ns); ns += pgB.length / SECT;
  w4(h, 0xd4, ns); ns += tmB.length / SECT;
  w4(h, 0xe0, ns); ns += caB.length / SECT;
  w4(h, 0xe4, ns); ns += vaB.length / SECT;
  w4(h, 28, ns - 1);
  w4(h, 0xc4, ns);
  const lastVobSect = vobs[vobs.length - 1].vobus[vobs[vobs.length - 1].vobus.length - 1].last + 1;
  let next = ns + lastVobSect + (ns - 1);
  if (next < 15) next = 15;
  w4(h, 12, next);
  avInfo(h, 0x200, A);
  return Buffer.concat([h, pttB, pgB, tmB, caB, vaB]);
}

function buildVmgIfo(vobs, vtsIfo, A, vtsSectors) {
  const n = vobs.length;
  const h = Buffer.alloc(SECT);
  h.write('DVDVIDEO-VMG', 0, 'ascii');
  h[0x21] = 0x11; h[0x27] = 1; h[0x29] = 1; h[0x2a] = 1;
  w2(h, 0x3e, 1);
  h.write('PAKER', 0x40, 'ascii');
  h[0x86] = 4;
  // TT_SRPT
  const tt = new Buf();
  let p = 8;
  vobs.forEach((vob, k) => { tt.w1(p, 0x3c); tt.w1(p + 1, 1); tt.w2(p + 2, vob.numcells); tt.w1(p + 6, 1); tt.w1(p + 7, k + 1); p += 12; });
  tt.w2(0, n); tt.w4(4, p - 1);
  let ns = 1;
  w4(h, 0xc4, ns);
  const ttLen = Math.max(1, Math.ceil(p / SECT));
  ns += ttLen;
  w4(h, 0xd0, ns);
  ns += Math.ceil((8 + 0x30c) / SECT);
  w4(h, 0x1c, ns - 1);
  let vtsStart = ns * 2;
  if (vtsStart < 32) vtsStart = 32;
  w4(h, 0xc, vtsStart - 1);
  for (let k = 0; k < n; k++) w4(tt.b, 8 + k * 12 + 8, vtsStart);
  // FP_PGC: przejdź do tytułu 1
  h[0x407] = (A.ntsc ? 3 : 1) << 6;
  h[0x4e5] = 0xec;
  Buffer.from([0x30, 0x02, 0, 0, 0, 1, 0, 0]).copy(h, 0x4f4);
  h[0x4ed] = 1;
  w2(h, 0x4f2, 7 + 8);
  w2(h, 0x82, 0x4ec + 15);
  // VMG_VTS_ATRT
  const at = Buffer.alloc(Math.ceil((8 + 0x30c) / SECT) * SECT);
  w2(at, 0, 1); w4(at, 4, 0x30c + 8 - 1); w4(at, 8, 12);
  w4(at, 12, 0x307);
  vtsIfo.copy(at, 12 + 4, 0x22, 0x26);
  vtsIfo.copy(at, 12 + 8, 0x100, 0x400);
  return Buffer.concat([h, tt.sectors(p), at]);
}

/*
 * titles: [{ file: 'a.mpg', chapters: [sekundy] }], outDir: folder, w którym powstanie VIDEO_TS
 * A: { ntsc, wide, channels }
 */
async function authorDvd(titles, outDir, A, onProgress, isCancelled) {
  const vdir = path.join(outDir, 'VIDEO_TS');
  fs.mkdirSync(vdir, { recursive: true });
  fs.mkdirSync(path.join(outDir, 'AUDIO_TS'), { recursive: true });
  for (const f of fs.readdirSync(vdir)) if (/\.(VOB|IFO|BUP)$/i.test(f)) fs.unlinkSync(path.join(vdir, f));
  titles.split = A.split;
  const { vobs } = await scanAndWrite(titles, vdir, (p) => onProgress && onProgress(p * 0.92), isCancelled);
  vobs.forEach((vob, i) => { timeVobus(vob, A.ntsc); markCells(vob, titles[i].chapters || []); });
  fixNav(vobs, vdir, A.ntsc);
  if (onProgress) onProgress(0.97);
  const vts = buildVtsIfo(vobs, A);
  fs.writeFileSync(path.join(vdir, 'VTS_01_0.IFO'), vts);
  fs.writeFileSync(path.join(vdir, 'VTS_01_0.BUP'), vts);
  const vmg = buildVmgIfo(vobs, vts, A);
  fs.writeFileSync(path.join(vdir, 'VIDEO_TS.IFO'), vmg);
  fs.writeFileSync(path.join(vdir, 'VIDEO_TS.BUP'), vmg);
  if (onProgress) onProgress(1);
  return { titles: vobs.length, chapters: vobs.map((v) => v.numcells), dir: vdir };
}

module.exports = { authorDvd, bcdTime, readScr, readPts };
