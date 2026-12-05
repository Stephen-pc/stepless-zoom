// 无极缩放 —— 后台逻辑
// 关键点：chrome.tabs.setZoom 接受任意浮点数（0.25 ~ 5），
// 不像浏览器内置的 Ctrl+± 只能走固定档位。这就是"无极"的来源。

const MIN = 0.25;
const MAX = 5;
const EPS = 0.0005;

const clamp = (z) => Math.min(MAX, Math.max(MIN, Math.round(z * 1000) / 1000));

function hostOf(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.hostname : null;
  } catch {
    return null;
  }
}

async function readSites() {
  const { sites } = await chrome.storage.local.get('sites');
  return sites || {};
}

async function remember(host, zoom) {
  if (!host) return;
  const sites = await readSites();
  if (Math.abs(zoom - 1) < EPS) delete sites[host];
  else sites[host] = Math.round(zoom * 1000) / 1000;
  await chrome.storage.local.set({ sites });
}

async function currentZoom(tabId) {
  try {
    return await chrome.tabs.getZoom(tabId);
  } catch {
    return 1;
  }
}

async function applyZoom(tabId, zoom) {
  try {
    await chrome.tabs.setZoom(tabId, clamp(zoom));
    return true;
  } catch {
    return false; // chrome://、扩展页等不允许缩放
  }
}

// 页面加载时套用该站点记住的比例
chrome.tabs.onUpdated.addListener(async (tabId, info, tab) => {
  if (info.status !== 'loading') return;
  const host = hostOf(tab.url || '');
  if (!host) return;
  const sites = await readSites();
  const z = sites[host];
  if (typeof z === 'number' && Math.abs(z - 1) > EPS) applyZoom(tabId, z);
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // 1) 页面里 Alt+滚轮 传来的增量
  if (msg.type === 'wheel') {
    const tabId = sender.tab?.id;
    if (tabId == null) {
      reply({ ok: false });
      return;
    }
    (async () => {
      const cur = await currentZoom(tabId);
      // 鼠标滚轮一格 delta≈100 → 变化 2%；触控板小增量 → 细到几乎连续
      const next = clamp(cur + msg.delta * 0.0002);
      if (Math.abs(next - cur) < EPS) {
        reply({ ok: true, zoom: cur });
        return;
      }
      const ok = await applyZoom(tabId, next);
      if (ok) await remember(hostOf(sender.tab.url || ''), next);
      reply({ ok, zoom: next });
    })();
    return true;
  }

  // 2) 弹出面板要状态
  if (msg.type === 'getState') {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) {
        reply({ zoom: 1, host: null });
        return;
      }
      const host = hostOf(tab.url || '');
      const sites = await readSites();
      reply({
        zoom: await currentZoom(tab.id),
        host,
        saved: host ? sites[host] || null : null,
        canZoom: !!host,
      });
    })();
    return true;
  }

  // 3) 弹出面板设值
  if (msg.type === 'setZoom') {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) {
        reply({ ok: false });
        return;
      }
      const zoom = clamp(msg.zoom);
      const ok = await applyZoom(tab.id, zoom);
      if (ok) await remember(hostOf(tab.url || ''), zoom);
      reply({ ok, zoom });
    })();
    return true;
  }

  // 4) 重置为 100%
  if (msg.type === 'reset') {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) {
        reply({ ok: false });
        return;
      }
      const ok = await applyZoom(tab.id, 1);
      if (ok) await remember(hostOf(tab.url || ''), 1);
      reply({ ok, zoom: 1 });
    })();
    return true;
  }
});
