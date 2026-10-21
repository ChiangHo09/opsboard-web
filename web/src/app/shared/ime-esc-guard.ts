/**
 * 全局拦截输入法候选词界面的 ESC 按键，防止误触发上层弹窗或抽屉的快捷关闭（例如 clr-modal）。
 * clr-modal 在 document.body 上监听 keyup（见 @clr/angular 的 clr-angular-modal.mjs），
 * 因此必须在事件冒泡到 body 之前拦截。
 *
 * 平台时序差异（以微软拼音按 ESC 取消候选词为例）：
 * - macOS：keyup 时 isComposing 仍为 true（或 keyCode 仍为 229），keyup 自身携带 IME 信号，可直接判定拦截；
 * - Windows（Chromium）：keydown（isComposing=true，keyCode=229）→ compositionend → keyup，
 *   此时 keyup 上报真实 VK_ESCAPE=27 且 isComposing=false，keyup 自身不含任何 IME 信号。
 *
 * 因此引入 pendingImeEscKeyup 标志与 keydown 严格配对：只要本次 ESC 序列的 keydown 阶段
 * 被判定为输入法 ESC，其配对的 keyup 必然拦截，与按键停留时长无关；用户按住 ESC 的自然
 * 时长（约 80~150ms）可能超过 100ms 时间窗，所以 pending 优先于一切时间判定。
 */

let isImeComposing = false;
// 标记 keydown 阶段已拦截的输入法 ESC，等待配对的 keyup 消费；优先于时间窗口兜底判定
let pendingImeEscKeyup = false;
let lastImeEscTime = 0;

/**
 * 安装全局输入法 ESC 拦截器（window 捕获阶段），返回卸载函数
 */
export function installImeEscGuard(): () => void {
  const onCompositionStart = (): void => {
    isImeComposing = true;
  };

  const onCompositionEnd = (): void => {
    // Windows 上 compositionend 先于 keyup 触发，keyup 时 isImeComposing 已为 false，
    // 只能靠 lastImeEscTime 时间窗与 pending 标志兜底
    isImeComposing = false;
    lastImeEscTime = Date.now();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') {
      // ESC 序列被其他按键打断，清除 pending 防止标志悬挂到之后无关的 ESC keyup
      pendingImeEscKeyup = false;
      return;
    }
    if (event.isComposing || isImeComposing || event.keyCode === 229) {
      event.stopImmediatePropagation();
      pendingImeEscKeyup = true;
      lastImeEscTime = Date.now();
    }
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') {
      return;
    }
    const imeEscSignal =
      event.isComposing ||
      isImeComposing ||
      event.keyCode === 229 ||
      Date.now() - lastImeEscTime < 100;
    // pending 标志优先：Windows 下按住 ESC 超过 100ms 时时间窗已失效，只能靠配对标志拦截
    if (pendingImeEscKeyup || imeEscSignal) {
      event.stopImmediatePropagation();
      // pending 与 keyup 一一配对，消费后立即复位
      pendingImeEscKeyup = false;
    }
  };

  window.addEventListener('compositionstart', onCompositionStart, true);
  window.addEventListener('compositionend', onCompositionEnd, true);
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);

  return () => {
    window.removeEventListener('compositionstart', onCompositionStart, true);
    window.removeEventListener('compositionend', onCompositionEnd, true);
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('keyup', onKeyUp, true);
  };
}
