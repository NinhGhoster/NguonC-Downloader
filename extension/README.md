# NguonC Downloader — Chrome extension

Third brand (2026-12-30), after the embed host began gating
bootstrap grants on Turnstile proof (issues #3/#4; owner's app test
2026-12-30: all episodes "Turnstile verification required", while the
browser player plays). The extension runs inside the user's real Chrome,
so the player passes Turnstile legitimately and the session is genuine.
It observes the player's own bootstrap/playlist traffic, decrypts with
the same constants as the Rust core, fetches segments with the embed
Referer, and saves one `.ts` file.

Root `AGENTS.md` records this as the owner's directed scoped exception:
the Python/Rust engines still do no captcha solving or browser
extraction; the extension solves nothing — the real player passes
Turnstile in the user's own Chrome.

## Load (unpacked)

1. Chrome → `chrome://extensions` → enable **Developer mode**.
2. **Load unpacked** → select this `extension/` folder.
3. Pin the extension if wanted.

## Use

1. Open a movie on phim.nguonc.com (the site only works from a Vietnam IP — use a Vietnam VPN if you're outside Vietnam), open an episode,
   press play, let the player load.
2. Click the extension icon. When it says the grant/playlist was
   captured, click **Download this episode**.
3. File saves into a per-movie folder in Chrome's download folder:
   `<Title>/<Title>.ts` (MPEG-TS segments concatenated, same content
   the apps produce).

## How it works

- `hook.js` (MAIN world, document_start): wraps fetch/XHR read-only,
  forwards bootstrap-envelope and playlist responses to `content.js`.
  Also records bootstrap request field *names* (diagnostics in popup).
- `background.js`: decrypts the AES-GCM bootstrap envelope
  (key/AAD `SHA-256("stream-bootstrap-v1\n"+api)`), takes
  `preissued.playlist`, fetches + decrypts the `#ENC-AESGCM` playlist
  (key `HMAC-SHA256("stream-derive-v1", videoHash)`), sets the embed
  Referer on CDN requests via declarativeNetRequest.
- `offscreen.js`: fetches segments 4-way parallel with retries,
  assembles a Blob in order, saves via `chrome.downloads`.

## Limits

- Whole episode held in memory as a Blob before saving.
- Broad `https://*/*` host permission (CDN hosts vary); tighten before
  any distribution. Chrome Web Store would likely reject it anyway —
  plan on unpacked/zip sideload.
- Filename `<Title>.EPnn.ts` from page title + episode number (no season).

## Batch queue

Popup lists servers/episodes from the movie page (`data-episode-url`
JSON). Tick episodes → **Download selected**. For each, the content
script loads the embed player in a small bottom-right iframe; the real
player obtains its grant and the hook captures it, then segments
download before moving to the next episode. Sequential grants respect
the ~20 grants/hour/IP budget better than parallel players. Cancel
button stops after the current step. Files save into a per-movie folder in Chrome's download folder:
`<Title>/<Title>.EPnn.ts`, same layout as the desktop app.
