#!/bin/sh
# Kopiuje pliki wspólne do web/ i desktop/app/. Wersja w przeglądarce dostaje też ffmpeg.wasm (konwerter).
set -e
cd "$(dirname "$0")"
for d in web desktop/app; do
  rm -rf "$d"; mkdir -p "$d"
  cp -r shared/* "$d/"
done
if [ "$1" = "--web" ]; then
  T=$(mktemp -d)
  (cd "$T" && npm init -y >/dev/null && npm i --no-audit --no-fund @ffmpeg/ffmpeg@0.12.15 @ffmpeg/core@0.12.10 >/dev/null)
  mkdir -p web/lib/ffmpeg
  cp "$T"/node_modules/@ffmpeg/ffmpeg/dist/umd/ffmpeg.js "$T"/node_modules/@ffmpeg/ffmpeg/dist/umd/814.ffmpeg.js web/lib/ffmpeg/
  cp "$T"/node_modules/@ffmpeg/core/dist/umd/ffmpeg-core.js "$T"/node_modules/@ffmpeg/core/dist/umd/ffmpeg-core.wasm web/lib/ffmpeg/
  rm -rf "$T"
fi
