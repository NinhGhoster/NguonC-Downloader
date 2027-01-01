// Page-world hook (MAIN world, document_start): observe the player's own
// bootstrap / playlist traffic and hand copies to the content script.
// It never modifies requests or responses, and never solves any captcha:
// the player runs exactly as it would without the extension.
(() => {
  const MAX = 2 * 1024 * 1024;
  const interesting = (url, text) =>
    /streamc\.xyz/.test(url) ||
    (text &&
      (text.includes('aesgcm-v1') ||
        text.includes('#ENC-AESGCM') ||
        text.includes('#EXTM3U') ||
        text.includes('preissued')));

  const send = (url, method, reqKeys, text) => {
    if (!interesting(url, text)) return;
    window.postMessage(
      {
        __nguonc: true,
        kind: 'capture',
        url,
        method: method || 'GET',
        reqKeys: reqKeys || [],
        text: (text || '').slice(0, MAX),
      },
      '*'
    );
  };

  const bodyKeys = (body) => {
    try {
      if (typeof body === 'string') return Object.keys(JSON.parse(body));
    } catch (_) {}
    return [];
  };

  const origFetch = window.fetch;
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : input && input.url;
    const method = (init && init.method) || (input && input.method) || 'GET';
    const reqKeys = bodyKeys(init && init.body);
    const resp = await origFetch.apply(this, arguments);
    try {
      const clone = resp.clone();
      clone
        .text()
        .then((text) => send(url, method, reqKeys, text))
        .catch(() => {});
    } catch (_) {}
    return resp;
  };

  const OrigXHR = window.XMLHttpRequest;
  function HookedXHR() {
    const xhr = new OrigXHR();
    let url = '';
    let method = 'GET';
    let reqKeys = [];
    const origOpen = xhr.open;
    xhr.open = function (m, u) {
      method = m;
      url = u;
      return origOpen.apply(xhr, arguments);
    };
    const origSend = xhr.send;
    xhr.send = function (body) {
      reqKeys = bodyKeys(body);
      xhr.addEventListener('load', () => {
        try {
          send(url, method, reqKeys, xhr.responseText || '');
        } catch (_) {}
      });
      return origSend.apply(xhr, arguments);
    };
    return xhr;
  }
  HookedXHR.prototype = OrigXHR.prototype;
  window.XMLHttpRequest = HookedXHR;
})();
