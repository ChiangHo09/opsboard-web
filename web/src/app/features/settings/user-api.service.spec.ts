import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UserApiService } from './user-api.service';

describe('UserApiService', () => {
  let service: UserApiService;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(UserApiService);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
  });

  it('getList 映射后端 role 字段（无 uuid/roleCode）', async () => {
    const promise = service.getList({ page: 1, size: 15 });

    controller.expectOne('/api/users/list?page=1&size=15').flush({
      code: 0,
      message: 'ok',
      data: {
        total: 1,
        data: [{ userId: 'u-1', username: 'sudo', nickname: '超级管理员', role: 'ROLE_ADMIN', version: 3 }],
      },
    });

    const result = await promise;
    expect(result.total).toBe(1);
    expect(result.data[0].userId).toBe('u-1');
    expect(result.data[0].role).toBe('ROLE_ADMIN');
    expect(result.data[0].version).toBe(3);
  });

  it('getList 携带 uuid/username/nickname 查询参数', () => {
    void service.getList({ page: 2, size: 10, uuid: 'u-9', username: 'ab', nickname: '昵称' }).catch(() => void 0);

    const req = controller.expectOne(
      (r) =>
        r.url === '/api/users/list' &&
        r.params.get('page') === '2' &&
        r.params.get('size') === '10' &&
        r.params.get('uuid') === 'u-9' &&
        r.params.get('username') === 'ab' &&
        r.params.get('nickname') === '昵称'
    );
    req.flush({ code: 0, message: 'ok', data: { total: 0, data: [] } });
  });

  it('create 提交后端的 role/password/confirmPassword 必填字段', () => {
    void service
      .create({
        username: 'newuser',
        nickname: '新用户',
        role: 'ROLE_USER',
        password: 'Abcd@1234',
        confirmPassword: 'Abcd@1234',
      })
      .catch(() => void 0);

    const req = controller.expectOne('/api/users');
    expect(req.request.method).toBe('POST');
    const body = req.request.body as Record<string, unknown>;
    expect(body['role']).toBe('ROLE_USER');
    expect(body['password']).toBe('Abcd@1234');
    expect(body['confirmPassword']).toBe('Abcd@1234');
    expect(body['roleCode']).toBeUndefined();
    req.flush({ code: 0, message: 'ok', data: { userId: 'u-2', username: 'newuser', nickname: '新用户', role: 'ROLE_USER' } });
  });

  it('updateMe 仅提交后端允许的字段', () => {
    void service.updateMe({ nickname: '改名' }).catch(() => void 0);

    const req = controller.expectOne('/api/users/me');
    expect(req.request.method).toBe('PUT');
    const body = req.request.body as Record<string, unknown>;
    expect(body['nickname']).toBe('改名');
    expect(body['roleCode']).toBeUndefined();
    req.flush({ code: 0, message: 'ok', data: { userId: 'u-1', username: 'sudo', nickname: '改名', role: 'ROLE_ADMIN' } });
  });
});
