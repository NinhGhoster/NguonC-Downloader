# NguonC Downloader

Chrome extension that downloads episodes from **phim.nguonc.com** in your
own browser. Tick episodes, click **Download selected**, files save into a
per-movie folder as `<Title>/<Title>.EPnn.ts`, original quality.

> **Disclaimer**: This project is for **educational and research purposes
> only**. Users are responsible for complying with applicable laws and
> terms of service.

## Install

1. Download **NguonC.Downloader.Extension.zip** from the
   [latest release](https://github.com/NinhGhoster/NguonC-Downloader/releases/latest)
   and unzip it.
2. Chrome → `chrome://extensions` → enable **Developer mode**.
3. **Load unpacked** → select the unzipped `extension` folder.

Chrome Web Store and Firefox (AMO) listings are in preparation; until
approved, the zip above is the install route.

## Use

1. Open a movie on phim.nguonc.com. The site only works from a Vietnam
   IP — use a Vietnam VPN if you're outside Vietnam.
2. Click the extension icon, choose a server, tick episodes.
3. **Download selected**. Episodes download one at a time (queue with
   cancel); a single playing episode can also be downloaded directly.
4. Files save into your Downloads folder: `<Title>/<Title>.EPnn.ts`.

## Why an extension?

Since ~29 Dec 2026 the site's embed host requires **Cloudflare Turnstile**
proof before issuing a download grant (issues
[#3](https://github.com/NinhGhoster/NguonC-Downloader/issues/3),
[#4](https://github.com/NinhGhoster/NguonC-Downloader/issues/4)). Episodes
play in a browser, where Turnstile passes invisibly, but a desktop app
cannot produce that proof. The extension runs inside your real Chrome, so
the player passes Turnstile legitimately — it solves no captchas and
collects no data; everything runs locally.

## History

This project has been rebuilt twice as the site changed. All generations
live on `main`; old releases are preserved by their date tags
(`YYYY.MM.DD`, plain date tag and title for every release).

| Generation | Code | Status |
|---|---|---|
| Python desktop app (Flet GUI, yt-dlp) | `archive/python/` | Archived. First version, Jun 2026. |
| Rust desktop app (egui GUI) | `archive/rust/` | Archived. Final desktop release [2026.12.30](https://github.com/NinhGhoster/NguonC-Downloader/releases/tag/2026.12.30); blocked by Turnstile, kept in case it works again or adapts to other platforms. |
| Chrome extension (Manifest V3, JavaScript) | `extension/` | **Current.** Released [2026.12.31](https://github.com/NinhGhoster/NguonC-Downloader/releases/tag/2026.12.31). |

## Repo layout

```text
extension/        Browser extension (current product)
  src/            Shared code (hook, content, popup, icon)
  chrome/         Chrome manifest + background
  firefox/        Firefox manifest + background
  build.sh        Builds both packages into extension/dist/
archive/
  python/         Python desktop app (archived)
  rust/           Rust desktop app (archived)
store/            Chrome Web Store listing copy + privacy policy
assets/           Icons, screenshots
AGENTS.md         Project rules and protocol notes
```

## License

GNU General Public License v3.0
