import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { DashboardPageComponent } from './dashboard-page.component';
import { DashboardApiService, DashboardStats } from './dashboard-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notify/notification.service';

const STATS: DashboardStats = {
  serverCount: 3,
  weeklyUpdates: 5,
  pendingTickets: 2,
  pendingChangelogs: 1,
  pendingMaintenanceTasks: 4,
  pendingTodos: 6,
  recentActivities: [
    {
      id: 'a1',
      customerName: '客户A',
      updateContent: '更新内容',
      updateTime: '2026/09/20 10:00:00',
      status: '完成',
    },
  ],
};

describe('DashboardPageComponent 统计加载与权限按钮', () => {
  let getStats: ReturnType<typeof vi.fn>;

  // stats-overview 依赖 ResizeObserver，jsdom 未提供时以空实现兜底（与项目其他 spec 一致）
  beforeAll(() => {
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  beforeEach(async () => {
    getStats = vi.fn(() => ({ subscribe: (handlers: { next: (v: DashboardStats) => void }) => {
      handlers.next(STATS);
      return { unsubscribe: () => void 0 };
    } }));

    await TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [
        provideRouter([]),
        { provide: DashboardApiService, useValue: { getStats } },
        { provide: AuthService, useValue: { user: () => ({ nickname: '测试员' }), hasPermission: () => true } },
        {
          provide: NotificationService,
          useValue: { info: () => void 0, success: () => void 0, warning: () => void 0, error: () => void 0 },
        },
      ],
    }).compileComponents();
  });

  it('加载统计后展示欢迎语与加载态结束', async () => {
    const fixture = TestBed.createComponent(DashboardPageComponent);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(getStats).toHaveBeenCalledTimes(1);
    const title = fixture.debugElement.query(By.css('.page-title'));
    expect(title.nativeElement.textContent).toContain('测试员');
    expect(fixture.nativeElement.textContent).not.toContain('加载中');
  });

  it('有权限时渲染创建更新日志/维护任务按钮', async () => {
    const fixture = TestBed.createComponent(DashboardPageComponent);
    await fixture.whenStable();
    fixture.detectChanges();

    const buttons = fixture.nativeElement.querySelectorAll('button');
    const labels = Array.from(buttons).map((b) => (b as HTMLButtonElement).textContent?.trim());
    expect(labels).toContain('创建更新日志');
    expect(labels).toContain('创建维护任务');
  });
});
