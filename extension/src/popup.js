let tabId = null;
let servers = [];
let serverIdx = 0;
let episodesRenderedFor = '';

const $ = (id) => document.getElementById(id);

function renderEpisodes() {
  const server = servers[serverIdx];
  const key = server ? server.name + ':' + server.episodes.length : '';
  if (key === episodesRenderedFor) return;
  episodesRenderedFor = key;
  const box = $('episodes');
  box.innerHTML = '';
  if (!server) {
    box.style.display = 'none';
    $('selectRow').style.display = 'none';
    $('server').style.display = 'none';
    return;
  }
  const sel = $('server');
  sel.innerHTML = '';
  servers.forEach((s, i) => {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = s.name + ' (' + s.episodes.length + ' eps)';
    sel.appendChild(opt);
  });
  sel.value = serverIdx;
  sel.style.display = servers.length > 1 ? 'block' : 'none';
  server.episodes.forEach((ep, i) => {
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.dataset.idx = i;
    cb.addEventListener('change', updateQueueButton);
    label.appendChild(cb);
    label.appendChild(document.createTextNode(' EP ' + ep.name));
    box.appendChild(label);
  });
  box.style.display = 'block';
  $('selectRow').style.display = 'flex';
  updateQueueButton();
}

function selectedItems() {
  const server = servers[serverIdx];
  if (!server) return [];
  return [...document.querySelectorAll('#episodes input:checked')].map(
    (cb) => server.episodes[Number(cb.dataset.idx)]
  );
}

function updateQueueButton() {
  const n = selectedItems().length;
  $('downloadQueue').disabled = n === 0;
  $('downloadQueue').textContent = n
    ? 'Download selected (' + n + ')'
    : 'Download selected';
}

async function refresh() {
  if (tabId == null) return;
  const st = await chrome.runtime.sendMessage({ type: 'get-state', tabId });
  $('download').disabled = !st.ready || st.queueActive;
  $('cancelQueue').style.display = st.queueActive ? 'block' : 'none';
  if (st.servers && st.servers.length) {
    servers = st.servers;
    renderEpisodes();
  }
  if (st.status.detail) {
    $('status').textContent = st.status.detail;
  } else if (servers.length) {
    $('status').textContent =
      'Tick episodes and download, or press play and download the playing one.';
  } else {
    $('status').textContent =
      'No episode list yet. If you are on a movie page, refresh it (the extension only injects on page load), then reopen this popup.';
  }
  $('keys').textContent = st.bootstrapReqKeys.length
    ? 'Bootstrap request fields seen: ' + st.bootstrapReqKeys.join(', ')
    : '';
}

$('server').addEventListener('change', (e) => {
  serverIdx = Number(e.target.value);
  episodesRenderedFor = '';
  renderEpisodes();
});
$('selectAll').addEventListener('click', () => {
  document
    .querySelectorAll('#episodes input')
    .forEach((cb) => (cb.checked = true));
  updateQueueButton();
});
$('selectNone').addEventListener('click', () => {
  document
    .querySelectorAll('#episodes input')
    .forEach((cb) => (cb.checked = false));
  updateQueueButton();
});
$('download').addEventListener('click', async () => {
  $('download').disabled = true;
  await chrome.runtime.sendMessage({ type: 'download', tabId });
  refresh();
});
$('downloadQueue').addEventListener('click', async () => {
  const items = selectedItems();
  if (!items.length) return;
  $('downloadQueue').disabled = true;
  await chrome.runtime.sendMessage({ type: 'download-queue', tabId, items });
  refresh();
});
$('cancelQueue').addEventListener('click', async () => {
  await chrome.runtime.sendMessage({ type: 'cancel-queue' });
  refresh();
});

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab && tab.id;
  refresh();
  setInterval(refresh, 1000);
})();
