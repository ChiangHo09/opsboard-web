import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AppTimelineComponent, TimelineGroup } from './timeline.component';

const GROUPS: TimelineGroup[] = [
  {
    label: '2026/12/23',
    items: [
      {
        status: 'success',
        time: '14:32',
        title: '客户A',
        description: '更新内容A',
        meta: { text: '完成', class: 'chip-success' },
        data: { id: 'M1' }
      },
      { status: 'warning', time: '10:05', title: '客户B', meta: { text: '挂起', class: 'chip-warning' } }
    ]
  },
  {
    label: '2026/12/22',
    items: [{ title: '客户C', description: '更新内容C' }]
  }
];describe('AppTimelineComponent 公共时间线', () => {
  let fixture: ComponentFixture<AppTimelineComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AppTimelineComponent] }).compileComponents();
    fixture = TestBed.createComponent(AppTimelineComponent);
    fixture.componentRef.setInput('groups', GROUPS);
    fixture.detectChanges();
  });

  it('按组渲染日期标签、条目与状态 chip 配色', () => {
    const host: HTMLElement = fixture.nativeElement;
    const labels = Array.from(host.querySelectorAll('.group-label')).map((el) => el.textContent?.trim());
    expect(labels).toEqual(['2026/12/23', '2026/12/22']);
    expect(host.querySelectorAll('.timeline-item').length).toBe(3);

    const firstMeta = host.querySelector('.item-meta');
    expect(firstMeta?.textContent?.trim()).toBe('完成');
    expect(firstMeta?.classList).toContain('chip-success');
    expect(host.querySelectorAll('.chip-warning').length).toBe(1);
  });

  it('time 为可选：未提供的条目不渲染时间文字', () => {
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelectorAll('.item-time').length).toBe(2);
    const thirdItem = host.querySelectorAll<HTMLElement>('.timeline-item')[2];
    expect(thirdItem.querySelector('.item-time')).toBeNull();
  });

  it('默认 accent 模式下圆点不带状态色类（使用主题色）', () => {
    const nodes = Array.from<HTMLElement>((fixture.nativeElement as HTMLElement).querySelectorAll('.node'));
    expect(nodes.length).toBe(3);
    for (const node of nodes) {
      expect(Array.from(node.classList).some((cls) => cls.startsWith('status-'))).toBe(false);
    }
  });

  it('status 模式下圆点颜色跟随条目状态', () => {
    fixture.componentRef.setInput('colorMode', 'status');
    fixture.detectChanges();

    const nodes = Array.from<HTMLElement>((fixture.nativeElement as HTMLElement).querySelectorAll('.node'));
    expect(nodes[0].classList).toContain('status-success');
    expect(nodes[1].classList).toContain('status-warning');
    expect(nodes[2].classList).toContain('status-default');
  });

  it('点击条目通过 itemSelect 发出原始条目', () => {
    let emitted: unknown;
    fixture.componentInstance.itemSelect.subscribe((item) => (emitted = item));
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.timeline-item')?.click();
    expect((emitted as { data?: unknown } | undefined)?.data).toEqual({ id: 'M1' });
  });
});
