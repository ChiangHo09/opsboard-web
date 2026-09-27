import { Component, input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, ParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { BaseListPageComponent, DataGridColumn } from './base-list-page.component';
import { ErrorReportService } from '../../core/error/error-report.service';
import { NotificationService } from '../../core/notify/notification.service';

interface TestRow {
  id: string;
  name: string;
}

@Component({
  standalone: true,
  template: `<div class="fake-detail">详情: {{ item()?.name }}</div>`,
})
class FakeDetailComponent {
  readonly item = input<TestRow | null>(null);
}

@Component({
  standalone: true,
  imports: [BaseListPageComponent],
  template: `
    <app-base-list-page
      title="测试列表"
      [columns]="columns"
      [fetchPage]="fetchPage"
      [initialSearchParams]="initialSearchParams"
      [DetailContentComponent]="DetailContentComponent"
      [fetchDetail]="fetchDetail"
    />
  `,
})
class TestHostComponent {
  readonly columns: DataGridColumn<TestRow>[] = [{ id: 'name', label: '名称', field: 'name' }];
  initialSearchParams: Record<string, unknown> = {};
  readonly DetailContentComponent = FakeDetailComponent;
  fetchPage: (
    page: number,
    rowsPerPage: number,
    params: Record<string, unknown>
  ) => Promise<{ data: TestRow[]; total: number }> = () => Promise.resolve({ data: [], total: 0 });
  fetchDetail?: (id: string) => Promise<TestRow>;
}

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve));
}

