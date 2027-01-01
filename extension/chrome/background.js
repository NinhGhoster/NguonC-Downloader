// Background service worker: collects the player's bootstrap/playlist
// captures per tab, decrypts them with the same constants as the Rust
// core (see root AGENTS.md "Site protocol"), and downloads episodes —
// singly (the playing one) or as a batch queue. For the queue, the
// content script loads each episode's embed player in a small iframe;
// the real player obtains its grant (Turnstile included) and the hook
// captures it, one episode at a time.

const tabs = new Map(); // tabId -> state
let status = { phase: 'idle', detail: '' };
let queue = null; // {tabId, items:[{name,embed,hash}], index, cancelled}
const downloadWaiters = new Map(); // downloadId -> {resolve, reject}
let downloadSeq = 0;

function stateFor(tabId) {
  if (!tabs.has(tabId)) tabs.set(tabId, { captures: {} });
  return tabs.get(tabId);
}

function setStatus(phase, detail) {
  status = { phase, detail: detail || '' };
  chrome.storage.session.set({ status }).catch(() => {});
  // Mirror into movie pages so automated tests can read progress from DOM.
  chrome.tabs.query({ url: 'https://phim.nguonc.com/*' }, (tabs) => {
    (tabs || []).forEach((t) =>
      chrome.tabs.sendMessage(t.id, { type: 'status', status }).catch(() => {})
    );
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- crypto helpers (mirror rust/core/src/resolve.rs) ----------
const enc = new TextEncoder();
const dec = new TextDecoder();

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++)
    out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}

function b64ToBytes(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function openBootstrap(envelope, apiHref) {
  const aad = enc.encode('stream-bootstrap-v1\n' + apiHref);
  const keyBytes = await crypto.subtle.digest('SHA-256', aad);
  const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, [
    'decrypt',
  ]);
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: hexToBytes(envelope.iv), additionalData: aad },
    key,
    b64ToBytes(envelope.data)
  );
  return JSON.parse(dec.decode(pt));
}

async function decryptPlaylist(text, videoHash) {
  const ivMatch = text.match(/iv=([0-9a-fA-F]+)/);
  const dataLine = text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('#'));
  if (!ivMatch || !dataLine) throw new Error('encrypted playlist parse failed');
  const hmacKey = await crypto.subtle.importKey(
    'raw',
    enc.encode('stream-derive-v1'),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const keyBytes = await crypto.subtle.sign(
    'HMAC',
    hmacKey,
    enc.encode(videoHash)
  );
  const key = await crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, [
    'decrypt',
  ]);
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: hexToBytes(ivMatch[1]) },
    key,
    b64ToBytes(dataLine)
  );
  return dec.decode(pt);
}

// ---------- capture handling ----------
function hashOf(url) {
  const m = (url || '').match(/[?&]hash=([0-9a-f]+)/);
  return m ? m[1] : null;
}

async function handleCapture(tabId, msg) {
  const st = stateFor(tabId);
  const isEmbed = /streamc\.xyz/.test(msg.pageUrl || '');
  if (isEmbed) st.embedUrl = msg.pageUrl;
  if (msg.title && !isEmbed) st.title = msg.title;
  if (msg.reqKeys && msg.reqKeys.length) st.bootstrapReqKeys = msg.reqKeys;

  const hash = hashOf(msg.pageUrl) || 'current';
  const cap = st.captures[hash] || (st.captures[hash] = {});
  if (isEmbed) cap.embedUrl = msg.pageUrl;

  const text = msg.text || '';
  if (text.includes('#EXTM3U') || text.includes('#ENC-AESGCM')) {
    cap.playlistUrl = msg.url;
    cap.playlistText = text;
    if (!queue) setStatus('ready', 'Playlist captured. Ready to download.');
    return;
  }
  try {
    const json = JSON.parse(text);
    const opened =
      json.format === 'aesgcm-v1' ? await openBootstrap(json, msg.url) : json;
    if (opened.preissued && opened.preissued.playlist) {
      cap.playlistUrl = opened.preissued.playlist;
      cap.videoHash = opened.video || cap.videoHash;
      if (!queue) setStatus('ready', 'Grant captured. Ready to download.');
    } else if (opened.turnstileEnabled && !queue) {
      setStatus('waiting', 'Player has not received a grant yet. Press play.');
    }
  } catch (_) {
    // Not JSON we care about.
  }
}

