## ⚠️ Desktop app downloads are currently blocked by the site

Since ~29 Dec 2026 the embed host requires Cloudflare Turnstile proof before issuing a download grant (issues #3, #4). A desktop app cannot produce that proof, so episode downloads fail with "Turnstile verification required" / "session_denied" even though the same episode plays fine in a browser. This release fixes the misleading "Download complete!" status, the raw error dump, and the missing macOS/Windows app icons — but it cannot fix the Turnstile gate.

## 🔜 Chrome extension coming 2026-12-31

A Chrome extension is currently under development: it runs inside your real Chrome, where the player passes Turnstile legitimately, and downloads single or batched episodes as `.ts` files. It is not released yet — it will be published here on 2026-12-31 as a separate extension release. Until then, episode downloading is unavailable; watching in the browser still works.

Desktop apps — **final desktop release** (kept for if/when the site relaxes the gate):
- macOS: NguonC.Downloader.dmg
- Windows: NguonC.Downloader.exe
- Linux: NguonC.Downloader.bin
