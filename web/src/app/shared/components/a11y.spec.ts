import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Router } from '@angular/router';
import axe, { type Result } from 'axe-core';
import { DetailInputComponent } from './detail-input.component';
import { CustomSelectComponent } from './custom-select.component';
import { SearchableComboboxComponent } from './searchable-combobox.component';
import { ToastNotificationComponent } from './toast-notification.component';
import { NotificationService } from '../../core/notify/notification.service';
import { JumpFilterBarComponent } from './jump-filter-bar.component';
import { NoDataMessageComponent } from './no-data-message.component';
import { NotFoundComponent } from './not-found.component';
import { ErrorFallbackComponent } from './error-fallback.component';
import { AuthService } from '../../core/auth/auth.service';

/**
 * a11y 回归扫描（修复计划 6.3，工具 axe-core + vitest/jsdom）：
 * 对无路由/HTTP 依赖的共享组件做结构类可访问性断言。
 * jsdom 无布局引擎，color-contrast 等渲染类规则不适用，显式关闭并注明。
 */
const AXE_OPTIONS: axe.RunOptions = {
  rules: {
    // jsdom 无真实渲染与配色，对比度规则不可用（设计层对比度见报告 DIM-H-03）
    'color-contrast': { enabled: false },
  },
};

function formatViolations(violations: Result[]): string[] {
  return violations.map(
    (v) => `${v.id} (${v.impact ?? 'n/a'}): ${v.help} — ${v.nodes.length} 处; 例: ${v.nodes[0]?.target.join(' ')}`
  );
}

async function scan(container: Element): Promise<string[]> {
  const results = await axe.run(container, AXE_OPTIONS);
  return formatViolations(results.violations);
}

describe('a11y 扫描（axe-core）', () => {
  it('DetailInputComponent：label 关联与表单结构', async () => {
    const fixture = TestBed.configureTestingModule({
      imports: [DetailInputComponent],
    }).createComponent(DetailInputComponent);
    fixture.componentRef.setInput('label', '服务器名称');
    fixture.componentRef.setInput('required', true);
    fixture.detectChanges();

    expect(await scan(fixture.nativeElement)).toEqual([]);
  });

  it('CustomSelectComponent（下拉展开态）', async () => {
    const fixture = TestBed.configureTestingModule({
      imports: [CustomSelectComponent],
    }).createComponent(CustomSelectComponent);
    fixture.componentRef.setInput('options', [
      { codeValue: 'a', codeLabel: '甲' },
      { codeValue: 'b', codeLabel: '乙' },
    ]);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.clr-select-wrapper') as HTMLElement).dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true })
    );
    fixture.detectChanges();

    expect(await scan(fixture.nativeElement)).toEqual([]);
  });

  it('SearchableComboboxComponent（展开态，含 label 与清除按钮）', async () => {
    const fixture = TestBed.configureTestingModule({
      imports: [SearchableComboboxComponent],
    }).createComponent(SearchableComboboxComponent);
    fixture.componentRef.setInput('items', [
      { id: '1', name: '客户A' },
      { id: '2', name: '客户B' },
    ]);
    fixture.componentRef.setInput('label', '客户名称');
    fixture.componentRef.setInput('value', '1');
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('input') as HTMLInputElement).dispatchEvent(
      new Event('focus')
    );
    fixture.detectChanges();

    expect(await scan(fixture.nativeElement)).toEqual([]);
  });

  it('ToastNotificationComponent（含通知与关闭按钮）', async () => {
    const fixture = TestBed.configureTestingModule({
      imports: [ToastNotificationComponent],
    }).createComponent(ToastNotificationComponent);
    const service = TestBed.inject(NotificationService);
    service.error('删除失败');
    fixture.detectChanges();

    expect(await scan(fixture.nativeElement)).toEqual([]);
  });

  it('JumpFilterBarComponent（含筛选 chip 与关闭按钮）', async () => {
    const fixture = TestBed.configureTestingModule({
      imports: [JumpFilterBarComponent],
    }).createComponent(JumpFilterBarComponent);
    fixture.componentRef.setInput('jumpId', '12345');
    fixture.detectChanges();

    expect(await scan(fixture.nativeElement)).toEqual([]);
  });

  it('NoDataMessageComponent（空态图标）', async () => {
    const fixture = TestBed.configureTestingModule({
      imports: [NoDataMessageComponent],
    }).createComponent(NoDataMessageComponent);
    fixture.detectChanges();

    expect(await scan(fixture.nativeElement)).toEqual([]);
  });

  it('NotFoundComponent（404 页面：图标/标题/说明/按钮）', async () => {
    const fixture = TestBed.configureTestingModule({
      imports: [NotFoundComponent],
      providers: [
        { provide: Router, useValue: { navigateByUrl: vi.fn() } },
        { provide: AuthService, useValue: { isAuthenticated: signal(false) } },
      ],
    }).createComponent(NotFoundComponent);
    fixture.detectChanges();

    expect(await scan(fixture.nativeElement)).toEqual([]);
  });

  it('ErrorFallbackComponent（global 兜底：文案与刷新按钮）', async () => {
    const fixture = TestBed.configureTestingModule({
      imports: [ErrorFallbackComponent],
    }).createComponent(ErrorFallbackComponent);
    fixture.componentRef.setInput('variant', 'global');
    fixture.detectChanges();

    expect(await scan(fixture.nativeElement)).toEqual([]);
  });
});
