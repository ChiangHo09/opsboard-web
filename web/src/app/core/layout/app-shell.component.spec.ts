import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NavigationError, provideRouter, Router } from '@angular/router';
import { AppShellComponent } from './app-shell.component';
import { IdleTimeoutService } from '../auth/idle-timeout.service';
import { ErrorReportService } from '../error/error-report.service';
import { NavigationErrorService } from '../error/navigation-error.service';

describe('AppShellComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppShellComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(IdleTimeoutService).stop();
    TestBed.inject(HttpTestingController).verify();
  });

  it('创建时启动空闲超时监听，渲染 router-outlet', async () => {
    const idleTimeout = TestBed.inject(IdleTimeoutService);
    const startSpy = vi.spyOn(idleTimeout, 'start');

    const fixture = TestBed.createComponent(AppShellComponent);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(startSpy).toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).querySelector('router-outlet')).not.toBeNull();
  });

  it('搜索入口以 kbd 渲染平台对应的快捷键提示', async () => {
    const fixture = TestBed.createComponent(AppShellComponent);
    await fixture.whenStable();
    fixture.detectChanges();

    const hint = (fixture.nativeElement as HTMLElement).querySelector('kbd.search-trigger-hint');
    expect(hint).not.toBeNull();
    expect(hint!.textContent?.trim()).toMatch(/^(Command|Ctrl)\s{2}K$/);
  });

  it('用户名下拉含「修改密码」入口且位于「退出登录」之前', async () => {
    if (typeof Element.prototype.scrollIntoView !== 'function') {
      Element.prototype.scrollIntoView = () => {};
    }
    if (typeof globalThis.IntersectionObserver === 'undefined') {
      globalThis.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() {
          return [];
        }
        root = null;
        rootMargin = '';
        thresholds = [];
      } as unknown as typeof IntersectionObserver;
    }
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
    const fixture = TestBed.createComponent(AppShellComponent);
    await fixture.whenStable();
    fixture.detectChanges();

    const toggle = (fixture.nativeElement as HTMLElement).querySelector(
      'button.dropdown-toggle'
    ) as HTMLButtonElement;
    expect(toggle).not.toBeNull();
    toggle.click();
    fixture.detectChanges();

    const menu = Array.from(
      document.body.querySelectorAll('clr-dropdown-menu') as NodeListOf<HTMLElement>
    ).find((el) => (el.textContent ?? '').includes('修改密码'));
    expect(menu).toBeDefined();
    const itemTexts = Array.from(menu!.querySelectorAll('button')).map((button) =>
      (button.textContent ?? '').trim()
    );
    const passwordIndex = itemTexts.findIndex((text) => text.includes('修改密码'));
    const logoutIndex = itemTexts.findIndex((text) => text.includes('退出登录'));
    expect(passwordIndex).toBeGreaterThanOrEqual(0);
    expect(logoutIndex).toBeGreaterThanOrEqual(0);
    expect(passwordIndex).toBeLessThan(logoutIndex);
  });

  it('导航失败时内容区渲染区域兜底，点击「重试」清空错误态并重新导航', async () => {
    vi.spyOn(TestBed.inject(ErrorReportService), 'report').mockImplementation(() => {});
    const navError = TestBed.inject(NavigationErrorService);
    const navigateSpy = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

    const fixture = TestBed.createComponent(AppShellComponent);
    await fixture.whenStable();
    fixture.detectChanges();

    navError.handle(new NavigationError(1, '/app/tickets', new Error('chunk load failed')));
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('此模块加载失败');

    const retryButton = Array.from(el.querySelectorAll('button')).find(
      (button) => (button.textContent ?? '').trim() === '重试'
    );
    expect(retryButton).toBeDefined();
    retryButton!.click();
    fixture.detectChanges();

    expect(navError.navigationError()).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith('/app/tickets');
  });
});
