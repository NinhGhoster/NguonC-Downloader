// Offscreen document: fetch segments (extension context, host permissions
// bypass CORS; background set the Referer via declarativeNetRequest),
// assemble in playlist order, save via chrome.downloads.
chrome.runtime.onMessage.addListener(async (msg) => {
  if (msg.type !== 'offscreen-download') return;
  const { id, segments, filename } = msg;
  const parts = new Array(segments.length);
  let next = 0;
  let done = 0;
  let bytes = 0;

  async function worker() {
    while (next < segments.length) {
      const i = next++;
      let lastErr = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const resp = await fetch(segments[i]);
          if (!resp.ok) throw new Error('HTTP ' + resp.status);
          const buf = await resp.arrayBuffer();
          if (buf.byteLength === 0) throw new Error('empty segment');
          parts[i] = buf;
          bytes += buf.byteLength;
          lastErr = null;
          break;
        } catch (e) {
          lastErr = e;
          await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
        }
      }
      if (lastErr) throw new Error('segment ' + (i + 1) + ': ' + lastErr.message);
      done++;
      if (done % 10 === 0 || done === segments.length) {
        chrome.runtime.sendMessage({
          type: 'progress', id,
          detail:
            'Downloading… ' +
            done +
            '/' +
            segments.length +
            ' segments (' +
            (bytes / 1048576).toFixed(1) +
            ' MB)',
        });
      }
    }
  }

  try {
    await Promise.all([worker(), worker(), worker(), worker()]);
    const blob = new Blob(parts, { type: 'video/mp2t' });
    const url = URL.createObjectURL(blob);
    // chrome.downloads from an offscreen document fails in practice
    // (queue test 2026-12-30: segments fetched, save failed); hand the
    // blob URL to the background worker to save instead.
    chrome.runtime.sendMessage({ type: 'save-blob', id, url, filename, bytes });
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  } catch (e) {
    chrome.runtime.sendMessage({
      type: 'failed', id,
      detail: String(e && e.message ? e.message : e),
    });
  }
});
