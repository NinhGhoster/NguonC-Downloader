# NguonC Downloader — Firefox add-on

Firefox build of the extension, same features as Chrome:
batch episode queue, per-movie folders, original quality. Runs in your
real Firefox so the site's player passes Cloudflare Turnstile
legitimately; solves no captchas, collects no data.

Differences from the Chrome build:

- Background page (`background.scripts`) instead of a service worker;
  segment fetching/Blob assembly runs there — Firefox has no offscreen
  documents, so no `offscreen` permission.
- `browser_specific_settings.gecko` ID + Firefox 128 minimum
  (MAIN-world content scripts).
- Everything else (hook, content, popup, icon) is shared code in
  `../src/` — one copy, `./build.sh` assembles both packages.

## Test locally

Firefox → `about:debugging#/runtime/this-firefox` → **Load Temporary
Add-on** → run `../build.sh` first, select `../dist/firefox/manifest.json`.

## Submit (AMO)

Run `../build.sh`; upload `../dist/nguonc-firefox-<version>.zip`
(manifest.json at zip root) at addons.mozilla.org/developers. Listing
copy and privacy answers: `../../store/FIREFOX.md`.
