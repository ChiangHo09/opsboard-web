import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/notify/notification.service';
import { SecurityApiService } from '../security-api.service';
import { DeveloperOptionsTabComponent } from './developer-options-tab.component';

describe('DeveloperOptionsTabComponent', () => {
  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
  });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideNoopAnimations(),
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: AuthService, useValue: { triggerSessionTimeout: vi.fn() } },
        { provide: NotificationService, useValue: { notify: vi.fn(), error: vi.fn() } },
        { provide: SecurityApiService, useValue: { rotateKeys: vi.fn() } },
      ],
    });
  });

  function createFixture() {
    const fixture = TestBed.createComponent(DeveloperOptionsTabComponent);
    fixture.detectChanges();
    return fixture;
  }

  function clickButtonByText(fixture: ComponentFixture<DeveloperOptionsTabComponent>, text: string): void {
    const root = fixture.nativeElement as HTMLElement;
    const button = Array.from(root.querySelectorAll('button')).find(
      (b) => (b.textContent ?? '').trim() === text
    );
    expect(button).toBeDefined();
    button!.click();
    fixture.detectChanges();
  }

  function clickErrorOptionButton(fixture: ComponentFixture<DeveloperOptionsTabComponent>, title: string): void {
    const root = fixture.nativeElement as HTMLElement;
    const item = Array.from(root.querySelectorAll('.error-item')).find((el) =>
      (el.textContent ?? '').includes(title)
    );
    expect(item).toBeDefined();
    (item!.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
  }

  it('错误测试按钮清单包含「模块错误」且既有按钮保留', () => {
    const fixture = createFixture();
    const titles = Array.from(
      fixture.nativeElement.querySelectorAll('.error-item-title') as NodeListOf<HTMLElement>
    ).map((el) => (el.textContent ?? '').trim());

    expect(titles).toContain('模块错误 (Module Error)');
    expect(titles).toEqual([
      '渲染错误 (Render Error)',
      '模块错误 (Module Error)',
      '事件错误 (Event Error)',
      '异步错误 (Async Error)',
      '404 页面',
      '触发会话超时 (Session Timeout)',
    ]);
  });

  it('点击「模块错误」后内容区降级为模块加载失败，点击「重试」恢复内容', () => {
    const fixture = createFixture();
    expect(fixture.nativeElement.querySelector('app-error-fallback')).toBeNull();

    clickErrorOptionButton(fixture, '模块错误');

    expect(fixture.nativeElement.querySelector('app-error-fallback')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('此模块加载失败');
    expect(fixture.nativeElement.textContent).toContain('请尝试刷新或导航至其他页面。');
    expect(fixture.nativeElement.querySelector('.detail-content')).toBeNull();

    clickButtonByText(fixture, '重试');

    expect(fixture.nativeElement.querySelector('app-error-fallback')).toBeNull();
    expect(fixture.nativeElement.querySelector('.detail-content')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('异常与边界测试');
  });
});