function currentCapture(st) {
  const hash = hashOf(st.embedUrl);
  if (hash && st.captures[hash]) return st.captures[hash];
  const all = Object.values(st.captures);
  return all.find((c) => c.playlistUrl || c.playlistText) || null;
}

// ---------- download one resolved episode ----------
async function setRefererRules(hosts, referer) {
  const old = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = old.map((r) => r.id);
  const addRules = hosts.map((host, i) => ({
    id: i + 1,
    priority: 1,
    action: {
      type: 'modifyHeaders',
      requestHeaders: [
        { header: 'referer', operation: 'set', value: referer },
      ],
    },
    condition: {
      urlFilter: '||' + host + '^',
      resourceTypes: ['xmlhttprequest', 'other'],
    },
  }));
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds,
    addRules,
  });
}

async function ensureOffscreen() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
  });
  if (contexts.length) return;
  await chrome.offscreen.createDocument({
    url: 'offscreen.html',
    reasons: ['BLOBS'],
    justification: 'Assemble downloaded episode segments into one file.',
  });
}

function sanitizeBase(title) {
  return (
    (title || 'episode')
      .replace(/\s*[-–|].*$/, '')
      .replace(/[\\/*?:"<>|]/g, '')
      .trim()
      .replace(/\s+/g, '.') || 'episode'
  );
}

async function downloadCapture(cap, filename, label) {
  const embedUrl = cap.embedUrl || 'https://embed15.streamc.xyz/';
  let text = cap.playlistText;
  if (!text) {
    await setRefererRules([new URL(cap.playlistUrl).host], embedUrl);
    const resp = await fetch(cap.playlistUrl);
    if (!resp.ok) throw new Error('playlist fetch HTTP ' + resp.status);
    text = await resp.text();
  }
  if (text.includes('#ENC-AESGCM')) {
    const videoHash = cap.videoHash || hashOf(embedUrl);
    if (!videoHash) throw new Error('video hash unknown');
    text = await decryptPlaylist(text, videoHash);
  }
  const base = cap.playlistUrl || embedUrl;
  const segments = text
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => new URL(l, base).href);
  if (!segments.length) throw new Error('playlist has no segments');
  const hosts = [...new Set(segments.map((s) => new URL(s).host))];
  await setRefererRules(hosts, embedUrl);
  await ensureOffscreen();
  const id = ++downloadSeq;
  setStatus('working', label + ': downloading ' + segments.length + ' segments…');
  const done = new Promise((resolve, reject) =>
    downloadWaiters.set(id, { resolve, reject, label })
  );
  chrome.runtime.sendMessage({
    type: 'offscreen-download',
    id,
    segments,
    filename,
  });
  return done;
}

// ---------- batch queue ----------
async function waitForCapture(tabId, hash, timeoutMs) {
  const st = stateFor(tabId);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const cap = st.captures[hash];
    if (cap && (cap.playlistUrl || cap.playlistText)) return cap;
    if (queue && queue.cancelled) throw new Error('cancelled');
    await sleep(500);
  }
  return null;
}

async function runQueue(tabId, items) {
  const st = stateFor(tabId);
  queue = { tabId, items, index: 0, cancelled: false, done: 0, failed: 0, failures: [] };
  const base = sanitizeBase(st.title);
  for (let i = 0; i < items.length; i++) {
    if (queue.cancelled) break;
    queue.index = i;
    const item = items[i];
    const label =
      'EP ' + item.name + ' (' + (i + 1) + '/' + items.length + ')';
    try {
      let cap = st.captures[item.hash];
      if (!cap || (!cap.playlistUrl && !cap.playlistText)) {
        setStatus('working', label + ': loading player for grant…');
        for (let attempt = 0; attempt < 2 && !cap; attempt++) {
          chrome.tabs
            .sendMessage(tabId, { type: 'load-episode', embed: item.embed })
            .catch(() => {});
          cap = await waitForCapture(tabId, item.hash, 45000);
        }
        if (!cap) throw new Error('no grant captured (player did not load?)');
      }
      cap.embedUrl = cap.embedUrl || item.embed;
      const epNum = String(item.name).replace(/[^\d]/g, '') || String(i + 1);
      // One folder per movie inside Chrome's download folder, episodes
      // inside it — same layout as the desktop app.
      const filename =
        base + '/' + base + '.EP' + epNum.padStart(2, '0') + '.ts';
      await downloadCapture(cap, filename, label);
      queue.done++;
    } catch (e) {
      if (queue.cancelled) break;
      queue.failed++;
      queue.failures.push(label + ': ' + (e.message || e));
      setStatus(
        'working',
        label + ' failed: ' + (e.message || e) + ' — continuing…'
      );
      await sleep(1500);
    }
  }
  const summary =
    (queue.cancelled
      ? 'Queue cancelled: ' + queue.done + ' done, ' + queue.failed + ' failed.'
      : 'Queue finished: ' + queue.done + ' done, ' + queue.failed + ' failed.') +
    (queue.failures.length ? ' Failures: ' + queue.failures.join(' | ') : '');
  queue = null;
  setStatus('done', summary);
}

// ---------- messaging ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab && sender.tab.id;
  if (msg.type === 'hello' && tabId != null) {
    const st = stateFor(tabId);
    if (/streamc\.xyz/.test(msg.pageUrl || '')) st.embedUrl = msg.pageUrl;
    if (msg.title && !/streamc/.test(msg.pageUrl || '')) st.title = msg.title;
  } else if (msg.type === 'episodes' && tabId != null) {
    const st = stateFor(tabId);
    st.servers = msg.servers;
    if (msg.title) st.title = msg.title;
  } else if (msg.type === 'capture' && tabId != null) {
    handleCapture(tabId, msg);
  } else if (msg.type === 'get-state') {
    const st = stateFor(msg.tabId);
    if (!st.servers && msg.tabId != null) {
      chrome.tabs
        .sendMessage(msg.tabId, { type: 'report-episodes' })
        .catch(() => {});
    }
    const cap = currentCapture(st);
    sendResponse({
      status,
      ready: !!cap,
      title: st.title || '',
      servers: (st.servers || []).map((s) => ({
        name: s.name,
        episodes: (s.list || []).map((e) => ({
          name: e.name,
          embed: e.embed,
          hash: hashOf(e.embed),
        })),
      })),
      queueActive: !!queue,
      bootstrapReqKeys: st.bootstrapReqKeys || [],
    });
    return true;
  } else if (msg.type === 'download') {
    const st = stateFor(msg.tabId);
    const cap = currentCapture(st);
    if (!cap) {
      setStatus('error', 'Nothing captured yet. Open the episode and press play first.');
    } else {
      const base = sanitizeBase(st.title);
      downloadCapture(cap, base + '/' + base + '.ts', 'Episode')
        .then((detail) => setStatus('done', detail))
        .catch((e) => setStatus('error', String(e.message || e)));
    }
  } else if (msg.type === 'download-queue') {
    if (queue) {
      setStatus('error', 'A queue is already running.');
    } else if (msg.items && msg.items.length) {
      runQueue(msg.tabId != null ? msg.tabId : tabId, msg.items);
    }
  } else if (msg.type === 'cancel-queue') {
    if (queue) queue.cancelled = true;
  } else if (msg.type === 'save-blob') {
    const w = downloadWaiters.get(msg.id);
    chrome.downloads
      .download({ url: msg.url, filename: msg.filename, saveAs: false })
      .then((downloadId) => {
        const onChanged = (delta) => {
          if (delta.id !== downloadId || !delta.state) return;
          if (delta.state.current === 'complete') {
            chrome.downloads.onChanged.removeListener(onChanged);
            if (w) {
              downloadWaiters.delete(msg.id);
              w.resolve(
                'Saved ' +
                  msg.filename +
                  ' (' +
                  (msg.bytes / 1048576).toFixed(1) +
                  ' MB)'
              );
            }
          } else if (delta.state.current === 'interrupted') {
            chrome.downloads.onChanged.removeListener(onChanged);
            if (w) {
              downloadWaiters.delete(msg.id);
              w.reject(
                new Error(
                  'save interrupted: ' +
                    (delta.error ? delta.error.current : 'unknown')
                )
              );
            }
          }
        };
        chrome.downloads.onChanged.addListener(onChanged);
      })
      .catch((e) => {
        if (w) {
          downloadWaiters.delete(msg.id);
          w.reject(new Error('save failed: ' + (e.message || e)));
        }
      });
  } else if (msg.type === 'progress') {
    const w = downloadWaiters.get(msg.id);
    setStatus('working', (w ? w.label + ': ' : '') + msg.detail);
  } else if (msg.type === 'done') {
    const w = downloadWaiters.get(msg.id);
    if (w) {
      downloadWaiters.delete(msg.id);
      w.resolve(msg.detail);
    }
  } else if (msg.type === 'failed') {
    const w = downloadWaiters.get(msg.id);
    if (w) {
      downloadWaiters.delete(msg.id);
      w.reject(new Error(msg.detail));
    }
  }
});
