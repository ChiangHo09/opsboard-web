import { TestBed } from '@angular/core/testing';
import { ErrorFallbackComponent } from './error-fallback.component';

function buttonLabels(fixture: { nativeElement: HTMLElement }): string[] {
  return Array.from(fixture.nativeElement.querySelectorAll('button')).map((b) =>
    (b.textContent ?? '').trim()
  );
}

describe('ErrorFallbackComponent', () => {
  let reloadMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    reloadMock = vi.fn();
    vi.stubGlobal('location', { reload: reloadMock });
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function create(variant?: 'global' | 'local', hasRetry?: boolean) {
    const fixture = TestBed.createComponent(ErrorFallbackComponent);
    if (variant !== undefined) fixture.componentRef.setInput('variant', variant);
    if (hasRetry !== undefined) fixture.componentRef.setInput('hasRetry', hasRetry);
    fixture.detectChanges();
    return fixture;
  }

  it('默认 local 变体：渲染区域兜底文案，无重试时主按钮为「刷新页面」并触发 reload', () => {
    const fixture = create();
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('此模块加载失败');
    expect(text).toContain('请尝试重试或刷新页面');
    expect(text).not.toContain('应用出错了');
    expect(buttonLabels(fixture)).toEqual(['刷新页面']);

    fixture.nativeElement.querySelector('button')!.click();
    expect(reloadMock).toHaveBeenCalledTimes(1);
  });

  it('global 变体：渲染全屏兜底文案，主按钮为「刷新页面」并触发 reload', () => {
    const fixture = create('global');
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('应用出错了');
    expect(text).toContain('很抱歉，程序遇到了一个意外问题，导致无法继续。');
    expect(buttonLabels(fixture)).toEqual(['刷新页面']);

    fixture.nativeElement.querySelector('button')!.click();
    expect(reloadMock).toHaveBeenCalledTimes(1);
  });

  it('local 变体 hasRetry 时主按钮切换为「重试」，点击触发 retry 输出且不 reload', () => {
    const fixture = create('local', true);
    const emitted: number[] = [];
    fixture.componentInstance.retry.subscribe(() => emitted.push(1));

    expect(buttonLabels(fixture)).toEqual(['重试', '刷新页面']);

    const buttons = fixture.nativeElement.querySelectorAll('button');
    buttons[0].click();
    buttons[1].click();
    expect(emitted.length).toBe(1);
    expect(reloadMock).toHaveBeenCalledTimes(1);
  });

  it('global 变体 hasRetry 时主按钮保持「刷新页面」，并列「重试」触发 retry 输出', () => {
    const fixture = create('global', true);
    let retryCount = 0;
    fixture.componentInstance.retry.subscribe(() => (retryCount += 1));

    expect(buttonLabels(fixture)).toEqual(['刷新页面', '重试']);

    const buttons = fixture.nativeElement.querySelectorAll('button');
    buttons[0].click();
    buttons[1].click();
    expect(reloadMock).toHaveBeenCalledTimes(1);
    expect(retryCount).toBe(1);
  });
});
