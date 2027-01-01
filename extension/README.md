# NguonC Downloader — Chrome extension

Current product (released 2026-12-31). Runs inside your real Chrome, so
the site's player passes Cloudflare Turnstile legitimately; the extension
observes the player's own bootstrap/playlist traffic, decrypts it, fetches
segments, and saves `.ts` files. It solves no captchas and collects no
data.

## Install

Download **NguonC.Downloader.Extension.zip** from the
[latest release](https://github.com/NinhGhoster/NguonC-Downloader/releases/latest),
unzip, then Chrome → `chrome://extensions` → Developer mode →
**Load unpacked** → select the unzipped `extension` folder.
(From a clone: Load unpacked → select this folder.)

Chrome Web Store listing is in preparation (`../store/`); until approved,
the zip is the install route.

## Use

1. Open a movie on phim.nguonc.com. The site only works from a Vietnam
   IP — use a Vietnam VPN if you're outside Vietnam.
2. Click the extension icon, choose a server, tick episodes.
3. **Download selected** — episodes queue one at a time, with cancel.
   A single playing episode can be downloaded directly too.
4. Files save into a per-movie folder in Downloads:
   `<Title>/<Title>.EPnn.ts`.

## How it works

- `hook.js` (MAIN world, document_start): wraps fetch/XHR read-only,
  forwards bootstrap-envelope and playlist responses to `content.js`.
- `content.js`: bridge; episode list from the movie page; loads each
  queued episode's embed player in a small iframe so the real player
  obtains its grant.
- `background.js`: decrypts the AES-GCM bootstrap envelope and the
  `#ENC-AESGCM` playlist (same constants as the archived Rust core),
  sets the embed Referer on CDN requests via declarativeNetRequest,
  runs the sequential queue.
- `offscreen.js`: fetches segments 4-way parallel with retries,
  assembles a Blob in order, saves via `chrome.downloads`.
- `popup.html` / `popup.js`: server select, episode checkboxes, queue
  controls, status.

## Limits

- Whole episode held in memory as a Blob before saving.
- Sequential queue by design (grant budget ~20/hour/IP, bandwidth,
  memory).
- Broad `https://*/*` host permission: segment CDN hostnames rotate and
  cannot be enumerated in advance; only playlist segment URLs are fetched.
