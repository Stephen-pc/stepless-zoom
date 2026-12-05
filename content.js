// 无极缩放 —— 页面侧：捕获 Alt+滚轮 / Ctrl+Shift+滚轮，转成连续增量
// 用 capture + passive:false，抢在页面自己的滚轮逻辑（地图、画布）之前处理。

(() => {
  if (window.__steplessZoomLoaded) return;
  window.__steplessZoomLoaded = true;

  let acc = 0;
  let frame = null;
  let ui = null;
  let uiTimer = null;

  // 轻量提示气泡，用 shadow DOM 隔离，避免被页面样式污染
  function flash(text) {
    if (!ui) {
      const host = document.createElement('div');
      host.style.cssText =
        'all:initial;position:fixed;top:18px;right:18px;z-index:2147483647;pointer-events:none;';
      const shadow = host.attachShadow({ mode: 'open' });
      shadow.innerHTML = `
        <style>
          .pill {
            font: 600 13px/1 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
            color: #fff;
            background: rgba(20, 20, 24, .82);
            backdrop-filter: blur(12px);
            border: 1px solid rgba(255, 255, 255, .14);
            border-radius: 999px;
            padding: 9px 15px;
            box-shadow: 0 8px 24px rgba(0, 0, 0, .28);
            opacity: 0;
            transform: translateY(-6px) scale(.96);
            transition: opacity .16s ease, transform .16s ease;
            white-space: nowrap;
          }
          .pill.on { opacity: 1; transform: translateY(0) scale(1); }
        </style>
        <div class="pill"></div>`;
      ui = shadow.querySelector('.pill');
      document.documentElement.appendChild(host);
    }
    ui.textContent = text;
    ui.classList.add('on');
    clearTimeout(uiTimer);
    uiTimer = setTimeout(() => ui.classList.remove('on'), 900);
  }

  function flush() {
    frame = null;
    if (!acc) return;
    const delta = acc;
    acc = 0;
    chrome.runtime.sendMessage({ type: 'wheel', delta }).then(
      (res) => {
        if (res && typeof res.zoom === 'number') {
          flash(Math.round(res.zoom * 1000) / 10 + '%');
        }
      },
      () => {} // 扩展被重载时静默失败
    );
  }

  window.addEventListener(
    'wheel',
    (e) => {
      const altOnly = e.altKey && !e.ctrlKey && !e.metaKey;
      const ctrlShift = e.ctrlKey && e.shiftKey;
      if (!altOnly && !ctrlShift) return;

      e.preventDefault();
      e.stopPropagation();

      // deltaY 向上为负 = 放大
      acc += -e.deltaY;
      if (!frame) frame = requestAnimationFrame(flush);
    },
    { passive: false, capture: true }
  );
})();
