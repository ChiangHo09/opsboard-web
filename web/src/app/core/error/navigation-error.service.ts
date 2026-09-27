import { Injectable, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { ErrorReportService } from './error-report.service';

/**
 * 路由级导航/懒加载失败状态（对位 react-web 路由段 error.tsx）：
 * 失败时上报并置错误态供内容区渲染兜底，重试重新导航失败目标，成功导航后自动复位
 */
@Injectable({ providedIn: 'root' })
export class NavigationErrorService {
  private readonly router = inject(Router);
  private readonly errorReport = inject(ErrorReportService);

  readonly navigationError = signal<unknown>(null);

  constructor() {
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => this.reset());
  }

  handle(error: unknown): void {
    this.navigationError.set(error);
    const cause = unwrapCause(error);
    this.errorReport.report({
      level: 'error',
      message: cause instanceof Error ? cause.message : String(cause),
      stack: cause instanceof Error ? cause.stack : undefined,
      apiPath: failedUrl(error) ?? undefined,
    });
  }

  retry(): void {
    const url = failedUrl(this.navigationError()) ?? this.router.url;
    this.reset();
    this.router.navigateByUrl(url).catch(() => {});
  }

  reset(): void {
    this.navigationError.set(null);
  }
}

function failedUrl(error: unknown): string | null {
  const url = (error as { url?: unknown } | null)?.url;
  return typeof url === 'string' ? url : null;
}

function unwrapCause(error: unknown): unknown {
  return (error as { error?: unknown } | null)?.error ?? error;
}
