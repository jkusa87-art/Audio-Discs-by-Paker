// Testy bez sieci: tłumaczenia (14 języków, komplet kluczy) i składnia plików JS.
const fs = require('fs'), path = require('path'), assert = require('assert');
const R = path.join(__dirname, '..');
const I = require(path.join(R, 'shared', 'i18n.js'));
assert.strictEqual(I.CODES.length, 13);
assert.strictEqual(Object.keys(I.APP_NAMES).length, 14);
assert.strictEqual(I.pick('', ['ja-JP']), 'en');
assert.strictEqual(I.pick('', ['pl-PL']), 'pl');
assert.strictEqual(I.pick('de', ['pl-PL']), 'de');
const src = ['shared/app.js', 'desktop/main.js'].map((f) => fs.readFileSync(path.join(R, f), 'utf8')).join('\n');
const keys = new Set([...src.matchAll(/T\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]));
for (const k of keys) { assert.ok(I.D[k], 'brak tłumaczenia: ' + k); assert.strictEqual(I.D[k].length, 13, k); for (const t of I.D[k]) assert.ok(t && t.trim(), 'puste tłumaczenie: ' + k); }
for (const f of ['shared/app.js', 'shared/paker-theme.js', 'shared/paker-ads.js', 'desktop/main.js', 'desktop/preload.js', 'desktop/dvdvideo.js', 'desktop/dvdiso.js']) new Function(fs.readFileSync(path.join(R, f), 'utf8').replace(/^#!.*/, '')); // tylko składnia
console.log('OK: ' + keys.size + ' tekstów × 14 języków');
