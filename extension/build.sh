#!/usr/bin/env bash
# Build both browser packages from shared source.
#   extension/src/     shared: hook, content, popup, icon
#   extension/chrome/  Chrome-only: manifest, background, offscreen
#   extension/firefox/ Firefox-only: manifest, background
# Output: dist/chrome/ + dist/firefox/ (loadable folders) and zips.
set -euo pipefail
cd "$(dirname "$0")"

rm -rf dist
for browser in chrome firefox; do
  mkdir -p "dist/$browser"
  cp src/* "dist/$browser/"
  cp "$browser"/*.js "$browser"/*.json "dist/$browser/"
  # Chrome also has offscreen.html; Firefox has none.
  cp "$browser"/*.html "dist/$browser/" 2>/dev/null || true
done

version=$(python3 -c "import json;print(json.load(open('dist/chrome/manifest.json'))['version'])")
ff_version=$(python3 -c "import json;print(json.load(open('dist/firefox/manifest.json'))['version'])")
(cd dist/chrome && zip -qr "../NguonC Downloader Extension.zip" .)
(cd dist/firefox && zip -qr "../nguonc-firefox-$ff_version.zip" .)
echo "Chrome  $version  -> dist/NguonC Downloader Extension.zip"
echo "Firefox $ff_version -> dist/nguonc-firefox-$ff_version.zip"
echo "Loadable folders: dist/chrome, dist/firefox"
