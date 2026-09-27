import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { ErrorBoundaryService } from '../../core/error/error-boundary.service';
import { ErrorFallbackComponent } from './error-fallback.component';

/**
 * 区域错误边界（对位 react-web ErrorBoundary）：
 * 错误态渲染统一兜底 UI 并隐藏投影内容，重试先复位再通知父级重新执行原操作
 */
@Component({
  selector: 'app-error-boundary',
  standalone: true,
  imports: [ErrorFallbackComponent],
  providers: [ErrorBoundaryService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (boundary.hasError()) {
      <app-error-fallback variant="local" [hasRetry]="true" (retry)="onRetry()" />
    } @else {
      <ng-content />
    }
  `,
  styles: [
    `
      :host {
        display: contents;
      }
    `
  ]
})
export class ErrorBoundaryComponent {
  protected readonly boundary = inject(ErrorBoundaryService);

  readonly retry = output<void>();

  runSafe<T>(fn: () => T | Promise<T>): T | Promise<T | undefined> | undefined {
    return this.boundary.runSafe(fn);
  }

  reset(): void {
    this.boundary.reset();
  }

  protected onRetry(): void {
    this.boundary.reset();
    this.retry.emit();
  }
}
