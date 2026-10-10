import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';
import { STORAGE_KEYS } from '../../shared/constants/storage-keys';

describe('AuthService', () => {
  let service: AuthService;
  let controller: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(AuthService);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    controller.verify();
    sessionStorage.clear();
  });

  it('hasPermission：包含具体权限或 *:* 通配符时为 true', () => {
    const permissions = (service as unknown as { _permissions: { set: (v: string[]) => void } })
      ._permissions;
    permissions.set(['menu:dashboard']);
    expect(service.hasPermission('menu:dashboard')).toBe(true);
    expect(service.hasPermission('menu:stats')).toBe(false);
    permissions.set(['*:*']);
    expect(service.hasPermission('menu:stats')).toBe(true);
  });

  it('login 成功后存储 token 与权限', async () => {
    const responsePromise = firstValueFromResponse(
      service.login({ username: 'admin', password: 'pw' })
    );
    controller.expectOne('/api/auth/login').flush({
      code: 0,
      message: 'ok',
      data: { accessToken: 'a-1', refreshToken: 'r-1', permissions: ['menu:dashboard'] }
    });
    const response = await responsePromise;

    expect(response.accessToken).toBe('a-1');
    expect(sessionStorage.getItem(STORAGE_KEYS.accessToken)).toBe('a-1');
    expect(sessionStorage.getItem(STORAGE_KEYS.refreshToken)).toBe('r-1');
    expect(service.permissions()).toEqual(['menu:dashboard']);
  });

  it('refreshOnce 并发调用只发一次刷新请求', () => {
    sessionStorage.setItem(STORAGE_KEYS.refreshToken, 'r-1');
    const results: string[] = [];
    service.refreshOnce().subscribe((token) => results.push(token));
    service.refreshOnce().subscribe((token) => results.push(token));
    service.refreshOnce().subscribe((token) => results.push(token));

    const refreshReqs = controller.match((r) => r.url === '/api/auth/refresh');
    expect(refreshReqs.length).toBe(1);
    refreshReqs[0].flush({ code: 0, message: 'ok', data: { accessToken: 'a-2' } });

    expect(results).toEqual(['a-2', 'a-2', 'a-2']);
    expect(sessionStorage.getItem(STORAGE_KEYS.accessToken)).toBe('a-2');
  });

  it('triggerSessionTimeout 写入锁定标记（本地锁定）', () => {
    sessionStorage.setItem(STORAGE_KEYS.refreshToken, 'r-1');
    service.triggerSessionTimeout();

    expect(sessionStorage.getItem(STORAGE_KEYS.sessionLocked)).toBe('1');
    expect(service.isSessionLocked()).toBe(true);
  });

  it('initialize：无 token 时清锁定标记并返回 null', async () => {
    sessionStorage.setItem(STORAGE_KEYS.sessionLocked, '1');
    const result = await firstValueFromResponse(service.initialize());
    expect(result).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEYS.sessionLocked)).toBeNull();
    expect(service.isLoading()).toBe(false);
  });

  it('initialize：有 token 时拉取当前用户并恢复权限', async () => {
    sessionStorage.setItem(STORAGE_KEYS.accessToken, 'a-1');
    sessionStorage.setItem(STORAGE_KEYS.permissions, JSON.stringify(['menu:stats']));

    const resultPromise = firstValueFromResponse(service.initialize());
    controller.expectOne('/api/users/me').flush({
      code: 0,
      message: 'ok',
      data: { userId: 'u1', username: 'admin', permissions: ['menu:stats', 'menu:servers'] }
    });
    const result = await resultPromise;

    expect(result?.userId).toBe('u1');
    expect(service.permissions()).toEqual(['menu:stats', 'menu:servers']);
    expect(service.isAuthenticated()).toBe(true);
  });

  it('initialize：锁定态下 getMe 失败不清空会话（Bug 1 契约）', async () => {
    sessionStorage.setItem(STORAGE_KEYS.accessToken, 'a-1');
    sessionStorage.setItem(STORAGE_KEYS.refreshToken, 'r-1');
    sessionStorage.setItem(STORAGE_KEYS.sessionLocked, '1');

    const resultPromise = firstValueFromResponse(service.initialize());
    controller
      .expectOne('/api/users/me')
      .flush({ code: 10002, message: 'unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    controller
      .expectOne('/api/auth/refresh')
      .flush({ code: 10002, message: 'refresh failed' }, { status: 401, statusText: 'Unauthorized' });
    const result = await resultPromise;

    expect(result).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEYS.accessToken)).toBe('a-1');
    expect(service.isSessionLocked()).toBe(true);
  });

  it('logout / clearSession 确保所有存储键被清空且状态复位', () => {
    sessionStorage.setItem(STORAGE_KEYS.accessToken, 'a-1');
    sessionStorage.setItem(STORAGE_KEYS.refreshToken, 'r-1');
    sessionStorage.setItem(STORAGE_KEYS.permissions, JSON.stringify(['menu:dashboard']));
    sessionStorage.setItem(STORAGE_KEYS.sessionLocked, '1');
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.accessToken, 'a-1');
      localStorage.setItem(STORAGE_KEYS.refreshToken, 'r-1');
      localStorage.setItem(STORAGE_KEYS.permissions, JSON.stringify(['menu:dashboard']));
      localStorage.setItem(STORAGE_KEYS.lastActivityTime, '123456789');
    }

    service.clearSession();

    expect(sessionStorage.getItem(STORAGE_KEYS.accessToken)).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEYS.refreshToken)).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEYS.permissions)).toBeNull();
    expect(sessionStorage.getItem(STORAGE_KEYS.sessionLocked)).toBeNull();
    if (typeof localStorage !== 'undefined') {
      expect(localStorage.getItem(STORAGE_KEYS.accessToken)).toBeNull();
      expect(localStorage.getItem(STORAGE_KEYS.refreshToken)).toBeNull();
      expect(localStorage.getItem(STORAGE_KEYS.permissions)).toBeNull();
      expect(localStorage.getItem(STORAGE_KEYS.lastActivityTime)).toBeNull();
    }
    expect(service.permissions()).toEqual([]);
    expect(service.user()).toBeNull();
  });
});

/** 手动订阅转 Promise：保证「先订阅 → 同步 flush → await」的测试时序 */
function firstValueFromResponse<T>(source: Observable<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    source.subscribe({ next: resolve, error: reject });
  });
}
