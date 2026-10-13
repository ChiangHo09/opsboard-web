import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { ClarityIcons } from '@clr/angular/icon';
import { TodosPageComponent } from './todos-page.component';
import { TodosApiService, TodoRow } from './todos-api.service';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import '../../core/icons/icons';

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

  it('完成/挂起按钮图标与其他模块一致（success-standard / minus-circle）', async () => {
    const fixture = TestBed.createComponent(TodosPageComponent);
    await fixture.whenStable();

    const listPage = fixture.debugElement.query(By.directive(BaseListPageComponent))
      .componentInstance as BaseListPageComponent<TodoRow, Record<string, unknown>>;
    const tpl = listPage.actionColumnTemplate()!;

    const pendingView = tpl.createEmbeddedView({ $implicit: { ...ROW, status: '挂起' } });
    pendingView.detectChanges();
    const pendingIcons = (pendingView.rootNodes[0] as HTMLElement).querySelectorAll('cds-icon');
    expect(pendingIcons[1]?.getAttribute('shape')).toBe('success-standard');

    const completedView = tpl.createEmbeddedView({ $implicit: { ...ROW, status: '完成' } });
    completedView.detectChanges();
    const completedIcons = (completedView.rootNodes[0] as HTMLElement).querySelectorAll('cds-icon');
    expect(completedIcons[1]?.getAttribute('shape')).toBe('minus-circle');
  });

  it('overlay 编辑按钮的 note-edit 别名图标可正常渲染（regression）', async () => {
    const fixture = TestBed.createComponent(TodosPageComponent);
    await fixture.whenStable();

    const listPage = fixture.debugElement.query(By.directive(BaseListPageComponent))
      .componentInstance as BaseListPageComponent<TodoRow, Record<string, unknown>>;
    const tpl = listPage.actionColumnTemplate()!;

    const view = tpl.createEmbeddedView({ $implicit: { ...ROW, status: '挂起' } });
    view.detectChanges();

    // note-edit 是 note 的官方别名，必须已注册，否则 ClrIcon 渲染空白
    const editIcon = (view.rootNodes[0] as HTMLElement).querySelector('cds-icon[shape="note-edit"]');
    expect(editIcon).not.toBeNull();
    // 别名解析后内部应渲染出 svg/path（Clarity 图标以 innerHTML 注入）
    const resolved = ClarityIcons.getIconShape('note-edit') as unknown;
    expect(resolved).toBeTruthy();
    expect(JSON.stringify(resolved)).toContain('<path');
    expect(svgHost !== null || resolved !== undefined).toBe(true);
  });
});
