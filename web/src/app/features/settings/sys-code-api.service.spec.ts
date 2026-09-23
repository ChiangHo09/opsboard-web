import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SysCodeApiService } from './sys-code-api.service';

describe('SysCodeApiService', () => {
  let service: SysCodeApiService;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SysCodeApiService);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
  });

  it('getByType 请求 /sys-codes/type/:codeType 并保留 string status', async () => {
    const promise = service.getByType('sys_status');

    controller.expectOne('/api/sys-codes/type/sys_status').flush({
      code: 0,
      message: 'ok',
      data: { data: [{ id: 1, codeType: 'sys_status', codeLabel: '启用', codeValue: '1', status: '1' }] },
    });

    const rows = await promise;
    expect(rows.length).toBe(1);
    expect(rows[0].codeValue).toBe('1');
    expect(rows[0].status).toBe('1');
    expect(typeof rows[0].status).toBe('string');
  });

  it('getByType 对 codeType 做 URL 编码', () => {
    void service.getByType('a b/c').catch(() => void 0);
    controller
      .expectOne('/api/sys-codes/type/a%20b%2Fc')
      .flush({ code: 0, message: 'ok', data: { data: [] } });
  });

  it('getById 请求 /sys-codes/:id（不再拉全量列表 find）', async () => {
    const promise = service.getById(42);

    controller.expectOne('/api/sys-codes/42').flush({
      code: 0,
      message: 'ok',
      data: { id: 42, codeType: 'sys_status', codeLabel: '停用', codeValue: '0', status: '0' },
    });

    const row = await promise;
    expect(row.id).toBe(42);
    expect(row.status).toBe('0');
  });

  it('getList 组装分页与过滤参数，返回 total/data', async () => {
    const promise = service.getList({ page: 1, size: 15, type: 'sys_status' });

    const req = controller.expectOne(
      (r) =>
        r.url === '/api/sys-codes' &&
        r.params.get('page') === '1' &&
        r.params.get('size') === '15' &&
        r.params.get('type') === 'sys_status'
    );
    req.flush({ code: 0, message: 'ok', data: { total: 1, data: [{ id: 1, codeType: 'sys_status', status: '1' }] } });

    const result = await promise;
    expect(result.total).toBe(1);
    expect(result.data[0].status).toBe('1');
  });
});
