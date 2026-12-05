# Stepless Zoom · 无极缩放

一个 28KB 的浏览器扩展，把网页缩放从「固定档位」变成「任意百分比」。

Chrome / Edge 内置的 `Ctrl` + `+/-` 只能走 100 → 110 → 125 → 150 这样的档位，一步跨太大：
100% 看着费劲，125% 又太挤。这个扩展调用 `chrome.tabs.setZoom()` 的浮点参数，
让 108%、113%、117% 这种值随便停。

## 安装

1. 下载或 clone 本仓库
2. 打开 `chrome://extensions` 或 `edge://extensions`
3. 右上角开启「开发者模式」
4. 点「加载已解压的扩展程序」，选择本目录

## 用法

| 操作 | 效果 |
| --- | --- |
| `Alt` + 滚轮 | 连续缩放，右上角显示当前百分比 |
| `Ctrl` + `Shift` + 滚轮 | 同上（备选，给 Alt 被占用的场景） |
| 点击工具栏图标 | 滑块 + 预设值面板 |
| 面板里按 `←` `→` | 微调 1%（按住 `Shift` 为 10%） |

每个网站的比例会单独记住，下次打开自动恢复。

## 原理

浏览器的内置缩放走的是一张写死的档位表，而 `chrome.tabs.setZoom(tabId, factor)`
的 `factor` 接受 0.25 ~ 5 之间的任意浮点数——扩展走的是同一个缩放通道，只是绕开了档位。

- `content.js` 用 `capture: true` + `passive: false` 抢在页面之前处理滚轮，
  所以地图、画布这类自己吃滚轮事件的页面也能生效。
- 滚轮增量 `deltaY * 0.0002`，鼠标一格约 2%，触控板的连续小增量则会非常细腻。
- 比例存在 `chrome.storage.local`，按 hostname 索引，`tabs.onUpdated` 时套回。

## 文件

```
manifest.json     MV3 清单，权限只需要 storage
background.js     缩放逻辑 + 按站点记忆
content.js        滚轮拦截 + 百分比气泡
popup.html/js     工具栏面板
icons/            16 / 32 / 48 / 128
```

## 已知限制

- `chrome://`、扩展页等浏览器内部页面无法缩放，面板会提示「此页面不支持缩放」。
- 如果浏览器启动时用过 `--force-device-scale-factor`，扩展的 100% 是相对那个基准的，两者会叠加。
- 只做了 Chromium 系（Chrome / Edge / Brave 等），Firefox 需要另改 manifest 和 API。

## License

MIT
