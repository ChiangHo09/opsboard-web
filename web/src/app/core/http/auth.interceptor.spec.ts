import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { authInterceptor } from './auth.interceptor';
import { errorInterceptor } from './error.interceptor';
import { STORAGE_KEYS } from '../../shared/constants/storage-keys';

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
    sessionStorage.clear();
  });

  it('有 token 时注入 Bearer Authorization 头', () => {
    sessionStorage.setItem(STORAGE_KEYS.accessToken, 'token-1');
    http.get('/api/servers').subscribe();
    const req = controller.expectOne('/api/servers');
    expect(req.request.headers.get('Authorization')).toBe('Bearer token-1');
    req.flush({ code: 0, message: 'ok', data: null });
  });

  it('无 token 时不注入 Authorization 头', () => {
    http.get('/api/servers').subscribe();
    const req = controller.expectOne('/api/servers');
    expect(req.request.headers.get('Authorization')).toBeNull();
    req.flush({ code: 0, message: 'ok', data: null });
  });

  it('401 时触发 refresh 并重放原请求', () => {
    sessionStorage.setItem(STORAGE_KEYS.accessToken, 'expired');
    sessionStorage.setItem(STORAGE_KEYS.refreshToken, 'refresh-1');
    const result: unknown[] = [];
    http.get('/api/users/me').subscribe((data) => result.push(data));

    controller
      .expectOne('/api/users/me')
      .flush({ code: 10002, message: 'unauthorized' }, { status: 401, statusText: 'Unauthorized' });

    const refreshReq = controller.expectOne('/api/auth/refresh');
    expect(refreshReq.request.method).toBe('POST');
    expect(refreshReq.request.body).toEqual({ refreshToken: 'refresh-1' });
    refreshReq.flush({ code: 0, message: 'ok', data: { accessToken: 'token-2' } });

    const replay = controller.expectOne('/api/users/me');
    expect(replay.request.headers.get('Authorization')).toBe('Bearer token-2');
    replay.flush({ code: 0, message: 'ok', data: { userId: 'u1' } });
    // 拦截器层不解包 ApiResponse（解包职责在 ApiClient），只验证重放行为
    expect(result).toEqual([{ code: 0, message: 'ok', data: { userId: 'u1' } }]);
  });

  it('并发多个 401 只触发一次 refresh（单飞）', () => {
    sessionStorage.setItem(STORAGE_KEYS.accessToken, 'expired');
    sessionStorage.setItem(STORAGE_KEYS.refreshToken, 'refresh-1');
    http.get('/api/a').subscribe();
    http.get('/api/b').subscribe();
    http.get('/api/c').subscribe();

    controller.expectOne('/api/a').flush({}, { status: 401, statusText: 'Unauthorized' });
    controller.expectOne('/api/b').flush({}, { status: 401, statusText: 'Unauthorized' });
    controller.expectOne('/api/c').flush({}, { status: 401, statusText: 'Unauthorized' });

    const refreshReqs = controller.match((r) => r.url === '/api/auth/refresh');
    expect(refreshReqs.length).toBe(1);
    refreshReqs[0].flush({ code: 0, message: 'ok', data: { accessToken: 'token-2' } });

    for (const url of ['/api/a', '/api/b', '/api/c']) {
      controller.expectOne(url).flush({ code: 0, message: 'ok', data: null });
    }
  });

  it('刷新失败时清空会话并抛出错误', () => {
    vi.useFakeTimers();
    sessionStorage.setItem(STORAGE_KEYS.accessToken, 'expired');
    sessionStorage.setItem(STORAGE_KEYS.refreshToken, 'refresh-1');

    const errors: unknown[] = [];
    http.get('/api/users/me').subscribe({ error: (e) => errors.push(e) });
    controller.expectOne('/api/users/me').flush({}, { status: 401, statusText: 'Unauthorized' });
    controller
      .expectOne('/api/auth/refresh')
      .flush({}, { status: 401, statusText: 'Unauthorized' });

    try {
      vi.advanceTimersByTime(200);

      // 契约：会话清空 + 错误不吞；location.assign('/login') 为 jsdom 不可验证项，t04 联调手测
      expect(sessionStorage.getItem(STORAGE_KEYS.accessToken)).toBeNull();
      expect(sessionStorage.getItem(STORAGE_KEYS.refreshToken)).toBeNull();
      expect(errors.length).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
