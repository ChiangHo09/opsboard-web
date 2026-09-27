import { TestBed } from '@angular/core/testing';
import { ErrorBoundaryService } from './error-boundary.service';
import { ErrorReportService } from './error-report.service';

describe('ErrorBoundaryService', () => {
  let reportMock: ReturnType<typeof vi.fn>;
  let service: ErrorBoundaryService;

  beforeEach(() => {
    reportMock = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        ErrorBoundaryService,
        { provide: ErrorReportService, useValue: { report: reportMock } },
      ],
    });
    service = TestBed.inject(ErrorBoundaryService);
  });

  it('同步抛错被捕获置错误态并上报，不向调用方抛出', () => {
    const result = service.runSafe(() => {
      throw new Error('sync-boom');
    });

    expect(result).toBeUndefined();
    expect(service.hasError()).toBe(true);
    expect(service.error()).toBeInstanceOf(Error);
    expect(reportMock).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'error', message: 'sync-boom' })
    );
  });

  it('同步成功直接返回结果，不置错误态不上报', () => {
    const result = service.runSafe(() => 42);

    expect(result).toBe(42);
    expect(service.hasError()).toBe(false);
    expect(service.error()).toBeNull();
    expect(reportMock).not.toHaveBeenCalled();
  });

  it('异步拒绝被捕获置错误态并上报，返回的 Promise 以 undefined 落定', async () => {
    const result = service.runSafe(() => Promise.reject(new Error('async-boom')));

    await expect(result).resolves.toBeUndefined();
    expect(service.hasError()).toBe(true);
    expect(service.error()).toBeInstanceOf(Error);
    expect(reportMock).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'error', message: 'async-boom' })
    );
  });

  it('异步成功透传结果，不置错误态不上报', async () => {
    const result = service.runSafe(() => Promise.resolve('ok'));

    await expect(result).resolves.toBe('ok');
    expect(service.hasError()).toBe(false);
    expect(reportMock).not.toHaveBeenCalled();
  });

  it('非 Error 抛出物按字符串生成消息上报', () => {
    service.runSafe(() => {
      throw 'plain-text-error';
    });

    expect(reportMock).toHaveBeenCalledWith(
      expect.objectContaining({ level: 'error', message: 'plain-text-error', stack: undefined })
    );
  });

  it('reset() 清空错误状态', async () => {
    service.runSafe(() => {
      throw new Error('to-reset');
    });
    expect(service.hasError()).toBe(true);

    service.reset();
    expect(service.hasError()).toBe(false);
    expect(service.error()).toBeNull();

    await expect(service.runSafe(() => Promise.resolve(1))).resolves.toBe(1);
  });
});