describe('BaseListPageComponent 错误兜底与重试', () => {
  let reportMock: ReturnType<typeof vi.fn>;
  let errorToastMock: ReturnType<typeof vi.fn>;

  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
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
  });

  beforeEach(() => {
    reportMock = vi.fn();
    errorToastMock = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideNoopAnimations(),
        { provide: ErrorReportService, useValue: { report: reportMock } },
        {
          provide: NotificationService,
          useValue: {
            info: vi.fn(),
            success: vi.fn(),
            warning: vi.fn(),
            error: errorToastMock,
          },
        },
      ],
    });
  });

  interface HostSetup {
    fetchPage?: TestHostComponent['fetchPage'];
    fetchDetail?: (id: string) => Promise<TestRow>;
    initialSearchParams?: Record<string, unknown>;
    queryParams?: Record<string, string>;
  }

  function fakeActivatedRoute(queryParams: Record<string, string>) {
    const paramMap$ = new BehaviorSubject<ParamMap>(convertToParamMap(queryParams));
    return {
      snapshot: { queryParamMap: convertToParamMap(queryParams) },
      queryParamMap: paramMap$.asObservable(),
      _paramMap$: paramMap$,
    };
  }

  async function createHost(setup: HostSetup = {}) {
    const route = fakeActivatedRoute(setup.queryParams ?? {});
    TestBed.configureTestingModule({
      providers: [{ provide: ActivatedRoute, useValue: route }],
    });
    const fixture = TestBed.createComponent(TestHostComponent);
    if (setup.fetchPage) fixture.componentInstance.fetchPage = setup.fetchPage;
    if (setup.fetchDetail) fixture.componentInstance.fetchDetail = setup.fetchDetail;
    if (setup.initialSearchParams) {
      fixture.componentInstance.initialSearchParams = setup.initialSearchParams;
    }
    fixture.detectChanges();
    await fixture.whenStable();
    await flushMicrotasks();
    fixture.detectChanges();
    return { fixture, route };
  }

  function listPageOf(fixture: ComponentFixture<TestHostComponent>) {
    return fixture.debugElement.query(By.directive(BaseListPageComponent))
      .componentInstance as BaseListPageComponent<TestRow, Record<string, unknown>>;
  }

  function fallbackOf(fixture: ComponentFixture<TestHostComponent>): HTMLElement | null {
    return fixture.nativeElement.querySelector('app-error-fallback');
  }

  function clickButton(fixture: ComponentFixture<TestHostComponent>, label: string): void {
    const button = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button')
    ).find((b) => (b.textContent ?? '').trim() === label);
    expect(button).toBeDefined();
    button!.click();
    fixture.detectChanges();
  }

  it('取数成功时渲染表格数据，loadData 按当前分页与搜索参数请求', async () => {
    const rows = [
      { id: '1', name: '测试行A' },
      { id: '2', name: '测试行B' },
    ];
    const fetchPage = vi.fn(() => Promise.resolve({ data: rows, total: 2 }));
    const { fixture } = await createHost({ fetchPage });

    expect(fetchPage).toHaveBeenCalledWith(1, 15, {});
    const listPage = listPageOf(fixture);
    expect(listPage.rows()).toEqual(rows);
    expect(listPage.totalItems()).toBe(2);
    expect(fallbackOf(fixture)).toBeNull();
    expect(errorToastMock).not.toHaveBeenCalled();
    expect(reportMock).not.toHaveBeenCalled();
  });

  it('取数失败时列表区域显示区域兜底并上报，点击「重试」重新取数并恢复表格', async () => {
    const fetchPage = vi
      .fn()
      .mockImplementationOnce(() => Promise.reject(new Error('load-boom')))
      .mockImplementationOnce(() =>
        Promise.resolve({ data: [{ id: '1', name: '恢复行' }], total: 1 })
      );
    const { fixture } = await createHost({ fetchPage });

    const fallback = fallbackOf(fixture);
    expect(fallback).not.toBeNull();
    expect(fallback!.textContent).toContain('此模块加载失败');
    expect(reportMock).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'error', message: 'load-boom' })
    );
    expect(errorToastMock).toHaveBeenCalled();

    clickButton(fixture, '重试');
    await flushMicrotasks();
    fixture.detectChanges();

    expect(fetchPage).toHaveBeenCalledTimes(2);
    const listPage = listPageOf(fixture);
    expect(listPage.rows()).toEqual([{ id: '1', name: '恢复行' }]);
    expect(fallbackOf(fixture)).toBeNull();
  });

  it('详情加载失败时详情区域显示区域兜底替代原单行文案，点击「重试」重新拉取详情', async () => {
    const fetchDetail = vi
      .fn()
      .mockImplementationOnce(() => Promise.reject(new Error('detail-boom')))
      .mockImplementationOnce(() => Promise.resolve({ id: '1', name: '详情行' }));
    const { fixture } = await createHost({
      fetchPage: () => Promise.resolve({ data: [{ id: '1', name: '列表行' }], total: 1 }),
      fetchDetail,
    });

    const listPage = listPageOf(fixture);
    listPage.onRowClick({ id: '1', name: '列表行' });
    fixture.detectChanges();
    await flushMicrotasks();
    fixture.detectChanges();

    expect(fetchDetail).toHaveBeenCalledWith('1');
    const fallback = fallbackOf(fixture);
    expect(fallback).not.toBeNull();
    expect(fallback!.textContent).toContain('此模块加载失败');
    expect(fixture.nativeElement.textContent).not.toContain('详情加载失败，请重试');
    expect(reportMock).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'error', message: 'detail-boom' })
    );

    clickButton(fixture, '重试');
    await flushMicrotasks();
    fixture.detectChanges();

    expect(fetchDetail).toHaveBeenCalledTimes(2);
    expect(fallbackOf(fixture)).toBeNull();
    expect(fixture.nativeElement.querySelector('.fake-detail')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('详情: 详情行');
  });
});

