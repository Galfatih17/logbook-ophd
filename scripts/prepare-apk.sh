#!/usr/bin/env bash
# Builds the offline static bundle into ./www for Capacitor.
set -e
rm -rf dist www
CAPACITOR=1 npx vite build
test -f dist/client/_shell.html || { echo "SPA shell missing"; exit 1; }
mkdir -p www
cp -r dist/client/* www/
mv www/_shell.html www/index.html
echo "Offline web bundle ready in ./www"
