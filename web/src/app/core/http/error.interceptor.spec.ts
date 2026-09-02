import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ApiError } from './api-error';
import { authInterceptor } from './auth.interceptor';
import { errorInterceptor } from './error.interceptor';
import { NotificationService } from '../notify/notification.service';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let notification: NotificationService;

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
    notification = TestBed.inject(NotificationService);
  });

  afterEach(() => {
    controller.verify();
    sessionStorage.clear();
  });

  it('HTTP 错误转换为 ApiError 并按业务码分流 warning（乐观锁 409000）', () => {
    const spy = vi.spyOn(notification, 'warning');
    const errors: unknown[] = [];
    http.get('/api/customers').subscribe({ error: (e) => errors.push(e) });
    controller
      .expectOne('/api/customers')
      .flush({ code: 409000, message: '版本冲突' }, { status: 409, statusText: 'Conflict' });

    const error = errors[0] as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe(409000);
    expect(error.status).toBe(409);
    expect(spy).toHaveBeenCalledWith('版本冲突');
    expect(error.handled).toBe(true);
  });

  it('401 不做全局分流（authInterceptor 负责刷新）', () => {
    const spy = vi.spyOn(notification, 'error');
    const errors: unknown[] = [];
    http.get('/api/users/me').subscribe({ error: (e) => errors.push(e) });
    controller.expectOne('/api/users/me').flush({}, { status: 401, statusText: 'Unauthorized' });

    // 无 refreshToken：刷新失败错误原样抛出，但不应触发全局通知分流
    expect(spy).not.toHaveBeenCalled();
    expect(errors.length).toBe(1);
  });

  it('业务系统错误（HTTP 400 + code 10000 段）分流为 error', () => {
    const spy = vi.spyOn(notification, 'error');
    const errors: unknown[] = [];
    http.get('/api/servers').subscribe({ error: (e) => errors.push(e) });
    controller
      .expectOne('/api/servers')
      .flush({ code: 10001, message: '参数错误' }, { status: 400, statusText: 'Bad Request' });

    const error = errors[0] as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe(10001);
    expect(spy).toHaveBeenCalledWith('参数错误');
  });

  it('锁屏态下静默分流', () => {
    sessionStorage.setItem('sessionLocked', '1');
    const spy = vi.spyOn(notification, 'error');
    const errors: unknown[] = [];
    http.get('/api/servers').subscribe({ error: (e) => errors.push(e) });
    controller
      .expectOne('/api/servers')
      .flush({ code: 10001, message: '参数错误' }, { status: 400, statusText: 'Bad Request' });

    expect(spy).not.toHaveBeenCalled();
    expect((errors[0] as ApiError).handled).toBe(false);
  });
});
