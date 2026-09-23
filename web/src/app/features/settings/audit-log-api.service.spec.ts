import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuditLogApiService } from './audit-log-api.service';

describe('AuditLogApiService', () => {
  let service: AuditLogApiService;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AuditLogApiService);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
  });

  it('getList 用后端 logId 作为 id，并从嵌套 user 取昵称', async () => {
    const promise = service.getList({ page: 1, pageSize: 15 });

    controller.expectOne('/api/audit-logs/list?page=1&pageSize=15').flush({
      code: 0,
      message: 'ok',
      data: {
        total: 1,
        data: [
          {
            logId: 12,
            userId: 'u-1',
            action: 'user:update',
            details: '{"body":{"nickname":"新名"}}',
            createdAt: '2026-09-23 10:00:00',
            user: { userId: 'u-1', username: 'sudo', nickname: '超级管理员' },
          },
        ],
      },
    });

    const result = await promise;
    expect(result.data[0].id).toBe('12');
    expect(result.data[0].userName).toBe('超级管理员');
    expect(result.data[0].userId).toBe('u-1');
  });

  it('getById 使用 logId 拼接详情地址', async () => {
    const promise = service.getById('12');

    controller.expectOne('/api/audit-logs/12').flush({
      code: 0,
      message: 'ok',
      data: { logId: 12, userId: 'u-1', action: 'user:update', details: '{}', user: { nickname: '超级管理员' } },
    });

    const row = await promise;
    expect(row.id).toBe('12');
    expect(row.userName).toBe('超级管理员');
  });

  it('无嵌套 user 时回退到 username', async () => {
    const promise = service.getList({ page: 1, pageSize: 15 });
    controller.expectOne('/api/audit-logs/list?page=1&pageSize=15').flush({
      code: 0,
      message: 'ok',
      data: { total: 1, data: [{ logId: 7, userId: 'u-2', action: 'login', details: '', user: { username: 'jianghe' } }] },
    });

    const result = await promise;
    expect(result.data[0].userName).toBe('jianghe');
  });
});
