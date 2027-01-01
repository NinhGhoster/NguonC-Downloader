# Rust desktop app (archived)

Second generation of NguonC Downloader: native Rust port of the Python
app. Final desktop release 2026.12.30. Since ~29 Dec 2026 the embed host
requires Cloudflare Turnstile proof a desktop app cannot produce, so
downloads fail; the Chrome extension (`../../extension/`) is the current
product. Kept in case the gate relaxes or the engine adapts to other
platforms.

## Layout

| Crate | Role |
|-------|------|
| `core` | scrape → bootstrap (`aes-gcm-v1` envelope) → decrypt m3u8 → HLS download (native GETs, no ffmpeg/yt-dlp) |
| `cli` | thin binary wrapping `core` for scripted verification |
| `app` | native GUI (egui/eframe 0.32) wrapping `core` |

## Build

```bash
cargo build --release        # target/release/nguonc (CLI) and target/release/nguonc-app (GUI)
```

## Run

```bash
# GUI (window title: "NguonC Downloader")
cargo run -p nguonc-app --release

# CLI (needs VPN for resolve/download)
cargo run -p nguonc-cli -- scrape "https://phim.nguonc.com/phim/gign-luc-luong-tinh-nhue"
cargo run -p nguonc-cli -- download "https://phim.nguonc.com/phim/gign-luc-luong-tinh-nhue" out/ 0 0 1
# usage: download <url> <out-dir> [server-idx] [ep-idx] [parallel]
```

GUI defaults: window 960×640 (min 760×540), output dir `~/Downloads`
(editable, with a native Browse… folder picker), "Save into a movie-name
subfolder" checkbox (default on), concurrency slider 1–8 enabled only with
≥2 episodes checked (matches the Python app), terminal panel capped at
100 lines with in-place per-episode progress lines (0.3 s throttle) plus an
overall segment progress bar while downloading.

Feature parity with the Python GUI: theme toggle (System → Dark → Light),
status bar, English-title display (falls back to the Vietnamese title),
year/episode/server summary card, Select All / Deselect All, 4-column
episode grid (hover a cell for full status + filename), and the repo link
in the header. The Rust GUI also adds a **Check for Update** button (the
Python app never had one — only the footer link): it compares this build's
date against the latest GitHub release tag (`YYYY.MM.DD`) and shows a modal
with a link to the releases page.

Verify a change: `cargo fmt && cargo clippy --workspace --all-targets &&
cargo test --workspace && cargo build --release --workspace` (scrape via
the CLI works without VPN, resolve/download need it). The GUI binary users
run is `target/release/nguonc-app` — always rebuild `--release`.

Design notes (refactored 2026-11-22):
- Errors are typed (`core::NguoncError`): a Cloudflare 403 is reported as
  a block ("this IP is blocked, not the movie"), rate limits carry their
  retry delay, and a failed scrape keeps the real cause instead of the
  old generic "Could not find episode data on page".
- Downloads stream to disk in playlist order — peak memory is bounded by
  in-flight segments, not the whole movie — and an output under 1 KB is
  treated as a failed download (same rule as the Python engine).
- The "Concurrent episodes" slider bounds *episodes* in the GUI (segment
  parallelism inside one episode is fixed at 4); failed episodes can be
  retried without reloading the movie.
- Tests: `cargo test -p nguonc-core` (unit tests for filenames, episode
  parsing, header parsing; integration test for ordered streaming
  download against a local HTTP server).

UI polish (2026-11-22, `app/src/main.rs` only):
- The Load Movie button is sized to the URL field's *measured* height
  (`resp.rect.height()`), not a hardcoded number — the field's height
  comes from font metrics and display scaling, so a guess can still end
  up a few points off. Button is 100pt wide, regular weight.
- All three scroll areas (main column, episode list, terminal) use
  `scroll_bar_visibility(AlwaysVisible)`: with egui's default
  `VisibleWhenNeeded` the bar fades in on top of the content and the
  layout jumps; `AlwaysVisible` reserves the bar's width in the layout.
- Header buttons are both explicitly 13pt: a plain-string button
  defaults to egui's 12.5pt `TextStyle::Button`, while Theme was
  explicitly 14pt, so they rendered at different sizes.
- The loading spinner lives in the status row, in front of the status
  text, replacing the coloured dot while a load is in progress — it used
  to sit in the URL row between the field and the button, squeezing the
  row while loading.

Release 2026.12.07 (`BUILD_DATE` 20261207): the refactor above, the UI
polish above, and the release profile (`lto = "fat"`, `strip`, workspace
clippy lints). The release tag is what the GUI's Check for Update
compares against. The release is built by `.github/workflows/build.yml` and attaches only
the three Rust GUI apps, one per OS, packaged like the old Python
releases: `NguonC.Downloader.dmg` (macOS, containing a proper `.app`
bundle), `NguonC.Downloader.exe` (Windows), `NguonC.Downloader.bin`
(Linux). The first 2026.12.07 publish attached bare binaries with no
extension (`nguonc-app-macos-arm64` etc.), which confused users — on
macOS a bare binary opens in Terminal instead of running as an app —
so it was repackaged to match the previous version. The earlier
2026.11.22 release was deleted (2026-12-07) because it shipped
Python-only — the Rust CI jobs did not exist yet, so the downloaded
.dmg was the old GUI. macOS binaries are ad-hoc codesigned, not
notarised — first launch may need right-click → Open.

Be Vietnam Pro is embedded (`app/assets/BeVietnamPro-Regular.ttf`) so
Vietnamese diacritics in movie titles render correctly.

Unlike the Python GUI (which resolves every episode's m3u8 when you pick a
server, burning bootstrap grants), the Rust GUI resolves each episode at
download time — switching servers costs nothing until you download.

## Verified live (2026-11-17)

- GIGN (1 server/6 eps): ep 1 downloaded, 331/331 segments, 741 MiB, h264 1920×1072 + AAC.
- Ngự Đình Dao (2 servers/32 eps): scrape OK; ep 1 from server 1 (Thuyết minh) with parallel=4, 273/273 segments, 731 MiB, h264 + AAC.
- Filenames match the Python engine (`English.Title.S01E01.mp4`); content is MPEG-TS named `.mp4` (same as the Python engine — no ffmpeg remux).

Scrape works without VPN; resolve/download need the VN VPN (embed host is
VN-only). Per-episode failures (`Rate limited`, `Turnstile verification
required`, Cloudflare 403, `wrong_origin`) are site responses, not code bugs —
they surface in the terminal panel. Connection resets/timeouts from the embed
host mean the VPN is off or slow: bootstrap requests allow 45 s and report
"Request timed out … check VPN Vietnam and retry"; segments retry 3× at 60 s.

## Differences vs. Python

- No yt-dlp / ffmpeg anywhere: HLS segments are fetched via the native
  reqwest/rustls HTTP/2 client and concatenated directly (sidesteps
  issue #2's failure class). No external curl either (since 2026.12.20;
  earlier builds shelled out to system curl, which forced a bundled
  curl.exe zip on Windows).
- Temp `.m3u8` playlists are deleted after each download (Python leaves them
  in `$TMPDIR`).
- Single binaries: `nguonc` ~5.4 MB, `nguonc-app` ~14.8 MB (vs. 46–135 MB Python bundles; Linux release builds measured 2026-12-20).
- Embed host still requires HTTP/2 + `Origin`/`Referer`; CDN segment 403s
  are network/VPN issues, not code (the native rustls client downloaded
  fine with VN VPN on 2026-12-20; Python clients get 403 where curl and
  the native client get 200).
