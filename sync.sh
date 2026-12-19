#!/bin/sh
# Kopiuje pliki wspólne do web/, desktop/app/ i android/app/src/main/assets/.
# Z opcją --wasm dokłada konwerter ffmpeg.wasm (wersja w przeglądarce i na Androidzie).
set -e
cd "$(dirname "$0")"
for d in web desktop/app android/app/src/main/assets; do
  rm -rf "$d"; mkdir -p "$d"
  cp -r shared/* "$d/"
done
if [ "$1" = "--wasm" ] || [ "$1" = "--web" ]; then
  T=$(mktemp -d)
  (cd "$T" && npm init -y >/dev/null && npm i --no-audit --no-fund @ffmpeg/ffmpeg@0.12.15 @ffmpeg/core@0.12.10 >/dev/null)
  for d in web android/app/src/main/assets; do
    mkdir -p "$d/lib/ffmpeg"
    cp "$T"/node_modules/@ffmpeg/ffmpeg/dist/umd/ffmpeg.js "$T"/node_modules/@ffmpeg/ffmpeg/dist/umd/814.ffmpeg.js "$d/lib/ffmpeg/"
    cp "$T"/node_modules/@ffmpeg/core/dist/umd/ffmpeg-core.js "$T"/node_modules/@ffmpeg/core/dist/umd/ffmpeg-core.wasm "$d/lib/ffmpeg/"
  done
  rm -rf "$T"
fi