describe('BaseListPageComponent URL q 参数预置搜索', () => {
  let reportMock: ReturnType<typeof vi.fn>;
  let errorToastMock: ReturnType<typeof vi.fn>;

  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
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
  });

  beforeEach(() => {
    reportMock = vi.fn();
    errorToastMock = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideNoopAnimations(),
        { provide: ErrorReportService, useValue: { report: reportMock } },
        {
          provide: NotificationService,
          useValue: {
            info: vi.fn(),
            success: vi.fn(),
            warning: vi.fn(),
            error: errorToastMock,
          },
        },
      ],
    });
  });

  interface HostSetup {
    fetchPage?: TestHostComponent['fetchPage'];
    fetchDetail?: (id: string) => Promise<TestRow>;
    initialSearchParams?: Record<string, unknown>;
    queryParams?: Record<string, string>;
  }

  function fakeActivatedRoute(queryParams: Record<string, string>) {
    const paramMap$ = new BehaviorSubject<ParamMap>(convertToParamMap(queryParams));
    return {
      snapshot: { queryParamMap: convertToParamMap(queryParams) },
      queryParamMap: paramMap$.asObservable(),
      _paramMap$: paramMap$,
    };
  }

  async function createHost(setup: HostSetup = {}) {
    const route = fakeActivatedRoute(setup.queryParams ?? {});
    TestBed.configureTestingModule({
      providers: [{ provide: ActivatedRoute, useValue: route }],
    });
    const fixture = TestBed.createComponent(TestHostComponent);
    if (setup.fetchPage) fixture.componentInstance.fetchPage = setup.fetchPage;
    if (setup.fetchDetail) fixture.componentInstance.fetchDetail = setup.fetchDetail;
    if (setup.initialSearchParams) {
      fixture.componentInstance.initialSearchParams = setup.initialSearchParams;
    }
    fixture.detectChanges();
    await fixture.whenStable();
    await flushMicrotasks();
    fixture.detectChanges();
    return { fixture, route };
  }

  function listPageOf(fixture: ComponentFixture<TestHostComponent>) {
    return fixture.debugElement.query(By.directive(BaseListPageComponent))
      .componentInstance as BaseListPageComponent<TestRow, Record<string, unknown>>;
  }

  it('带 q 参数且 initialSearchParams 含 keyword 时，首次请求即携带 keyword', async () => {
    const fetchPage = vi.fn(() => Promise.resolve({ data: [], total: 0 }));
    await createHost({
      fetchPage,
      initialSearchParams: { keyword: '', status: '' },
      queryParams: { q: '张三' },
    });

    expect(fetchPage).toHaveBeenCalledWith(1, 15, { keyword: '张三', status: '' });
  });

  it('带 q 参数但 initialSearchParams 不含 keyword 时，不注入 keyword', async () => {
    const fetchPage = vi.fn(() => Promise.resolve({ data: [], total: 0 }));
    await createHost({
      fetchPage,
      initialSearchParams: { status: '' },
      queryParams: { q: '张三' },
    });

    expect(fetchPage).toHaveBeenCalledWith(1, 15, { status: '' });
  });

  it('无 q 参数时行为与之前一致，不注入 keyword', async () => {
    const fetchPage = vi.fn(() => Promise.resolve({ data: [], total: 0 }));
    await createHost({
      fetchPage,
      initialSearchParams: { keyword: '', status: '' },
    });

    expect(fetchPage).toHaveBeenCalledWith(1, 15, { keyword: '', status: '' });
  });

  it('resetSearch 清除 q 参数并恢复初始搜索参数', async () => {
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');
    const fetchPage = vi.fn(() => Promise.resolve({ data: [], total: 0 }));
    const { fixture } = await createHost({
      fetchPage,
      initialSearchParams: { keyword: '', status: '' },
      queryParams: { q: '张三' },
    });

    expect(fetchPage).toHaveBeenCalledWith(1, 15, { keyword: '张三', status: '' });

    const listPage = listPageOf(fixture);
    listPage.resetSearch();
    await flushMicrotasks();

    expect(replaceStateSpy).toHaveBeenCalledWith(null, '', window.location.pathname);
    expect(fetchPage).toHaveBeenCalledWith(1, 15, { keyword: '', status: '' });

    replaceStateSpy.mockRestore();
  });
});
