#!/bin/sh
set -eu

rm -rf dist
mkdir -p dist/public dist/data
cp server.js run.sh package.json dist/
cp data/visits-seed.json dist/data/
cp -R site/. dist/public/
chmod 755 dist/run.sh
test -f dist/public/index.html
test -f dist/server.js
