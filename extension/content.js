// Isolated-world bridge: forwards page-world captures to the background
// service worker, reports the episode list, and loads embed iframes on
// request so the player can obtain grants for queued episodes.
(() => {
  const isMoviePage = /phim\.nguonc\.com/.test(location.hostname);

  const hello = () => {
    const boot = document.getElementById('stream-bootstrap');
    chrome.runtime
      .sendMessage({
        type: 'hello',
        pageUrl: location.href,
        title: document.title,
        bootstrap: boot ? boot.textContent : null,
      })
      .catch(() => {});
  };
  hello();
  document.addEventListener('DOMContentLoaded', hello);
  setTimeout(hello, 3000);

  // Episode list: movie page carries data-episode-url -> JSON
  // {"servers":[{"name","list":[{name,slug,embed}]}]} (see root AGENTS.md).
  if (isMoviePage && window.top === window) {
    const reportEpisodes = async () => {
      const el = document.querySelector('[data-episode-url]');
      if (!el) return false;
      try {
        const resp = await fetch(el.getAttribute('data-episode-url'));
        const json = await resp.json();
        chrome.runtime
          .sendMessage({
            type: 'episodes',
            pageUrl: location.href,
            title: document.title,
            servers: json.servers || [],
          })
          .catch(() => {});
        return true;
      } catch (_) {
        return false;
      }
    };
    reportEpisodes();
    document.addEventListener('DOMContentLoaded', reportEpisodes);
    // Movie page renders late; keep trying for 30s, and on demand.
    let tries = 0;
    const poll = setInterval(async () => {
      tries++;
      if ((await reportEpisodes()) || tries > 15) clearInterval(poll);
    }, 2000);
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg.type === 'report-episodes') reportEpisodes();
    });
  }

  window.addEventListener('message', (ev) => {
    if (ev.source !== window || !ev.data || ev.data.__nguonc !== true) return;
    chrome.runtime
      .sendMessage({
        type: 'capture',
        pageUrl: location.href,
        title: document.title,
        url: ev.data.url,
        method: ev.data.method,
        reqKeys: ev.data.reqKeys,
        text: ev.data.text,
      })
      .catch(() => {});
  });

  // Batch queue: background asks us to load an episode's embed player in
  // a small iframe. The real player runs there (Turnstile included) and
  // the hook captures its grant, exactly like manual playback.
  let queueFrame = null;
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type !== 'load-episode' || !isMoviePage || window.top !== window)
      return;
    if (!queueFrame) {
      queueFrame = document.createElement('iframe');
      queueFrame.style.cssText =
        'position:fixed;right:8px;bottom:8px;width:320px;height:180px;' +
        'z-index:2147483647;border:2px solid #e50914;background:#000;';
      queueFrame.title = 'NguonC Downloader queue player';
      document.body.appendChild(queueFrame);
    }
    queueFrame.src = msg.embed;
  });
})();

// Status mirror: background status -> small overlay on the movie page.
(() => {
  if (!/phim\.nguonc\.com/.test(location.hostname) || window.top !== window)
    return;
  const show = (text) => {
    let el = document.getElementById('nguonc-ext-status');
    if (!el && document.body) {
      el = document.createElement('div');
      el.id = 'nguonc-ext-status';
      el.style.cssText =
        'position:fixed;left:8px;bottom:8px;z-index:2147483647;' +
        'background:#111;color:#0f0;padding:6px 10px;font:13px monospace;';
      document.body.appendChild(el);
    }
    if (el) {
      const line = 'NGUONC-EXT: ' + text;
      const lines = (el.textContent ? el.textContent.split('\n') : []).filter(
        (l) => l && l !== line
      );
      lines.push(line);
      el.textContent = lines.slice(-8).join('\n');
      el.style.whiteSpace = 'pre-wrap';
    }
  };
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'status')
      show(msg.status.phase + ' ' + msg.status.detail);
  });
})();
