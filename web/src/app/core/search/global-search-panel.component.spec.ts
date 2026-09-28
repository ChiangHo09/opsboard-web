import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { GlobalSearchPanelComponent } from './global-search-panel.component';
import { GlobalSearchService } from './global-search.service';
import { GlobalSearchGroup } from './search-registry';

class MockGlobalSearchService {
  readonly results = signal<GlobalSearchGroup[]>([]);
  readonly loading = signal(false);
  search = vi.fn().mockResolvedValue(undefined);
  reset = vi.fn();
}

function makeItems(prefix: string, count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-${i}`,
    title: `${prefix} 标题 ${i}`,
    subtitle: `${prefix} 副标题 ${i}`
  }));
}

function pressKey(el: HTMLElement, key: string): void {
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
}

describe('GlobalSearchPanelComponent', () => {
  let fixture: ComponentFixture<GlobalSearchPanelComponent>;
  let searchService: MockGlobalSearchService;

  function create(open = true) {
    fixture = TestBed.createComponent(GlobalSearchPanelComponent);
    fixture.componentRef.setInput('open', open);
    fixture.detectChanges();
    return fixture;
  }

  function inputEl(): HTMLInputElement {
    return fixture.nativeElement.querySelector('.search-input');
  }

  function setKeyword(value: string) {
    const el = inputEl();
    el.value = value;
    el.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  beforeEach(() => {
    searchService = new MockGlobalSearchService();
    TestBed.configureTestingModule({
      imports: [GlobalSearchPanelComponent],
      providers: [{ provide: GlobalSearchService, useValue: searchService }]
    });
  });

  it('关键词不足 2 字符时不显示引导文案且不触发检索', () => {
    create();
    setKeyword('a');

    const text = fixture.nativeElement.textContent as string;
    expect(text).not.toContain('请输入至少 2 个字符开始搜索');
    expect(text).not.toContain('未找到相关结果');
    expect(inputEl().placeholder).toBe('全局搜索（请输入至少 2 个字符）');

    pressKey(inputEl(), 'Enter');
    expect(searchService.search).not.toHaveBeenCalled();

    fixture.nativeElement.querySelector('.search-btn').click();
    expect(searchService.search).not.toHaveBeenCalled();
  });

  it('结果按分组渲染：组头含模块名与总数，超过 5 条时显示「查看全部」', async () => {
    searchService.results.set([
      {
        moduleId: 'customers',
        label: '客户',
        route: '/app/customers',
        total: 8,
        items: makeItems('客户', 5)
      },
      {
        moduleId: 'projects',
        label: '项目',
        route: '/app/projects',
        total: 3,
        items: makeItems('项目', 3)
      }
    ]);
    create();
    setKeyword('北京');
    pressKey(inputEl(), 'Enter');
    fixture.detectChanges();
    await fixture.whenStable();

    const groups = fixture.nativeElement.querySelectorAll('.result-group');
    expect(groups.length).toBe(2);

    const firstGroupText = groups[0].textContent ?? '';
    expect(firstGroupText).toContain('客户');
    expect(firstGroupText).toContain('8');
    expect(firstGroupText).toContain('查看全部 8 条');
    expect(groups[0].querySelectorAll('.result-item').length).toBe(5);

    const secondGroupText = groups[1].textContent ?? '';
    expect(secondGroupText).toContain('项目');
    expect(secondGroupText).not.toContain('查看全部');
    expect(groups[1].querySelectorAll('.result-item').length).toBe(3);
  });

  it('已搜索但无结果时显示「未找到相关结果」', async () => {
    create();
    setKeyword('不存在的关键词');
    pressKey(inputEl(), 'Enter');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('未找到相关结果');
  });

  it('键盘导航：↓ 跨分组移动选中项，Enter 触发 navigate 并携带 route 与 keyword', async () => {
    searchService.results.set([
      {
        moduleId: 'customers',
        label: '客户',
        route: '/app/customers',
        total: 2,
        items: makeItems('客户', 2)
      },
      {
        moduleId: 'projects',
        label: '项目',
        route: '/app/projects',
        total: 2,
        items: makeItems('项目', 2)
      }
    ]);
    create();
    const navigated: Array<{ route: string; keyword: string }> = [];
    fixture.componentInstance.navigate.subscribe((e) => navigated.push(e));

    setKeyword('测试');
    pressKey(inputEl(), 'Enter');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = inputEl();
    pressKey(el, 'ArrowDown');
    pressKey(el, 'ArrowDown');
    pressKey(el, 'ArrowDown');
    fixture.detectChanges();

    const activeItems = fixture.nativeElement.querySelectorAll('.result-item.active');
    expect(activeItems.length).toBe(1);
    expect(activeItems[0].textContent).toContain('项目 标题 0');

    pressKey(el, 'Enter');
    expect(navigated).toEqual([{ route: '/app/projects', keyword: '测试' }]);
  });

  it('点击遮罩 emit closed 且不 emit navigate，同时重置内部状态', () => {
    create();
    let closedCount = 0;
    const navigated: unknown[] = [];
    fixture.componentInstance.closed.subscribe(() => (closedCount += 1));
    fixture.componentInstance.navigate.subscribe((e) => navigated.push(e));

    setKeyword('测试');
    searchService.reset.mockClear();
    fixture.nativeElement.querySelector('.search-overlay').click();

    expect(closedCount).toBe(1);
    expect(navigated.length).toBe(0);
    expect(searchService.reset).toHaveBeenCalledTimes(1);
  });

  it('「查看全部 N 条」emit navigate 携带分组 route 与规范化 keyword', async () => {
    searchService.results.set([
      {
        moduleId: 'customers',
        label: '客户',
        route: '/app/customers',
        total: 8,
        items: makeItems('客户', 5)
      }
    ]);
    create();
    const navigated: Array<{ route: string; keyword: string }> = [];
    fixture.componentInstance.navigate.subscribe((e) => navigated.push(e));

    setKeyword('  北京  ');
    pressKey(inputEl(), 'Enter');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    fixture.nativeElement.querySelector('.view-all-item').click();
    expect(navigated).toEqual([{ route: '/app/customers', keyword: '北京' }]);
  });

  it('上次搜索后修改关键词按 Enter 触发新一轮 search 而非 navigate', async () => {
    searchService.results.set([
      {
        moduleId: 'customers',
        label: '客户',
        route: '/app/customers',
        total: 2,
        items: makeItems('客户', 2)
      }
    ]);
    create();
    const navigated: Array<{ route: string; keyword: string }> = [];
    fixture.componentInstance.navigate.subscribe((e) => navigated.push(e));

    setKeyword('华东');
    pressKey(inputEl(), 'Enter');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = inputEl();
    pressKey(el, 'ArrowDown');
    fixture.detectChanges();

    searchService.search.mockClear();
    searchService.reset.mockClear();
    setKeyword('固件');
    pressKey(el, 'Enter');

    expect(searchService.search).toHaveBeenCalledWith('固件');
    expect(navigated.length).toBe(0);
  });

  it('输入变化后清空旧结果，↓ 不再在旧结果上移动', async () => {
    searchService.results.set([
      {
        moduleId: 'customers',
        label: '客户',
        route: '/app/customers',
        total: 2,
        items: makeItems('客户', 2)
      }
    ]);
    create();

    setKeyword('华东');
    pressKey(inputEl(), 'Enter');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    searchService.reset.mockClear();
    searchService.results.set([]);
    setKeyword('固件');
    expect(searchService.reset).toHaveBeenCalled();

    pressKey(inputEl(), 'ArrowDown');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.result-item.active').length).toBe(0);
  });
});
