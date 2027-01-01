# NguonC Downloader — Firefox add-on

Firefox build of the Chrome extension (`../extension/`), same features:
batch episode queue, per-movie folders, original quality. Runs in your
real Firefox so the site's player passes Cloudflare Turnstile
legitimately; solves no captchas, collects no data.

Differences from the Chrome build:

- Background page (`background.scripts`) instead of a service worker;
  segment fetching/Blob assembly runs there — Firefox has no offscreen
  documents, so no `offscreen` permission.
- `browser_specific_settings.gecko` ID + Firefox 128 minimum
  (MAIN-world content scripts).
- Everything else (hook, content, popup, protocol) is shared code copied
  from `extension/`; keep the two in sync when fixing bugs.

## Test locally

Firefox → `about:debugging#/runtime/this-firefox` → **Load Temporary
Add-on** → select `firefox/manifest.json`.

## Submit (AMO)

Zip the **contents** of this folder (manifest.json at zip root) and
upload at addons.mozilla.org/developers. Listing copy and privacy
answers: `../store/FIREFOX.md`.
