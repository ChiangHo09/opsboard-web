import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ClrIcon } from '@clr/angular';

/**
 * 统一错误兜底 UI（对位 react-web GlobalErrorFallback / LocalErrorFallback）：
 * variant='global' 全屏兜底，variant='local' 区域兜底
 */
@Component({
  selector: 'app-error-fallback',
  standalone: true,
  imports: [ClrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="error-fallback" [class.error-fallback-global]="variant() === 'global'">
      <cds-icon
        class="fallback-icon"
        [shape]="variant() === 'global' ? 'warning-standard' : 'error-standard'"
        [size]="variant() === 'global' ? '60' : '48'"
      ></cds-icon>
      @if (variant() === 'global') {
        <h1 class="fallback-title">应用出错了</h1>
        <p class="fallback-description">很抱歉，程序遇到了一个意外问题，导致无法继续。</p>
        <div class="fallback-actions">
          <button type="button" class="btn btn-primary" (click)="reloadPage()">刷新页面</button>
          @if (hasRetry()) {
            <button type="button" class="btn btn-outline" (click)="retry.emit()">重试</button>
          }
        </div>
      } @else {
        <h2 class="fallback-title">此模块加载失败</h2>
        <p class="fallback-description">请尝试重试或刷新页面</p>
        <div class="fallback-actions">
          @if (hasRetry()) {
            <button type="button" class="btn btn-primary" (click)="retry.emit()">重试</button>
            <button type="button" class="btn btn-outline" (click)="reloadPage()">刷新页面</button>
          } @else {
            <button type="button" class="btn btn-primary" (click)="reloadPage()">刷新页面</button>
          }
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
      .error-fallback {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 100%;
        flex: 1;
        min-height: 0;
        width: 100%;
        box-sizing: border-box;
        padding: var(--app-spacing-8, 2rem);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .error-fallback-global {
        height: 100vh;
        width: 100vw;
        min-height: 0;
      }
      .fallback-icon {
        margin-bottom: var(--app-spacing-4, 1rem);
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }
      .error-fallback-global .fallback-icon {
        color: var(--cds-alias-status-danger-shade, #c21d00);
      }
      .fallback-title {
        margin: 0;
        font-size: var(--app-h4-font-size);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
      }
      .fallback-description {
        margin: var(--app-spacing-2, 0.5rem) 0 0;
        font-size: var(--app-p1-font-size);
        color: var(--cds-global-color-gray-500, #6a6a6a);
        text-align: center;
      }
      .fallback-actions {
        display: flex;
        gap: var(--app-spacing-2, 0.5rem);
        margin-top: var(--app-spacing-4, 1rem);
      }
    `
  ]
})
export class ErrorFallbackComponent {
  readonly variant = input<'global' | 'local'>('local');
  readonly hasRetry = input(false);
  readonly retry = output<void>();

  reloadPage(): void {
    location.reload();
  }
}
