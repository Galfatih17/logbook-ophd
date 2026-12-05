#!/usr/bin/env bash
# Builds the offline static bundle into ./www for Capacitor.
set -e
rm -rf dist www
CAPACITOR=1 npx vite build
mkdir -p www
cp -r .output/public/. www/
mv www/_shell.html www/index.html
echo "Offline web bundle ready in ./www"
