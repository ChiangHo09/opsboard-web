import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installImeEscGuard } from './ime-esc-guard';

/**
 * jsdom 的 KeyboardEvent 构造器不支持 isComposing / keyCode 初始化（keyCode 恒为 0），
 * 需要在实例上用 defineProperty 覆盖，模拟真实浏览器对组合输入按键的上报。
 */
function createKeyEvent(
  type: 'keydown' | 'keyup',
  key: string,
  options: { isComposing?: boolean; keyCode?: number } = {}
): KeyboardEvent {
  const event = new KeyboardEvent(type, { key, bubbles: true, cancelable: true });
  Object.defineProperty(event, 'isComposing', { value: options.isComposing ?? false });
  Object.defineProperty(event, 'keyCode', { value: options.keyCode ?? 0 });
  return event;
}

describe('installImeEscGuard', () => {
  let uninstall: () => void;
  // 模拟 clr-modal 在 document.body 上监听 keyup 的行为
  const modalKeyupListener = vi.fn<(event: Event) => void>();

  beforeEach(() => {
    vi.useFakeTimers();
    uninstall = installImeEscGuard();
    modalKeyupListener.mockClear();
    document.body.addEventListener('keyup', modalKeyupListener);
  });

  afterEach(() => {
    document.body.removeEventListener('keyup', modalKeyupListener);
    uninstall();
    vi.useRealTimers();
  });

  it('Windows 时序：compositionend 后按住 ESC 超过 100ms 的 keyup 仍被拦截', () => {
    // 微软拼音取消候选词的 Chromium 时序：
    // keydown(isComposing=true, keyCode=229) → compositionend → keyup(isComposing=false, keyCode=27)
    document.body.dispatchEvent(new Event('compositionstart', { bubbles: true }));

    const keydown = createKeyEvent('keydown', 'Escape', { isComposing: true, keyCode: 229 });
    vi.spyOn(keydown, 'stopImmediatePropagation');
    document.body.dispatchEvent(keydown);
    expect(keydown.stopImmediatePropagation).toHaveBeenCalled();

    document.body.dispatchEvent(new Event('compositionend', { bubbles: true }));

    // 用户按住 ESC 150ms 后松开，超过 100ms 时间窗，keyup 只能靠 pendingImeEscKeyup 配对标志拦截
    vi.advanceTimersByTime(150);

    const keyup = createKeyEvent('keyup', 'Escape', { isComposing: false, keyCode: 27 });
    vi.spyOn(keyup, 'stopImmediatePropagation');
    document.body.dispatchEvent(keyup);

    expect(keyup.stopImmediatePropagation).toHaveBeenCalled();
    expect(modalKeyupListener).not.toHaveBeenCalled();
  });

  it('普通 ESC（无输入法参与）完全放行，冒泡到 document.body', () => {
    // 本用例自身不产生 lastImeEscTime 记录，key 处判定依赖残留时间戳：上一用例可能留下
    // 距当前不足 100ms 的记录，先推进时钟确保时间窗兜底彻底过期，只验证放行路径
    vi.advanceTimersByTime(1000);

    const keydown = createKeyEvent('keydown', 'Escape', { isComposing: false, keyCode: 27 });
    vi.spyOn(keydown, 'stopImmediatePropagation');
    document.body.dispatchEvent(keydown);

    const keyup = createKeyEvent('keyup', 'Escape', { isComposing: false, keyCode: 27 });
    vi.spyOn(keyup, 'stopImmediatePropagation');
    document.body.dispatchEvent(keyup);

    expect(keydown.stopImmediatePropagation).not.toHaveBeenCalled();
    expect(keyup.stopImmediatePropagation).not.toHaveBeenCalled();
    expect(modalKeyupListener).toHaveBeenCalledTimes(1);
  });

  it('二次 ESC：IME ESC 被拦截后，随后的普通 ESC 正常放行', () => {
    // 第一对：IME ESC，keydown 与 keyup 均应被拦截
    document.body.dispatchEvent(new Event('compositionstart', { bubbles: true }));
    document.body.dispatchEvent(
      createKeyEvent('keydown', 'Escape', { isComposing: true, keyCode: 229 })
    );
    document.body.dispatchEvent(new Event('compositionend', { bubbles: true }));
    document.body.dispatchEvent(
      createKeyEvent('keyup', 'Escape', { isComposing: false, keyCode: 27 })
    );
    expect(modalKeyupListener).not.toHaveBeenCalled();

    // 真实场景中用户两次按键的间隔必然超过 100ms 时间窗
    vi.advanceTimersByTime(200);

    // 第二对：普通 ESC（27/27，无任何输入法信号），应放行
    document.body.dispatchEvent(
      createKeyEvent('keydown', 'Escape', { isComposing: false, keyCode: 27 })
    );
    document.body.dispatchEvent(
      createKeyEvent('keyup', 'Escape', { isComposing: false, keyCode: 27 })
    );

    // 只有第二对的 keyup 冒泡到了 document.body
    expect(modalKeyupListener).toHaveBeenCalledTimes(1);
  });

  it('keyup 兜底判定：keyup 自身携带 IME 信号（isComposing=true 或 keyCode=229）时拦截', () => {
    // 场景 A：keyup 时 isComposing=true（macOS 等平台的时序）
    document.body.dispatchEvent(new Event('compositionstart', { bubbles: true }));
    const keyupComposing = createKeyEvent('keyup', 'Escape', { isComposing: true, keyCode: 27 });
    vi.spyOn(keyupComposing, 'stopImmediatePropagation');
    document.body.dispatchEvent(keyupComposing);
    expect(keyupComposing.stopImmediatePropagation).toHaveBeenCalled();

    document.body.dispatchEvent(new Event('compositionend', { bubbles: true }));

    // 场景 B：keyup keyCode=229（旧式 IME 上报）
    const keyup229 = createKeyEvent('keyup', 'Escape', { isComposing: false, keyCode: 229 });
    vi.spyOn(keyup229, 'stopImmediatePropagation');
    document.body.dispatchEvent(keyup229);
    expect(keyup229.stopImmediatePropagation).toHaveBeenCalled();

    expect(modalKeyupListener).not.toHaveBeenCalled();
  });

  it('标志悬挂：IME ESC keydown 后被字符键打断，随后的普通 ESC keyup 放行', () => {
    document.body.dispatchEvent(new Event('compositionstart', { bubbles: true }));
    // IME ESC keydown：pendingImeEscKeyup 被置为 true
    document.body.dispatchEvent(
      createKeyEvent('keydown', 'Escape', { isComposing: true, keyCode: 229 })
    );
    // 字符键打断 ESC 序列：pending 应被清除，防止悬挂
    document.body.dispatchEvent(
      createKeyEvent('keydown', 'a', { isComposing: true, keyCode: 229 })
    );
    document.body.dispatchEvent(new Event('compositionend', { bubbles: true }));
    // 推进时间使 100ms 时间窗过期，排除时间窗兜底的干扰：若 pending 未被清除，此处 keyup 仍会被拦截
    vi.advanceTimersByTime(200);

    const keyup = createKeyEvent('keyup', 'Escape', { isComposing: false, keyCode: 27 });
    vi.spyOn(keyup, 'stopImmediatePropagation');
    document.body.dispatchEvent(keyup);

    expect(keyup.stopImmediatePropagation).not.toHaveBeenCalled();
    expect(modalKeyupListener).toHaveBeenCalledTimes(1);
  });
});
