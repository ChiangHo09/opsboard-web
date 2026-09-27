import { TestBed } from '@angular/core/testing';
import { NavigationEnd, NavigationError, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { ErrorReportService } from './error-report.service';
import { NavigationErrorService } from './navigation-error.service';

describe('NavigationErrorService', () => {
  let events$: Subject<unknown>;
  let navigateByUrlMock: ReturnType<typeof vi.fn>;
  let reportMock: ReturnType<typeof vi.fn>;
  let service: NavigationErrorService;

  beforeEach(() => {
    events$ = new Subject();
    navigateByUrlMock = vi.fn(() => Promise.resolve(true));
    reportMock = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        NavigationErrorService,
        {
          provide: Router,
          useValue: {
            events: events$.asObservable(),
            url: '/app/dashboard',
            navigateByUrl: navigateByUrlMock,
          },
        },
        { provide: ErrorReportService, useValue: { report: reportMock } },
      ],
    });
    service = TestBed.inject(NavigationErrorService);
  });

  it('导航失败置错误态并上报原始错误与目标 URL', () => {
    const cause = new Error('chunk load failed');
    service.handle(new NavigationError(2, '/app/tickets', cause));

    expect(service.navigationError()).toBeInstanceOf(NavigationError);
    expect(reportMock).toHaveBeenCalledWith(
      expect.objectContaining({
        level: 'error',
        message: 'chunk load failed',
        apiPath: '/app/tickets',
      })
    );
  });

  it('retry 清空错误态并重新导航失败目标', async () => {
    service.handle(new NavigationError(2, '/app/tickets', new Error('boom')));
    service.retry();

    expect(service.navigationError()).toBeNull();
    expect(navigateByUrlMock).toHaveBeenCalledWith('/app/tickets');
    await Promise.resolve();
  });

  it('无目标 URL 时 retry 导航当前 URL', () => {
    service.handle(new Error('plain'));
    service.retry();

    expect(navigateByUrlMock).toHaveBeenCalledWith('/app/dashboard');
  });

  it('成功导航（NavigationEnd）自动复位错误态', () => {
    service.handle(new NavigationError(2, '/app/tickets', new Error('boom')));
    events$.next(new NavigationEnd(3, '/app/tickets', '/app/tickets'));

    expect(service.navigationError()).toBeNull();
  });

  it('非 Error 错误按字符串生成消息，不上报 stack', () => {
    service.handle('nav-failed');

    expect(reportMock).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'error', message: 'nav-failed', stack: undefined })
    );
  });
});
