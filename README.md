# NguonC Downloader

> **Disclaimer**: This project is for **educational and research purposes only**. It is intended to demonstrate technical concepts in web scraping, HLS video downloading, and cross-platform desktop application development. Users are responsible for complying with applicable laws and terms of service.

> ## ⚠️ Status: use the Chrome extension
>
> Since ~29 Dec 2026, the site's embed host (`embed*.streamc.xyz`) requires
> **Cloudflare Turnstile** proof before it issues a download grant
> (issues [#3](https://github.com/NinhGhoster/NguonC-Downloader/issues/3),
> [#4](https://github.com/NinhGhoster/NguonC-Downloader/issues/4)).
> Episodes still play in a browser, where Turnstile passes invisibly, but a
> desktop app has no browser and cannot produce that proof — downloads fail
> with `Turnstile verification required` or `session_denied`. This is a site
> change, not an app bug, and no app update can bypass it without solving
> captchas, which this project does not do.
>
> **Chrome extension** (released 2026-12-31): it runs inside your real
> Chrome, so the player passes Turnstile legitimately, and it downloads
> single or batched episodes as `.ts` files into a per-movie folder.
> Download **NguonC.Downloader.Extension.zip** from the
> [2026.12.31 release](https://github.com/NinhGhoster/NguonC-Downloader/releases/tag/2026.12.31),
> unzip, then Chrome → `chrome://extensions` → Developer mode → **Load
> unpacked** → select the unzipped `extension` folder. Open a movie
> (the site only works from a Vietnam IP — use a Vietnam VPN if you're
> outside Vietnam), click the extension icon, tick episodes, **Download
> selected**.

## History and repo layout

This project has been rebuilt twice as the site changed. All versions live
on `main`; old releases are preserved by their date tags.

| Version | Code | Status |
|---|---|---|
| Python desktop app (Flet GUI, yt-dlp) | `nguonc_app.py`, `nguonc_downloader.py` | Archived. First version, Jun 2026. |
| Rust desktop app (egui GUI) | `rust/` | Final desktop release [2026.12.30](https://github.com/NinhGhoster/NguonC-Downloader/releases/tag/2026.12.30). Blocked by Turnstile since ~29 Dec 2026; kept because it may work again if the site relaxes the gate, or adapt to other platforms. |
| Chrome extension (Manifest V3, JavaScript) | `extension/` | **Current.** Released [2026.12.31](https://github.com/NinhGhoster/NguonC-Downloader/releases/tag/2026.12.31). |

Releases use plain date tags (`YYYY.MM.DD`) for every version.

The desktop app (archived, see above) downloads movies from **phim.nguonc.com** with maximum speed. Handles the site's obfuscated, AES-GCM-encrypted m3u8 streams automatically. Built-in `yt-dlp` — no external tools needed.

## Features

- **One-click download**: Paste any movie URL from phim.nguonc.com
- **Multiple sources**: Choose between Vietsub, Thuyết minh, and other available servers
- **Batch episodes**: Select individual episodes or ranges
- **Parallel episode downloads**: Download up to 8 episodes concurrently — benchmarked ~30% faster than sequential (the CDN throttles per connection, so multiple streams win)
- **Terminal-style progress**: Live in-place progress lines per episode
- **Smart naming**: Automatically names files as `Name.S01E01.mp4`
- **Cross-platform**: Works on macOS, Windows, and Linux

## Installation

### Pre-built binaries
Download the latest release for your platform from the [Releases page](https://github.com/NinhGhoster/NguonC-Downloader/releases).

### From source
```bash
git clone https://github.com/NinhGhoster/NguonC-Downloader.git
cd nguonc-downloader
uv sync
uv run nguonc_app.py
```

## Usage

1. Launch the app
2. Paste a phim.nguonc.com movie URL (e.g., `https://phim.nguonc.com/phim/mot-ngay-no`)
3. Click **Load Movie** — the app fetches title, year, servers, and episodes
4. Select the **server/source** (Vietsub, Thuyết minh, etc.)
5. Tick the **episodes** you want to download
6. Adjust **Concurrent Episodes** slider (1–8, enabled when 2+ episodes are ticked) — more = faster
7. Choose an **output directory**
8. Click **Download Selected**

![Screenshot](assets/screenshot.png)

## How It Works

1. **Scrape**: Fetches the movie page and extracts episode data from embedded JSON
2. **Resolve**: For each episode, fetches the stream embed page and decodes the obfuscated HLS URL
3. **Download**: Uses `yt-dlp` (bundled) to fetch TS segments and remux to MP4; selected episodes download concurrently (up to 8)
4. **Save**: Outputs original-quality MP4 files with clean naming

## Building

### macOS
```bash
bash build_macos.sh
```
Output: `dist/NguonC Downloader.app`

### Windows
```powershell
uv sync
uv run flet pack nguonc_app.py --name "NguonC Downloader"
```

### Linux
```bash
uv sync
sudo apt install libgtk-3-dev libwebkit2gtk-4.1-dev xvfb
xvfb-run uv run flet pack nguonc_app.py --name "NguonC Downloader"
```

## Rust version (branch `rust`)

A native Rust port lives in [`rust/`](rust/) on the `rust` branch — same engine protocol, no Python/yt-dlp/ffmpeg at all (HTTP/2 via system `curl`, segments concatenated directly). Single ~12 MB binary vs 46–135 MB Python bundles.

```bash
git checkout rust
cd rust
cargo build --release --workspace
./target/release/nguonc-app        # GUI
./target/release/nguonc scrape <movie-url>   # CLI (scrape works without VPN)
```

See [`rust/README.md`](rust/README.md) for details. Resolve/download require a Vietnam IP (VPN); the embed host is VN-only. The Python app on `main` remains the shipped release; the Rust brand was verified loading on macOS 2026-11-22 and is released as 2026.12.07 (see `rust/README.md`).

## Project Structure

```
nguonc-downloader/
├── assets/                  # Icons, screenshots
│   ├── icon.png
│   ├── icon.icns
│   ├── icon.ico
│   └── screenshot.png
├── nguonc_downloader.py    # Core engine: scrape, decode, download
├── nguonc_app.py           # Flet desktop GUI
├── pyproject.toml          # Python dependencies + uv project config
├── uv.lock                 # Locked dependency versions
├── build_macos.sh          # macOS build script (patches Flet bundle name)
├── .github/workflows/      # CI builds for all platforms
├── AGENTS.md               # AI coding assistant notes
└── README.md               # This file
```

## Tech Stack

- **Python 3** — Core logic
- **Flet** — Cross-platform GUI (native Flutter widgets)
- **yt-dlp** — HLS downloading and MP4 remuxing (bundled in app)
- **PyInstaller** — App packaging

## License

GNU General Public License v3.0
