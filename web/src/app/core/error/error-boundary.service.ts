import { Injectable, inject, signal } from '@angular/core';
import { ErrorReportService } from './error-report.service';

/**
 * 区域错误边界状态服务（对位 react-web ErrorBoundary）：
 * runSafe 捕获同步/异步错误并置错误态、转交错误日志上报，不向调用方重抛；
 * 由 ErrorBoundaryComponent 以组件级 provider 提供，保证每个区域独立实例
 */
@Injectable()
export class ErrorBoundaryService {
  private readonly errorReport = inject(ErrorReportService);

  readonly hasError = signal(false);
  readonly error = signal<unknown>(null);

  runSafe<T>(fn: () => T | Promise<T>): T | Promise<T | undefined> | undefined {
    try {
      const result = fn();
      if (result instanceof Promise) {
        return result.catch((error: unknown) => {
          this.capture(error);
          return undefined;
        });
      }
      return result;
    } catch (error) {
      this.capture(error);
      return undefined;
    }
  }

  reset(): void {
    this.hasError.set(false);
    this.error.set(null);
  }

  private capture(error: unknown): void {
    this.error.set(error);
    this.hasError.set(true);
    this.errorReport.report({
      level: 'error',
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
  }
}
