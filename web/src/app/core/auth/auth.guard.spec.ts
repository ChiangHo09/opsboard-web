import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Router } from '@angular/router';
import { authGuard, permissionGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { ROUTE_PERMISSION_MAP } from './permissions';

describe('authGuard / permissionGuard', () => {
  let authService: AuthService;
  let router: Router;

  const route = {} as ActivatedRouteSnapshot;
  const state = (url: string) => ({ url }) as RouterStateSnapshot;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    authService = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    sessionStorage.clear();
  });

  it('未登录时 authGuard 重定向到 /login', () => {
    const result = TestBed.runInInjectionContext(() => authGuard(route, state('/app/dashboard')));
    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/login');
  });

  it('有 accessToken 时 authGuard 放行', () => {
    sessionStorage.setItem('accessToken', 'a-1');
    const result = TestBed.runInInjectionContext(() => authGuard(route, state('/app/dashboard')));
    expect(result).toBe(true);
  });

  it('无对应权限时 permissionGuard 重定向到 dashboard', () => {
    (authService as unknown as { _permissions: { set: (v: string[]) => void } })._permissions.set([
      'menu:dashboard'
    ]);
    const result = TestBed.runInInjectionContext(() =>
      permissionGuard(route, state('/app/settings'))
    );
    expect(result).toBeInstanceOf(UrlTree);
    expect((result as UrlTree).toString()).toBe('/app/dashboard');
  });

  it('有对应权限时 permissionGuard 放行', () => {
    (authService as unknown as { _permissions: { set: (v: string[]) => void } })._permissions.set([
      ROUTE_PERMISSION_MAP['/app/servers']
    ]);
    const result = TestBed.runInInjectionContext(() =>
      permissionGuard(route, state('/app/servers'))
    );
    expect(result).toBe(true);
  });

  it('设置页子路由按 /app/settings 根路径匹配权限', () => {
    (authService as unknown as { _permissions: { set: (v: string[]) => void } })._permissions.set([
      '*:*'
    ]);
    const result = TestBed.runInInjectionContext(() =>
      permissionGuard(route, state('/app/settings/users?keyword=a'))
    );
    expect(result).toBe(true);
  });

  it('router 可正常构造 UrlTree（冒烟）', () => {
    expect(router.createUrlTree(['/login'])).toBeInstanceOf(UrlTree);
  });
});
