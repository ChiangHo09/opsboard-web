import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RecentActivitiesComponent } from './recent-activities.component';
import { DashboardActivity } from './dashboard-api.service';

const SAMPLE: DashboardActivity[] = [
  { id: 'M1', customerName: '客户A', updateContent: '维护任务内容', updateTime: '2026-12-23 14:32:05', status: '完成' },
  { id: 'C1', customerName: '客户B', updateContent: '更新日志内容', updateTime: '2026-12-23 09:10:00', status: '挂起' },
  { id: 'C2', customerName: '客户C', updateContent: '其他状态内容', updateTime: '2026-12-22 18:00:00', status: '待处理' }
];

/** 生成 n 条跨 2 天的活动，时间逐条递减 */
function makeActivities(count: number): DashboardActivity[] {
  return Array.from({ length: count }, (_, i) => ({
    id: i % 2 === 0 ? `M${i}` : `C${i}`,
    customerName: `客户${i}`,
    updateContent: `内容${i}`,
    updateTime: i < 15 ? `2026-12-23 ${String(23 - i % 10).padStart(2, '0')}:00:00` : `2026-12-22 10:00:00`,
    status: '完成'
  }));
}

describe('RecentActivitiesComponent 最近活动时间线', () => {
  let fixture: ComponentFixture<RecentActivitiesComponent>;

  async function create(activities: DashboardActivity[]): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [RecentActivitiesComponent],
      providers: [provideRouter([])]
    }).compileComponents();
    fixture = TestBed.createComponent(RecentActivitiesComponent);
    fixture.componentRef.setInput('activities', activities);
    fixture.detectChanges();
  }

  it('按日期分组渲染时间线：圆点用主题色，完成不显示标签、挂起用主题色标签', async () => {
    await create(SAMPLE);
    const host: HTMLElement = fixture.nativeElement;

    const labels = Array.from(host.querySelectorAll('.group-label')).map((el) => el.textContent?.trim());
    expect(labels).toEqual(['2026/12/23', '2026/12/22']);
    expect(host.querySelectorAll('.timeline-item').length).toBe(3);
    /* 时间精度仅到日期，条目不再展示时分 */
    expect(host.querySelector('.timeline-item .item-time')).toBeNull();
    expect(host.querySelector('.timeline-item .item-title')?.textContent?.trim()).toBe('客户A');
    expect(host.querySelector('.timeline-item .item-description')?.textContent?.trim()).toBe('维护任务内容');

    /* accent 模式：圆点统一主题色，不再带状态色类 */
    const nodes = Array.from<HTMLElement>(host.querySelectorAll('.node'));
    for (const node of nodes) {
      expect(Array.from(node.classList).some((cls) => cls.startsWith('status-'))).toBe(false);
    }

    /* 完成（第 1 条）不显示标签；挂起（第 2 条）用主题色；其余保持中性灰 */
    const items = Array.from<HTMLElement>(host.querySelectorAll('.timeline-item'));
    expect(items[0].querySelector('.item-meta')).toBeNull();
    const suspended = items[1].querySelector<HTMLElement>('.item-meta')!;
    expect(suspended.textContent?.trim()).toBe('挂起');
    expect(suspended.classList).toContain('chip-brand');
    expect(suspended.classList).toContain('label-brand');
    expect(items[2].querySelector<HTMLElement>('.item-meta')?.textContent?.trim()).toBe('待处理');
    expect(host.querySelectorAll('.chip-brand').length).toBe(1);
    expect(host.querySelectorAll('.chip-default').length).toBe(1);
    expect(host.querySelectorAll('.chip-success').length).toBe(0);
    expect(host.querySelectorAll('.chip-warning').length).toBe(0);
  });

  it('默认每页 15 条，翻页后文案与禁用状态正确', async () => {
    await create(makeActivities(20));
    const host: HTMLElement = fixture.nativeElement;

    expect(host.querySelectorAll('.timeline-item').length).toBe(15);
    expect(host.textContent).toContain('1 - 15 共 20 条');
    /* 分页器 DOM 结构与数据网格（Clarity datagrid footer）一致 */
    expect(host.querySelector('.datagrid-footer .pagination')).not.toBeNull();
    expect(host.querySelector('.pagination-size .clr-select-wrapper select.clr-page-size-select')).not.toBeNull();
    expect(host.querySelector('.pagination-description')?.textContent?.trim()).toBe('1 - 15 共 20 条');
    expect(host.querySelector('.pagination-current-page')?.textContent?.trim()).toBe('1 / 2');
    const first = host.querySelector<HTMLButtonElement>('.pagination-first')!;
    const previous = host.querySelector<HTMLButtonElement>('.pagination-previous')!;
    const next = host.querySelector<HTMLButtonElement>('.pagination-next')!;
    const last = host.querySelector<HTMLButtonElement>('.pagination-last')!;
    expect(first.disabled).toBe(true);
    expect(previous.disabled).toBe(true);
    expect(next.disabled).toBe(false);

    next.click();
    fixture.detectChanges();
    expect(host.querySelectorAll('.timeline-item').length).toBe(5);
    expect(host.textContent).toContain('16 - 20 共 20 条');
    expect(host.querySelector('.pagination-current-page')?.textContent?.trim()).toBe('2 / 2');
    expect(next.disabled).toBe(true);
    expect(last.disabled).toBe(true);

    last.click();
    fixture.detectChanges();
    first.click();
    fixture.detectChanges();
    expect(host.textContent).toContain('1 - 15 共 20 条');
  });

  it('切换页容量回到第 1 页', async () => {
    await create(makeActivities(20));
    const host: HTMLElement = fixture.nativeElement;

    host.querySelector<HTMLButtonElement>('.pagination-next')!.click();
    fixture.detectChanges();
    expect(host.textContent).toContain('16 - 20 共 20 条');

    const select = host.querySelector<HTMLSelectElement>('.clr-page-size-select')!;
    select.value = '25';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.textContent).toContain('1 - 20 共 20 条');
    expect(host.querySelectorAll('.timeline-item').length).toBe(20);
  });

  it('点击条目按 id 前缀跳转维护任务/更新日志', async () => {
    await create(SAMPLE);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const host: HTMLElement = fixture.nativeElement;

    host.querySelectorAll<HTMLElement>('.timeline-item')[0].click();
    expect(navigate).toHaveBeenCalledWith(['/app/maintenance'], { queryParams: { jumpId: '1' } });

    host.querySelectorAll<HTMLElement>('.timeline-item')[1].click();
    expect(navigate).toHaveBeenCalledWith(['/app/changelog'], { queryParams: { jumpId: '1' } });

    host.querySelectorAll<HTMLElement>('.timeline-item')[2].click();
    expect(navigate).toHaveBeenCalledWith(['/app/changelog'], { queryParams: { jumpId: '2' } });
  });

  it('空数据时显示无数据提示且不渲染时间线', async () => {
    await create([]);
    const host: HTMLElement = fixture.nativeElement;

    expect(host.querySelector('app-no-data-message')?.textContent).toContain('暂无最近活动');
    expect(host.querySelector('app-timeline')).toBeNull();
  });
});
