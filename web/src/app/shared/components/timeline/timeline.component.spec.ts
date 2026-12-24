import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AppTimelineComponent, TimelineItem } from './timeline.component';

function makeItems(count: number): TimelineItem[] {
  return Array.from({ length: count }, (_, i) => ({
    group: i < 2 ? '2026/12/23' : '2026/12/22',
    status: i === 0 ? 'success' : i === 1 ? 'warning' : undefined,
    time: i === 0 ? '14:32' : undefined,
    title: `客户${i}`,
    description: `内容${i}`,
    meta: i === 0 ? { text: '完成', class: 'chip-success' } : undefined,
    data: { id: i }
  }));
}

describe('AppTimelineComponent 公共时间线', () => {
  let fixture: ComponentFixture<AppTimelineComponent>;

  function create(inputs: Record<string, unknown>): void {
    TestBed.configureTestingModule({ imports: [AppTimelineComponent] }).compileComponents();
    fixture = TestBed.createComponent(AppTimelineComponent);
    for (const [key, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
  }

  it('按 group 分组渲染日期标签与条目，并应用状态 chip 配色', () => {
    create({ items: makeItems(3), colorMode: 'status' });
    const host: HTMLElement = fixture.nativeElement;
    const labels = Array.from(host.querySelectorAll('.group-label')).map((el) => el.textContent?.trim());
    expect(labels).toEqual(['2026/12/23', '2026/12/22']);
    expect(host.querySelectorAll('.timeline-item').length).toBe(3);

    const firstMeta = host.querySelector('.item-meta');
    expect(firstMeta?.textContent?.trim()).toBe('完成');
    expect(firstMeta?.classList).toContain('chip-success');

    const nodes = Array.from<HTMLElement>(host.querySelectorAll('.node'));
    expect(nodes[0].classList).toContain('status-success');
    expect(nodes[1].classList).toContain('status-warning');
    expect(nodes[2].classList.contains('status-success')).toBe(false);
  });

  it('默认 accent 模式下圆点不带状态色类（使用主题色）', () => {
    create({ items: makeItems(3), colorMode: 'accent' });
    const nodes = Array.from<HTMLElement>((fixture.nativeElement as HTMLElement).querySelectorAll('.node'));
    for (const node of nodes) {
      expect(Array.from(node.classList).some((cls) => cls.startsWith('status-'))).toBe(false);
    }
  });

  it('time 为可选：未提供的条目不渲染时间文字', () => {
    create({ items: makeItems(3) });
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelectorAll('.item-time').length).toBe(1);
    const thirdItem = host.querySelectorAll<HTMLElement>('.timeline-item')[2];
    expect(thirdItem.querySelector('.item-time')).toBeNull();
  });

  it('不开启分页时不渲染分页 footer', () => {
    create({ items: makeItems(3) });
    expect((fixture.nativeElement as HTMLElement).querySelector('.datagrid-footer')).toBeNull();
  });

  it('client 分页：默认每页 15 条，翻页/切页容量在组件内消化', () => {
    create({ items: makeItems(20), enablePagination: true });
    const host: HTMLElement = fixture.nativeElement;

    expect(host.querySelectorAll('.timeline-item').length).toBe(15);
    expect(host.textContent).toContain('1 - 15 共 20 条');
    expect(host.querySelector('.pagination-current-page')?.textContent?.trim()).toBe('1 / 2');

    host.querySelector<HTMLButtonElement>('.pagination-next')!.click();
    fixture.detectChanges();
    expect(host.querySelectorAll('.timeline-item').length).toBe(5);
    expect(host.textContent).toContain('16 - 20 共 20 条');
    expect(host.querySelector('.pagination-current-page')?.textContent?.trim()).toBe('2 / 2');

    const select = host.querySelector<HTMLSelectElement>('.clr-page-size-select')!;
    select.value = '25';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.textContent).toContain('1 - 20 共 20 条');
    expect(host.querySelectorAll('.timeline-item').length).toBe(20);
  });

  it('server 分页：翻页/切页容量发事件且不切片，页码由 page 输入驱动', () => {
    create({ items: makeItems(5), enablePagination: true, paginationMode: 'server', page: 1, pageSize: 15, total: 20 });
    const host: HTMLElement = fixture.nativeElement;

    expect(host.querySelectorAll('.timeline-item').length).toBe(5);
    expect(host.textContent).toContain('1 - 15 共 20 条');

    let pageEvent: number | null = null;
    let sizeEvent: number | null = null;
    fixture.componentInstance.pageChange.subscribe((p) => (pageEvent = p));
    fixture.componentInstance.pageSizeChange.subscribe((s) => (sizeEvent = s));

    host.querySelector<HTMLButtonElement>('.pagination-next')!.click();
    fixture.detectChanges();
    expect(pageEvent).toBe(2);
    // 受控输入未回传前显示保持原页
    expect(host.querySelector('.pagination-current-page')?.textContent?.trim()).toBe('1 / 2');

    fixture.componentRef.setInput('page', 2);
    fixture.detectChanges();
    expect(host.querySelector('.pagination-current-page')?.textContent?.trim()).toBe('2 / 2');
    expect(host.querySelectorAll('.timeline-item').length).toBe(5);

    const select = host.querySelector<HTMLSelectElement>('.clr-page-size-select')!;
    select.value = '25';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(sizeEvent).toBe(25);
  });

  it('点击条目通过 itemSelect 发出原始条目', () => {
    create({ items: makeItems(3) });
    let emitted: unknown;
    fixture.componentInstance.itemSelect.subscribe((item) => (emitted = item));
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.timeline-item')?.click();
    expect((emitted as { data?: unknown } | undefined)?.data).toEqual({ id: 0 });
  });

  it('节点为实心小圆点，不再包含图标元素', () => {
    create({ items: makeItems(3), colorMode: 'status' });
    const host: HTMLElement = fixture.nativeElement;
    const nodes = Array.from(host.querySelectorAll<HTMLElement>('.node'));
    expect(nodes.length).toBe(3);
    for (const node of nodes) {
      expect(node.querySelector('cds-icon')).toBeNull();
    }
  });

  it('accent 模式节点不带状态色类（使用主题色）', () => {
    create({ items: makeItems(3), colorMode: 'accent' });
    const nodes = Array.from<HTMLElement>((fixture.nativeElement as HTMLElement).querySelectorAll('.node'));
    expect(nodes.length).toBe(3);
    for (const node of nodes) {
      expect(node.classList.contains('status-success')).toBe(false);
    }
  });

  it('分组为空字符串时不渲染日期组头，条目仍完整渲染', () => {
    create({ items: makeItems(3).map((item) => ({ ...item, group: '' })) });
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelectorAll('.group-label').length).toBe(0);
    expect(host.querySelectorAll('.timeline-item').length).toBe(3);
  });

  it('状态标签同时带业务 chip 类与 Clarity label 配色类', () => {
    create({ items: makeItems(3), colorMode: 'status' });
    const meta = (fixture.nativeElement as HTMLElement).querySelector('.item-meta')!;
    expect(meta.classList).toContain('chip-success');
    expect(meta.classList).toContain('label');
    expect(meta.classList).toContain('label-success');
  });

  it('chip-brand 映射为主题的 label-brand 标签', () => {
    create({ items: [{ title: '挂起任务', meta: { text: '挂起', class: 'chip-brand' } }] });
    const meta = (fixture.nativeElement as HTMLElement).querySelector('.item-meta')!;
    expect(meta.classList).toContain('chip-brand');
    expect(meta.classList).toContain('label-brand');
    expect(meta.textContent?.trim()).toBe('挂起');
  });

  it('条目内部为真实 button，激活时冒泡到 li 只发出一次 itemSelect', () => {
    create({ items: makeItems(1) });
    const host: HTMLElement = fixture.nativeElement;
    const button = host.querySelector<HTMLButtonElement>('.timeline-item .item-trigger')!;
    expect(button).not.toBeNull();
    expect(button.type).toBe('button');

    const emitted: TimelineItem[] = [];
    fixture.componentInstance.itemSelect.subscribe((item) => emitted.push(item));
    button.click();
    expect(emitted.length).toBe(1);
    expect((emitted[0].data as { id?: number }).id).toBe(0);
  });

  it('分页 footer 使用 nav 语义并提供可访问名称', () => {
    create({ items: makeItems(20), enablePagination: true });
    const footer = (fixture.nativeElement as HTMLElement).querySelector('nav.datagrid-footer');
    expect(footer?.getAttribute('aria-label')).toBe('时间线分页');
  });

  it('浮层滚动条默认隐藏，滚动时显示并在停止后隐藏', () => {
    vi.useFakeTimers();
    try {
      create({ items: makeItems(20), enablePagination: true });
      const host: HTMLElement = fixture.nativeElement;
      const scroller = host.querySelector<HTMLElement>('.timeline')!;
      const rail = host.querySelector<HTMLElement>('.scrollbar-rail')!;
      expect(rail).not.toBeNull();
      expect(rail.classList.contains('visible')).toBe(false);

      // jsdom 无布局，手动给出可视高度与内容高度，模拟可滚动状态
      Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 200 });
      Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: 800 });

      scroller.dispatchEvent(new Event('scroll'));
      fixture.detectChanges();
      expect(rail.classList.contains('visible')).toBe(true);

      vi.advanceTimersByTime(800);
      fixture.detectChanges();
      expect(rail.classList.contains('visible')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
