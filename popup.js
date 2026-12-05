const slider = document.getElementById('slider');
const pctEl = document.getElementById('pct');
const hostEl = document.getElementById('host');
const resetBtn = document.getElementById('reset');
const presets = document.getElementById('presets');

const MIN = 25;
const MAX = 300;

let timer = null;
let queued = null;

function paint(value) {
  const v = Math.min(MAX, Math.max(MIN, Math.round(value)));
  slider.value = v;
  pctEl.textContent = v;
  slider.style.setProperty('--pct', ((v - MIN) / (MAX - MIN)) * 100 + '%');
  [...presets.children].forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.z) === v);
  });
}

function send(zoom) {
  queued = zoom;
  if (timer) return;
  timer = setTimeout(async () => {
    timer = null;
    const z = queued;
    queued = null;
    if (z == null) return;
    try {
      await chrome.runtime.sendMessage({ type: 'setZoom', zoom: z / 100 });
    } catch {}
  }, 60);
}

slider.addEventListener('input', () => {
  const v = Number(slider.value);
  paint(v);
  send(v);
});

presets.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-z]');
  if (!btn) return;
  const v = Number(btn.dataset.z);
  paint(v);
  send(v);
});

resetBtn.addEventListener('click', async () => {
  paint(100);
  try {
    await chrome.runtime.sendMessage({ type: 'reset' });
  } catch {}
});

// 方向键微调 1%（range 原生支持），Shift 加速
slider.addEventListener('keydown', (e) => {
  const step = e.shiftKey ? 10 : 1;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
    e.preventDefault();
    paint(Number(slider.value) - step);
    send(Number(slider.value));
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
    e.preventDefault();
    paint(Number(slider.value) + step);
    send(Number(slider.value));
  }
});

(async () => {
  try {
    const st = await chrome.runtime.sendMessage({ type: 'getState' });
    if (!st) return;
    if (st.host) {
      hostEl.textContent = st.host;
      hostEl.title = st.host;
    } else {
      hostEl.textContent = '此页面不支持缩放';
    }
    paint((st.zoom || 1) * 100);
    if (!st.canZoom) {
      slider.disabled = true;
      resetBtn.disabled = true;
    }
  } catch {
    hostEl.textContent = '无法读取当前标签页';
  }
  slider.focus();
})();
