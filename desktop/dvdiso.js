'use strict';
/*
 * Obraz ISO płyty DVD-Video: ISO 9660 + UDF 1.02 (tzw. most), z plikami VIDEO_TS ułożonymi
 * w kolejności i pod adresami, których wymagają odtwarzacze DVD.
 */
const fs = require('fs');
const path = require('path');

const S = 2048;
const PART = 257; // początek partycji UDF

function crc16(b, s, e) {
  let c = 0;
  for (let i = s; i < e; i++) {
    c ^= b[i] << 8;
    for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c;
}
function tag(b, o, id, loc, len) {
  b.writeUInt16LE(id, o); b.writeUInt16LE(2, o + 2); b.writeUInt16LE(1, o + 6);
  b.writeUInt16LE(len - 16, o + 10); b.writeUInt32LE(loc, o + 12);
  b.writeUInt16LE(crc16(b, o + 16, o + len), o + 8);
  let sum = 0; for (let i = 0; i < 16; i++) if (i !== 4) sum += b[o + i];
  b[o + 4] = sum & 255;
}
function charspec(b, o) { b[o] = 0; b.write('OSTA Compressed Unicode', o + 1, 'ascii'); }
function dstring(b, o, len, s) { const n = Math.min(s.length, len - 2); if (!n) return; b[o] = 8; b.write(s.slice(0, n), o + 1, 'latin1'); b[o + len - 1] = n + 1; }
function regid(b, o, id, suffix) { b.write(id, o + 1, 'ascii'); if (suffix) Buffer.from(suffix).copy(b, o + 24); }
const UDF_SUF = [0x02, 0x01, 0, 0];
function udfTime(b, o, d) {
  const tz = -d.getTimezoneOffset();
  b.writeUInt16LE(0x1000 | (tz & 0xfff), o);
  b.writeUInt16LE(d.getFullYear(), o + 2);
  b[o + 4] = d.getMonth() + 1; b[o + 5] = d.getDate(); b[o + 6] = d.getHours(); b[o + 7] = d.getMinutes(); b[o + 8] = d.getSeconds();
}
function both16(b, o, v) { b.writeUInt16LE(v, o); b.writeUInt16BE(v, o + 2); }
function both32(b, o, v) { b.writeUInt32LE(v, o); b.writeUInt32BE(v, o + 4); }
function isoDate7(b, o, d) {
  b[o] = d.getFullYear() - 1900; b[o + 1] = d.getMonth() + 1; b[o + 2] = d.getDate(); b[o + 3] = d.getHours(); b[o + 4] = d.getMinutes(); b[o + 5] = d.getSeconds();
  b[o + 6] = (-d.getTimezoneOffset() / 15) & 255;
}
function isoDate17(b, o, d) {
  const p = (n, w) => String(n).padStart(w, '0');
  b.write(p(d.getFullYear(), 4) + p(d.getMonth() + 1, 2) + p(d.getDate(), 2) + p(d.getHours(), 2) + p(d.getMinutes(), 2) + p(d.getSeconds(), 2) + '00', o, 'ascii');
  b[o + 16] = (-d.getTimezoneOffset() / 15) & 255;
}
function dirRec(b, o, name, loc, size, isDir, d) {
  const nl = name.length, len = 33 + nl + (nl % 2 === 0 ? 1 : 0);
  b[o] = len; both32(b, o + 2, loc); both32(b, o + 10, size); isoDate7(b, o + 18, d);
  b[o + 25] = isDir ? 2 : 0; both16(b, o + 28, 1); b[o + 32] = nl;
  if (typeof name === 'string') b.write(name, o + 33, 'ascii'); else Buffer.from(name).copy(b, o + 33);
  return len;
}

/*
 * srcDir: folder zawierający VIDEO_TS (i ewentualnie AUDIO_TS). Zwraca liczbę sektorów obrazu.
 */
async function makeDvdIso(srcDir, isoPath, label, onProgress, isCancelled) {
  const vdir = path.join(srcDir, 'VIDEO_TS');
  const now = new Date();
  label = (label || 'DVD_VIDEO').toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 32) || 'DVD_VIDEO';
  const names = fs.readdirSync(vdir).filter((f) => /^(VIDEO_TS\.(IFO|BUP|VOB)|VTS_\d\d_\d\.(IFO|BUP|VOB))$/i.test(f)).map((f) => f.toUpperCase());
  const size = (f) => fs.statSync(path.join(vdir, f)).size;
  // kolejność: VIDEO_TS.IFO, VIDEO_TS.VOB, VIDEO_TS.BUP, potem dla każdego VTS: IFO, VOB-y menu, VOB-y tytułów, BUP
  const order = [];
  const add = (f) => { if (names.includes(f)) order.push(f); };
  add('VIDEO_TS.IFO'); add('VIDEO_TS.VOB'); add('VIDEO_TS.BUP');
  const vtsNums = [...new Set(names.filter((f) => f.startsWith('VTS_')).map((f) => f.slice(4, 6)))].sort();
  for (const n of vtsNums) {
    add('VTS_' + n + '_0.IFO'); add('VTS_' + n + '_0.VOB');
    for (let k = 1; k <= 9; k++) add('VTS_' + n + '_' + k + '.VOB');
    add('VTS_' + n + '_0.BUP');
  }
  const files = order.map((f) => ({ name: f, size: size(f), sect: Math.ceil(size(f) / S) }));
  const nFiles = files.length;
  // rozkład sektorów: UDF w partycji od 257: FSD, TD, FE root, FID root, FE AUDIO_TS, FID, FE VIDEO_TS, FID, FE plików
  const P = { fsd: 0, td: 1, rootFE: 2, rootFID: 3, audFE: 4, audFID: 5, vidFE: 6, vidFID: 7, fileFE: 8 };
  const vidFidLen = 40 + files.reduce((a, f) => a + 4 * Math.floor((38 + 1 + f.name.length + 3) / 4), 0);
  const vidFidSect = Math.ceil(vidFidLen / S);
  P.fileFE = P.vidFID + vidFidSect;
  const isoRoot = PART + P.fileFE + nFiles; // sektory katalogów ISO 9660 i tablic ścieżek
  const isoAud = isoRoot + 1, isoVid = isoRoot + 2;
  const isoVidSect = Math.ceil((68 + files.reduce((a, f) => a + 33 + f.name.length + 2 + 1, 0)) / S) + 1;
  const ptL = isoVid + isoVidSect, ptM = ptL + 1;
  let next = ptM + 1;
  // pliki: zestaw VMG zajmuje tyle, ile podaje VIDEO_TS.IFO (z kopią BUP na końcu)
  const ifoHdr = (f) => { const b = Buffer.alloc(S); const fd = fs.openSync(path.join(vdir, f), 'r'); fs.readSync(fd, b, 0, S, 0); fs.closeSync(fd); return b; };
  let i = 0;
  while (i < files.length) {
    const f = files[i];
    if (/_0?\.IFO$|^VIDEO_TS\.IFO$/.test(f.name)) {
      const h = ifoHdr(f.name);
      const setLast = h.readUInt32BE(12); // ostatni sektor zestawu (licząc od IFO)
      const start = next;
      f.loc = next; next += f.sect;
      i++;
      while (i < files.length && !/\.BUP$/.test(files[i].name)) { files[i].loc = next; next += files[i].sect; i++; }
      if (i < files.length) {
        const bup = files[i];
        const want = start + setLast + 1 - bup.sect;
        bup.loc = Math.max(next, want); next = bup.loc + bup.sect; i++;
      }
    } else { f.loc = next; next += f.sect; i++; }
  }
  const total = next + 1; // ostatni sektor: kopia AVDP
  const partLen = total - 1 - PART;

  const out = fs.openSync(isoPath, 'w');
  const put = (sect, buf) => fs.writeSync(out, buf, 0, buf.length, sect * S);
  try {
    // ---------------- ISO 9660 ----------------
    const pvd = Buffer.alloc(S);
    pvd[0] = 1; pvd.write('CD001', 1, 'ascii'); pvd[6] = 1;
    pvd.fill(0x20, 8, 72); pvd.write(label, 40, 'ascii');
    both32(pvd, 80, total); both16(pvd, 120, 1); both16(pvd, 124, 1); both16(pvd, 128, S);
    const pt = Buffer.alloc(S), ptb = Buffer.alloc(S);
    let pp = 0;
    const ptEntry = (name, loc, parent) => {
      const nm = typeof name === 'string' ? Buffer.from(name, 'ascii') : Buffer.from(name);
      pt[pp] = nm.length; pt.writeUInt32LE(loc, pp + 2); pt.writeUInt16LE(parent, pp + 6); nm.copy(pt, pp + 8);
      ptb[pp] = nm.length; ptb.writeUInt32BE(loc, pp + 2); ptb.writeUInt16BE(parent, pp + 6); nm.copy(ptb, pp + 8);
      pp += 8 + nm.length + (nm.length % 2);
    };
    ptEntry([0], isoRoot, 1); ptEntry('AUDIO_TS', isoAud, 1); ptEntry('VIDEO_TS', isoVid, 1);
    both32(pvd, 132, pp); pvd.writeUInt32LE(ptL, 140); pvd.writeUInt32BE(ptM, 148);
    dirRec(pvd, 156, [0], isoRoot, S, true, now);
    pvd.fill(0x20, 190, 813); pvd.write('PAKER', 318, 'ascii');
    isoDate17(pvd, 813, now); isoDate17(pvd, 830, now); pvd.write('0000000000000000', 847, 'ascii'); isoDate17(pvd, 864, now);
    pvd[881] = 1;
    put(16, pvd);
    const term = Buffer.alloc(S); term[0] = 255; term.write('CD001', 1, 'ascii'); term[6] = 1; put(17, term);
    for (const [k, id] of [[18, 'BEA01'], [19, 'NSR02'], [20, 'TEA01']]) { const b = Buffer.alloc(S); b.write(id, 1, 'ascii'); b[6] = 1; put(k, b); }
    put(ptL, pt); put(ptM, ptb);
    const rootD = Buffer.alloc(S); let o = 0;
    o += dirRec(rootD, o, [0], isoRoot, S, true, now); o += dirRec(rootD, o, [1], isoRoot, S, true, now);
    o += dirRec(rootD, o, 'AUDIO_TS', isoAud, S, true, now); dirRec(rootD, o, 'VIDEO_TS', isoVid, isoVidSect * S, true, now);
    put(isoRoot, rootD);
    const audD = Buffer.alloc(S); o = dirRec(audD, 0, [0], isoAud, S, true, now); dirRec(audD, o, [1], isoRoot, S, true, now); put(isoAud, audD);
    const vidD = Buffer.alloc(isoVidSect * S); o = dirRec(vidD, 0, [0], isoVid, isoVidSect * S, true, now); o += dirRec(vidD, o, [1], isoRoot, S, true, now);
    for (const f of files) {
      const len = 33 + f.name.length + 2 + ((f.name.length + 2) % 2 === 0 ? 1 : 0);
      if (Math.floor(o / S) !== Math.floor((o + len - 1) / S)) o = Math.ceil(o / S) * S;
      o += dirRec(vidD, o, f.name + ';1', f.loc, f.size, false, now);
    }
    put(isoVid, vidD);

    // ---------------- UDF 1.02 ----------------
    const vds = (base) => {
      const b = Buffer.alloc(6 * S);
      // PVD
      let d = b.subarray(0, S);
      d.writeUInt32LE(1, 16); d.writeUInt32LE(0, 20); dstring(d, 24, 32, label);
      d.writeUInt16LE(1, 56); d.writeUInt16LE(1, 58); d.writeUInt16LE(2, 60); d.writeUInt16LE(2, 62); d.writeUInt32LE(1, 64); d.writeUInt32LE(1, 68);
      dstring(d, 72, 128, (now.getTime().toString(16).toUpperCase() + '        ').slice(0, 16) + label);
      charspec(d, 200); charspec(d, 264); regid(d, 344, ''); udfTime(d, 376, now); regid(d, 388, '*Paker', [0, 0]);
      tag(d, 0, 1, base, 512);
      // IUVD
      d = b.subarray(S, 2 * S);
      d.writeUInt32LE(2, 16); regid(d, 20, '*UDF LV Info', UDF_SUF); charspec(d, 52); dstring(d, 116, 128, label); regid(d, 352, '*Paker', [0, 0]);
      tag(d, 0, 4, base + 1, 512);
      // PD
      d = b.subarray(2 * S, 3 * S);
      d.writeUInt32LE(3, 16); d.writeUInt16LE(1, 20); d.writeUInt16LE(0, 22); regid(d, 24, '+NSR02');
      d.writeUInt32LE(1, 184); d.writeUInt32LE(PART, 188); d.writeUInt32LE(partLen, 192); regid(d, 196, '*Paker', [0, 0]);
      tag(d, 0, 5, base + 2, 512);
      // LVD
      d = b.subarray(3 * S, 4 * S);
      d.writeUInt32LE(4, 16); charspec(d, 20); dstring(d, 84, 128, label); d.writeUInt32LE(S, 212);
      regid(d, 216, '*OSTA UDF Compliant', UDF_SUF);
      d.writeUInt32LE(S, 248); d.writeUInt32LE(P.fsd, 252); d.writeUInt16LE(0, 256);
      d.writeUInt32LE(6, 264); d.writeUInt32LE(1, 268); regid(d, 272, '*Paker', [0, 0]);
      d.writeUInt32LE(2 * S, 432); d.writeUInt32LE(64, 436);
      d[440] = 1; d[441] = 6; d.writeUInt16LE(1, 442); d.writeUInt16LE(0, 444);
      tag(d, 0, 6, base + 3, 446);
      // USD
      d = b.subarray(4 * S, 5 * S);
      d.writeUInt32LE(5, 16); d.writeUInt32LE(0, 20);
      tag(d, 0, 7, base + 4, 24);
      // TD
      d = b.subarray(5 * S, 6 * S);
      tag(d, 0, 8, base + 5, 512);
      return b;
    };
    put(32, vds(32)); put(48, vds(48));
    const lvid = Buffer.alloc(2 * S);
    udfTime(lvid, 16, now); lvid.writeUInt32LE(1, 28);
    lvid.writeUInt32LE(16 + nFiles + 2, 40); // następny unikalny identyfikator
    lvid.writeUInt32LE(1, 72); lvid.writeUInt32LE(46, 76); lvid.writeUInt32LE(0, 80); lvid.writeUInt32LE(partLen, 84);
    regid(lvid, 88, '*Paker', [0, 0]); lvid.writeUInt32LE(nFiles, 120); lvid.writeUInt32LE(3, 124);
    lvid.writeUInt16LE(0x102, 128); lvid.writeUInt16LE(0x102, 130); lvid.writeUInt16LE(0x102, 132);
    tag(lvid, 0, 9, 64, 134);
    tag(lvid.subarray(S), 0, 8, 65, 512);
    put(64, lvid);
    const avdp = (loc) => { const b = Buffer.alloc(S); b.writeUInt32LE(6 * S, 16); b.writeUInt32LE(32, 20); b.writeUInt32LE(6 * S, 24); b.writeUInt32LE(48, 28); tag(b, 0, 2, loc, 512); return b; };
    put(256, avdp(256));

    // partycja
    const fsd = Buffer.alloc(2 * S);
    udfTime(fsd, 16, now); fsd.writeUInt16LE(3, 28); fsd.writeUInt16LE(3, 30); fsd.writeUInt32LE(1, 32); fsd.writeUInt32LE(1, 36);
    charspec(fsd, 48); dstring(fsd, 112, 128, label); charspec(fsd, 240); dstring(fsd, 304, 32, label);
    fsd.writeUInt32LE(S, 400); fsd.writeUInt32LE(P.rootFE, 404);
    regid(fsd, 416, '*OSTA UDF Compliant', UDF_SUF);
    tag(fsd, 0, 256, P.fsd, 512);
    tag(fsd.subarray(S), 0, 8, P.td, 512);
    put(PART + P.fsd, fsd);

    let uid = 16;
    const fe = (lbn, isDir, infoLen, dataLbn, dataLen, uniq, links) => {
      const b = Buffer.alloc(S);
      b.writeUInt16LE(4, 16 + 4); b.writeUInt16LE(1, 16 + 8); b[16 + 11] = isDir ? 4 : 5;
      b.writeUInt16LE(0, 16 + 18); // short_ad
      b.writeUInt32LE(0xffffffff, 36); b.writeUInt32LE(0xffffffff, 40);
      b.writeUInt32LE(isDir ? 0x14a5 : 0x1085, 44); // odczyt (i wejście do katalogu) dla wszystkich
      b.writeUInt16LE(links, 48);
      b.writeUInt32LE(infoLen % 0x100000000, 56); b.writeUInt32LE(Math.floor(infoLen / 0x100000000), 60);
      const blocks = Math.ceil(infoLen / S);
      b.writeUInt32LE(blocks, 64);
      udfTime(b, 72, now); udfTime(b, 84, now); udfTime(b, 96, now);
      b.writeUInt32LE(1, 108);
      regid(b, 128, '*Paker', [0, 0]);
      b.writeUInt32LE(uniq, 160);
      b.writeUInt32LE(0, 168); b.writeUInt32LE(8, 172);
      b.writeUInt32LE(dataLen, 176); b.writeUInt32LE(dataLbn, 180);
      tag(b, 0, 261, lbn, 184);
      return b;
    };
    const fid = (b, o, lbn, ch, name, icb, uniq) => {
      const nm = name ? Buffer.concat([Buffer.from([8]), Buffer.from(name, 'latin1')]) : Buffer.alloc(0);
      const len = 4 * Math.floor((38 + nm.length + 3) / 4);
      b.writeUInt16LE(1, o + 16); b[o + 18] = ch; b[o + 19] = nm.length;
      b.writeUInt32LE(S, o + 20); b.writeUInt32LE(icb, o + 24); b.writeUInt16LE(0, o + 28); b.writeUInt32LE(uniq, o + 32);
      b.writeUInt16LE(0, o + 36); nm.copy(b, o + 38);
      tag(b, o, 257, lbn, len);
      return len;
    };
    // katalog główny
    const rootF = Buffer.alloc(S); let fo = 0;
    fo += fid(rootF, fo, P.rootFID, 0x0a, '', P.rootFE, 0);
    fo += fid(rootF, fo, P.rootFID, 0x02, 'AUDIO_TS', P.audFE, uid);
    fo += fid(rootF, fo, P.rootFID, 0x02, 'VIDEO_TS', P.vidFE, uid + 1);
    put(PART + P.rootFE, fe(P.rootFE, true, fo, P.rootFID, fo, 0, 4));
    put(PART + P.rootFID, rootF);
    const audF = Buffer.alloc(S); const al = fid(audF, 0, P.audFID, 0x0a, '', P.rootFE, 0);
    put(PART + P.audFE, fe(P.audFE, true, al, P.audFID, al, uid, 2)); put(PART + P.audFID, audF);
    const vidF = Buffer.alloc(vidFidSect * S); fo = 0;
    fo += fid(vidF, fo, P.vidFID, 0x0a, '', P.rootFE, 0);
    files.forEach((f, k) => {
      const lbnHere = P.vidFID + Math.floor(fo / S);
      // identyfikator pliku nie może przechodzić przez granicę sektora? UDF dopuszcza, ale tag musi wskazywać sektor początku
      fo += fid(vidF, fo, lbnHere, 0, f.name, P.fileFE + k, uid + 2 + k);
    });
    put(PART + P.vidFE, fe(P.vidFE, true, fo, P.vidFID, fo, uid + 1, 2)); put(PART + P.vidFID, vidF);
    files.forEach((f, k) => put(PART + P.fileFE + k, fe(P.fileFE + k, false, f.size, f.loc - PART, f.size, uid + 2 + k, 1)));

    // dane plików
    const totalBytes = files.reduce((a, f) => a + f.size, 0) || 1;
    let done = 0;
    const chunk = Buffer.alloc(S * 512);
    for (const f of files) {
      const fd = fs.openSync(path.join(vdir, f.name), 'r');
      try {
        let pos = 0;
        while (pos < f.size) {
          if (isCancelled && isCancelled()) throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
          const n = fs.readSync(fd, chunk, 0, chunk.length, pos);
          if (n <= 0) break;
          const w = Math.ceil(n / S) * S;
          if (w > n) chunk.fill(0, n, w);
          fs.writeSync(out, chunk, 0, w, f.loc * S + pos);
          pos += n; done += n;
          if (onProgress) onProgress(done / totalBytes);
          if ((pos / chunk.length) % 8 === 0) await new Promise((r) => setImmediate(r));
        }
      } finally { fs.closeSync(fd); }
    }
    put(total - 1, avdp(total - 1));
  } finally { fs.closeSync(out); }
  return { sectors: total, bytes: total * S };
}

module.exports = { makeDvdIso };
