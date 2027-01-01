# NguonC Downloader — browser extension

Current product (Chrome released 2026-12-31; Firefox build added
2027-01-01). Runs inside your real browser, so
the site's player passes Cloudflare Turnstile legitimately; the extension
observes the player's own bootstrap/playlist traffic, decrypts it, fetches
segments, and saves `.ts` files. It solves no captchas and collects no
data.

## Install

Download **NguonC.Downloader.Extension.zip** from the
[latest release](https://github.com/NinhGhoster/NguonC-Downloader/releases/latest),
unzip, then Chrome → `chrome://extensions` → Developer mode →
**Load unpacked** → select the unzipped `extension` folder.
(From a clone: run `./build.sh`, Load unpacked → select `dist/chrome/`.)

Chrome Web Store and Firefox AMO listings are in preparation
(`../store/`); until approved, the zip is the install route.

## Use

1. Open a movie on phim.nguonc.com. The site only works from a Vietnam
   IP — use a Vietnam VPN if you're outside Vietnam.
2. Click the extension icon, choose a server, tick episodes.
3. **Download selected** — episodes queue one at a time, with cancel.
   A single playing episode can be downloaded directly too.
4. Files save into a per-movie folder in Downloads:
   `<Title>/<Title>.EPnn.ts`.

## How it works

Shared code in `src/` (one copy for both browsers):
- `src/hook.js` (MAIN world, document_start): wraps fetch/XHR read-only,
  forwards bootstrap-envelope and playlist responses to `content.js`.
- `src/content.js`: bridge; episode list from the movie page; loads each
  queued episode's embed player in a small iframe so the real player
  obtains its grant.
- `src/popup.html` / `src/popup.js`: server select, episode checkboxes,
  queue controls, status.

Per-browser in `chrome/` and `firefox/` (manifest + background only):
- `background.js`: decrypts the AES-GCM bootstrap envelope and the
  `#ENC-AESGCM` playlist (same constants as the archived Rust core),
  sets the embed Referer on CDN requests via declarativeNetRequest,
  runs the sequential queue. Chrome: service worker + `offscreen.js`
  fetches segments 4-way parallel, assembles a Blob, saves via
  `chrome.downloads`. Firefox: background page does the same inline
  (no offscreen documents).

`./build.sh` assembles `dist/chrome/` + `dist/firefox/` and both zips.

## Limits

- Whole episode held in memory as a Blob before saving.
- Sequential queue by design (grant budget ~20/hour/IP, bandwidth,
  memory).
- Broad `https://*/*` host permission: segment CDN hostnames rotate and
  cannot be enumerated in advance; only playlist segment URLs are fetched.
