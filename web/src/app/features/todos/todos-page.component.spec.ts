import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { TodosPageComponent } from './todos-page.component';
import { TodosApiService, TodoRow } from './todos-api.service';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';

const ROW: TodoRow = {
  id: '1',
  customerId: 1,
  customerName: '客户A',
  regionCode: '',
  regionName: '',
  content: '测试待办',
  status: '挂起',
  statusName: '挂起',
  createdAt: '2026/09/20 10:00:00',
  updatedAt: '2026/09/20 10:00:00',
  version: 1,
};

describe('TodosPageComponent 数据源绑定与状态切换', () => {
  let fetchAll: ReturnType<typeof vi.fn>;
  let fetchById: ReturnType<typeof vi.fn>;
  let toggleStatus: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    fetchAll = vi.fn(() => Promise.resolve({ data: [ROW], total: 1 }));
    fetchById = vi.fn(() => Promise.resolve(ROW));
    toggleStatus = vi.fn(() => Promise.resolve());

    await TestBed.configureTestingModule({
      imports: [TodosPageComponent],
      providers: [
        provideRouter([]),
        {
          provide: TodosApiService,
          useValue: {
            fetchAll,
            fetchById,
            deleteById: () => Promise.resolve(),
            toggleStatus,
          },
        },
        { provide: AuthService, useValue: { hasPermission: () => true } },
      ],
    })
      .overrideComponent(BaseListPageComponent, { set: { template: '' } })
      .compileComponents();
  });

  it('向 BaseListPage 传入 fetchPage 与 fetchDetail 绑定', async () => {
    const fixture = TestBed.createComponent(TodosPageComponent);
    await fixture.whenStable();

    const listPage = fixture.debugElement.query(By.directive(BaseListPageComponent))
      .componentInstance as BaseListPageComponent<TodoRow, Record<string, unknown>>;

    const fetcher = listPage.fetchDetail();
    expect(fetcher).toBeDefined();

    await fetcher!('1');
    expect(fetchById).toHaveBeenCalledWith('1');
  });

  it('toggleStatus 按行状态取反并调用 API', async () => {
    const fixture = TestBed.createComponent(TodosPageComponent);
    await fixture.whenStable();

    const comp = fixture.componentInstance;
    const mutate = vi.fn((fn: () => Promise<unknown>) => fn());
    await comp.toggleStatus({ ...ROW, status: '挂起' }, mutate as never);

    expect(toggleStatus).toHaveBeenCalledWith('1', '完成', 1);
    expect(mutate).toHaveBeenCalledTimes(1);
  });
});
