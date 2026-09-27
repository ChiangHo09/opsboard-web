import { TestBed } from '@angular/core/testing';
import { GlobalSearchService } from './global-search.service';
import { AuthService } from '../auth/auth.service';
import { ChangelogApiService } from '../../features/changelog/changelog-api.service';
import { MaintenanceApiService } from '../../features/maintenance/maintenance-api.service';
import { TicketApiService } from '../../features/tickets/ticket-api.service';
import { TodosApiService } from '../../features/todos/todos-api.service';
import { CustomersApiService, CustomerRow } from '../../features/customers/customers-api.service';
import { ProjectsApiService } from '../../features/projects/projects-api.service';
import { ServersApiService } from '../../features/servers/servers-api.service';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const CUSTOMER: CustomerRow = {
  id: 'c1',
  customerName: '客户甲',
  contactPerson: '张三',
  contactPhone: '',
  note: '',
  createdAt: '',
  regionCode: '',
  regionName: '华东',
  version: 1
};

function mockApi(total: number, data: unknown[] = []) {
  return { fetchAll: vi.fn(() => Promise.resolve({ data, total })) };
}

describe('GlobalSearchService', () => {
  let service: GlobalSearchService;
  let hasPermission: ReturnType<typeof vi.fn>;
  let changelogApi: ReturnType<typeof mockApi>;
  let maintenanceApi: ReturnType<typeof mockApi>;
  let ticketApi: ReturnType<typeof mockApi>;
  let todosApi: ReturnType<typeof mockApi>;
  let customersApi: ReturnType<typeof mockApi>;
  let projectsApi: ReturnType<typeof mockApi>;
  let serversApi: ReturnType<typeof mockApi>;

  function setup(permissions: string[] = ['*:*']) {
    hasPermission = vi.fn((p: string) => permissions.includes('*:*') || permissions.includes(p));
    changelogApi = mockApi(0);
    maintenanceApi = mockApi(0);
    ticketApi = mockApi(0);
    todosApi = mockApi(0);
    customersApi = mockApi(0);
    projectsApi = mockApi(0);
    serversApi = mockApi(0);

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { hasPermission } },
        { provide: ChangelogApiService, useValue: changelogApi },
        { provide: MaintenanceApiService, useValue: maintenanceApi },
        { provide: TicketApiService, useValue: ticketApi },
        { provide: TodosApiService, useValue: todosApi },
        { provide: CustomersApiService, useValue: customersApi },
        { provide: ProjectsApiService, useValue: projectsApi },
        { provide: ServersApiService, useValue: serversApi }
      ]
    });
    service = TestBed.inject(GlobalSearchService);
  }

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('仅请求有权限的模块，结果中不出现无权限分组', async () => {
    setup(['customer:view', 'project:view']);
    customersApi.fetchAll.mockResolvedValue({ data: [CUSTOMER], total: 1 });
    projectsApi.fetchAll.mockResolvedValue({ data: [], total: 0 });

    await service.search('客户');

    expect(customersApi.fetchAll).toHaveBeenCalledTimes(1);
    expect(projectsApi.fetchAll).toHaveBeenCalledTimes(1);
    expect(changelogApi.fetchAll).not.toHaveBeenCalled();
    expect(maintenanceApi.fetchAll).not.toHaveBeenCalled();
    expect(ticketApi.fetchAll).not.toHaveBeenCalled();
    expect(todosApi.fetchAll).not.toHaveBeenCalled();
    expect(serversApi.fetchAll).not.toHaveBeenCalled();

    const groups = service.results();
    expect(groups.map((g) => g.moduleId)).toEqual(['customers']);
    expect(groups[0].total).toBe(1);
  });

  it('关键词为空、单字符或纯空白时不发起任何请求', async () => {
    setup();

    for (const keyword of ['', ' ', '   ', 'a', '  x ']) {
      await service.search(keyword);
    }

    for (const api of [changelogApi, maintenanceApi, ticketApi, todosApi, customersApi, projectsApi, serversApi]) {
      expect(api.fetchAll).not.toHaveBeenCalled();
    }
    expect(service.results()).toEqual([]);
    expect(service.loading()).toBe(false);
  });

  it('单个模块失败只剔除该分组，不影响其他分组且不抛异常', async () => {
    setup();
    customersApi.fetchAll.mockResolvedValue({ data: [CUSTOMER], total: 3 });
    projectsApi.fetchAll.mockRejectedValue(new Error('network down'));
    serversApi.fetchAll.mockResolvedValue({ data: [], total: 0 });

    await service.search('客户');

    const groups = service.results();
    expect(groups.map((g) => g.moduleId)).toEqual(['customers']);
    expect(groups[0].items[0].title).toBe('客户甲');
    expect(groups[0].items[0].subtitle).toBe('华东 / 张三');
    expect(service.loading()).toBe(false);
  });

  it('富文本字段作为副标题时清洗为纯文本', async () => {
    setup();
    changelogApi.fetchAll.mockResolvedValue({
      data: [{ id: 'g1', customerName: '客户甲', updateContent: '<p>版本 <b>v2</b> 发布</p>' }],
      total: 1
    });
    ticketApi.fetchAll.mockResolvedValue({
      data: [
        {
          id: 't1',
          customerName: '客户乙',
          operationContent: '<div>重启服务<script>alert(1)</script></div>'
        }
      ],
      total: 1
    });
    todosApi.fetchAll.mockResolvedValue({
      data: [{ id: 'd1', customerName: '客户丙', content: '<p>联系客户，确认排期</p>' }],
      total: 1
    });

    await service.search('客户');

    const subtitleOf = (moduleId: string) =>
      service.results().find((g) => g.moduleId === moduleId)?.items[0].subtitle;
    expect(subtitleOf('changelog')).toBe('版本 v2 发布');
    expect(subtitleOf('tickets')).toBe('重启服务');
    expect(subtitleOf('todos')).toBe('联系客户，确认排期');
  });

  it('竞态：先发起慢请求再发起快请求，过期响应不覆盖新结果', async () => {
    setup();
    const slow = deferred<{ data: unknown[]; total: number }>();
    customersApi.fetchAll
      .mockImplementationOnce(() => slow.promise)
      .mockResolvedValue({ data: [], total: 0 });
    projectsApi.fetchAll.mockResolvedValue({ data: [{ id: 'p1' }], total: 7 });

    const first = service.search('慢慢');
    await service.search('快快');

    slow.resolve({ data: [{ id: 'stale' }], total: 99 });
    await first;

    const groups = service.results();
    expect(groups.map((g) => g.moduleId)).toEqual(['projects']);
    expect(groups[0].total).toBe(7);
  });

  it('相同关键词命中缓存，不重复发起请求', async () => {
    setup();
    customersApi.fetchAll.mockResolvedValue({ data: [CUSTOMER], total: 1 });

    await service.search('  缓存  ');
    await service.search('缓存');

    expect(customersApi.fetchAll).toHaveBeenCalledTimes(1);
    expect(service.results().map((g) => g.moduleId)).toEqual(['customers']);
  });
});
