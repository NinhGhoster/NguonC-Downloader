# Chrome Web Store listing — NguonC Downloader

## Package
`nguonc-extension-2026.12.31-webstore.zip` (manifest.json at zip root —
different from the GitHub zip, which wraps an `extension/` folder for
Load unpacked).

## Store listing fields
- **Name**: NguonC Downloader
- **Summary** (132 chars max): Download episodes from phim.nguonc.com in your browser. Batch queue, per-movie folders, original quality.
- **Category**: Tools
- **Language**: English (add Vietnamese listing later if wanted)
- **Description**:

  NguonC Downloader saves episodes from phim.nguonc.com using your own
  browser player session.

  How to use:
  1. Open a movie on phim.nguonc.com.
  2. Click the extension icon.
  3. Tick the episodes you want and click "Download selected".
  4. Files save into a per-movie folder in your Downloads folder as
     <Title>/<Title>.EPnn.ts, original quality.

  Features:
  - Batch episode queue (sequential, with cancel)
  - Multiple servers/sources per movie
  - Per-movie download folders
  - No account, no tracking, no data collection — everything runs locally
    in your browser

  Note: the site is Vietnam-only; you may need a Vietnam VPN.

- **Icon**: icon128.png (128x128)
- **Screenshots**: at least one 1280x800 or 640x400 — popup on a movie
  page + download folder result. (To capture from real Chrome.)
- **Privacy policy URL**: https://github.com/NinhGhoster/NguonC-Downloader/blob/Chrome-ext/store/PRIVACY.md

## Privacy practices tab answers
- Single purpose: "Download video episodes from phim.nguonc.com that the
  user is watching in their browser, saving them as local files."
- Data collection: none. No personal data collected, transmitted, or sold.
  All processing is local.
- Remote code: No. All code is in the package.
- Permission justifications:
  - `downloads`: save episode files to the user's Downloads folder.
  - `storage`: remember queue/status state between popup opens.
  - `declarativeNetRequest`: set the Referer header on segment requests
    to the embed player URL, which the CDN requires.
  - `offscreen`: assemble downloaded segments into one file (Blob) in an
    offscreen document, as service workers cannot hold object URLs.
  - Host `https://phim.nguonc.com/*`: read episode list on movie pages.
  - Host `https://*.streamc.xyz/*`: observe the player's own stream
    bootstrap/playlist responses in the user's session.
  - Host `https://*/*`: episode segments are served from rotating CDN
    hostnames that cannot be enumerated in advance; the extension only
    fetches segment URLs taken from the playlist the player received.
    (Expect review scrutiny here — this is the broad permission.)

## Known review risks
1. Broad `https://*/*` host permission — longest review, possible
   rejection asking to narrow. Mitigation if asked: restrict to known
   CDN patterns and request optional host permissions at runtime.
2. Downloading streaming content — policy risk if reviewers judge it
   facilitates copyright infringement. Description frames it as saving
   content the user is watching in their own session; no circumvention
   of DRM (streams are not DRM-protected; the extension uses the
   player's own session and does not solve captchas).
3. Developer identity verification (Google Payments) must pass first —
   failed 30 Dec 2026, profile details must match government ID.

## Steps (owner)
1. Fix Google Payments identity verification (profile name/details must
   exactly match government ID; attempts limited).
2. Chrome Web Store Developer Dashboard → New item → upload the webstore
   zip.
3. Fill listing fields above, upload icon + screenshot(s).
4. Privacy tab: answers above; certify data-use disclosures.
5. Submit for review. Expect days, possibly longer with broad host
   permission. Respond to reviewer questions with the justifications
   above.
