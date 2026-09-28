import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig).catch((error: unknown) => {
  console.error(error);
  reportBootstrapFailure(error);
  renderBootstrapFallback();
});

// 全局拦截输入法候选词界面的 ESC 按键，防止误触发上层弹窗或抽屉的快捷关闭（例如 clr-modal）
// 由于 clr-modal 监听的是 keyup，且当输入法关闭候选词时，compositionend 通常先于 keyup 触发，
// 导致 keyup 时的 isComposing 变为 false。我们需要记录 IME 的状态和时间戳。
let isImeComposing = false;
let lastImeEscTime = 0;

window.addEventListener('compositionstart', () => { isImeComposing = true; }, true);
window.addEventListener('compositionend', () => { 
  isImeComposing = false; 
  lastImeEscTime = Date.now(); 
}, true);

window.addEventListener(
  'keydown',
  (event: KeyboardEvent) => {
    if (event.key === 'Escape' && (event.isComposing || isImeComposing || event.keyCode === 229)) {
      event.stopImmediatePropagation();
      lastImeEscTime = Date.now();
    }
  },
  true
);

window.addEventListener(
  'keyup',
  (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      const timeSinceIme = Date.now() - lastImeEscTime;
      // 如果输入法仍在组合，或者是紧随输入法结束之后的 ESC（100ms以内），则阻断事件
      if (event.isComposing || isImeComposing || event.keyCode === 229 || timeSinceIme < 100) {
        event.stopImmediatePropagation();
      }
    }
  },
  true
);

/**
 * bootstrap 失败时 DI 尚不可用，直接以内联 fetch 上报错误日志（静默、keepalive）
 */
function reportBootstrapFailure(error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  void fetch('/api/error-logs/report', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({ source: 'frontend', level: 'error', message, stack: stack ?? '' }),
  }).catch(() => {});
}

/**
 * bootstrap 失败的全屏兜底：应用样式可能未加载，使用内联样式渲染静态兜底 UI
 */
function renderBootstrapFallback(): void {
  document.body.innerHTML = `
    <div style="position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #ffffff; font-family: sans-serif; box-sizing: border-box; padding: 24px;">
      <h1 style="margin: 0 0 8px; font-size: 24px; color: #1f2d3d;">应用出错了</h1>
      <p style="margin: 0 0 24px; color: #565656; text-align: center;">很抱歉，程序遇到了一个意外问题，导致无法继续。</p>
      <button type="button" style="padding: 8px 24px; cursor: pointer;" onclick="location.reload()">刷新页面</button>
    </div>
  `;
}
