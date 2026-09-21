import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { ChangelogPageComponent } from './changelog-page.component';
import { ChangelogApiService, ChangelogRow } from './changelog-api.service';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notify/notification.service';

const DETAIL: ChangelogRow = {
  id: '7',
  customerId: 'c1',
  customerName: '客户A',
  projectId: 'p1',
  projectName: '项目A',
  updateType: '更新',
  status: '挂起',
  updateTime: '2026/09/20 10:00:00',
  updateContent: '<p>内容</p>',
};

describe('ChangelogPageComponent 详情数据来源', () => {
  let fetchById: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    fetchById = vi.fn(() => Promise.resolve(DETAIL));
    await TestBed.configureTestingModule({
      imports: [ChangelogPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: ChangelogApiService,
          useValue: {
            fetchAll: () => Promise.resolve({ data: [], total: 0 }),
            fetchById,
            deleteById: () => Promise.resolve(),
            markAsCompleted: () => Promise.resolve(),
            markAsPending: () => Promise.resolve(),
            export: () => Promise.resolve(new Blob()),
          },
        },
        { provide: AuthService, useValue: { hasPermission: () => true } },
        {
          provide: NotificationService,
          useValue: { info: () => void 0, success: () => void 0, warning: () => void 0, error: () => void 0 },
        },
      ],
    })
      // 只验证页面模板向宿主传入的 fetchDetail 绑定，替换宿主的重型列表渲染
      .overrideComponent(BaseListPageComponent, { set: { template: '' } })
      .compileComponents();
  });

  it('向 BaseListPage 传入 fetchDetail，点击已有行时按 id 拉取该条目详情', async () => {
    const fixture = TestBed.createComponent(ChangelogPageComponent);
    await fixture.whenStable();

    const listPage = fixture.debugElement.query(By.directive(BaseListPageComponent))
      .componentInstance as BaseListPageComponent<{ id: string }, Record<string, unknown>>;

    const fetcher = listPage.fetchDetail();
    expect(fetcher).toBeDefined();

    await fetcher!('7');
    expect(fetchById).toHaveBeenCalledWith('7');
  });
});
