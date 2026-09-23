import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { VersionLogApiService } from './version-log-api.service';

describe('VersionLogApiService', () => {
  let service: VersionLogApiService;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(VersionLogApiService);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
  });

  it('getList 把后端 int id 归一为 string，并映射 buildDate/logContent', async () => {
    const promise = service.getList({ page: 1, pageSize: 15 });

    controller.expectOne('/api/version-logs/list?page=1&pageSize=15').flush({
      code: 0,
      message: 'ok',
      data: {
        total: 1,
        data: [{ id: 9, version: 'Build 1.0.0', buildDate: '2026-09-23 10:00:00', logContent: '<p>变更</p>', createdAt: '2026-09-23 10:00:00' }],
      },
    });

    const result = await promise;
    expect(result.data[0].id).toBe('9');
    expect(result.data[0].version).toBe('Build 1.0.0');
    expect(result.data[0].logContent).toBe('<p>变更</p>');
  });

  it('getById 按 id 请求详情地址', async () => {
    const promise = service.getById('9');

    controller.expectOne('/api/version-logs/9').flush({
      code: 0,
      message: 'ok',
      data: { id: 9, version: 'Build 1.0.0', buildDate: '2026-09-23 10:00:00', logContent: '<p>变更</p>' },
    });

    const row = await promise;
    expect(row.id).toBe('9');
  });

  it('getList 携带版本与时间范围过滤参数', () => {
    void service
      .getList({ page: 1, pageSize: 15, version: '1.0.0', startTime: '2026-01-01', endTime: '2026-12-31', logContent: '修复' })
      .catch(() => void 0);

    const req = controller.expectOne(
      (r) =>
        r.url === '/api/version-logs/list' &&
        r.params.get('version') === '1.0.0' &&
        r.params.get('startTime') === '2026-01-01' &&
        r.params.get('endTime') === '2026-12-31' &&
        r.params.get('logContent') === '修复'
    );
    req.flush({ code: 0, message: 'ok', data: { total: 0, data: [] } });
  });
});
