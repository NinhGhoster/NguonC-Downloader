# Firefox AMO submission — NguonC Downloader

Package: `extension/dist/nguonc-firefox-2027.1.1.zip` (run
`extension/build.sh`; manifest.json at zip root).

## Listing fields
- **Name**: NguonC Downloader
- **Summary**: Download episodes from phim.nguonc.com in your browser.
  Batch queue, per-movie folders, original quality.
- **Categories**: Download Management
- **Description**: same as Chrome Web Store description in LISTING.md
  (with the Vietnam-IP note).
- **Privacy policy**: https://github.com/NinhGhoster/NguonC-Downloader/blob/main/store/PRIVACY.md
- **Data collection**: none (declared in manifest
  `data_collection_permissions: none`).
- **Icon/screenshot**: icon128.png, screenshot-1280x800.png (same assets).

## Reviewer notes (paste into "Notes for reviewers")
This add-on downloads video episodes from phim.nguonc.com that the user
is watching in their own browser session. The site only works from a
Vietnam IP. It observes the player's own stream bootstrap/playlist
responses in the user's session, decrypts them locally, fetches the
segments, and saves one .ts file per episode. No captcha solving, no
DRM circumvention (streams are not DRM-protected), no data collection,
no remote code. Broad https host permission is needed because segment
CDN hostnames rotate and cannot be enumerated in advance; only segment
URLs from the player's playlist are fetched. Source is public:
https://github.com/NinhGhoster/NguonC-Downloader (extension/ folder).
Test: open a movie on phim.nguonc.com (Vietnam IP/VPN), click the
add-on icon, tick episodes, Download selected.

## Steps
1. addons.mozilla.org/developers → Submit a New Add-on → On this site.
2. Upload zip, wait for validation.
3. Fill listing fields above, upload icon + screenshot.
4. Paste reviewer notes. Submit.
