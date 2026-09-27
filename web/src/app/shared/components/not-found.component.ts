import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ClrIcon } from '@clr/angular';
import { AuthService } from '../../core/auth/auth.service';

/**
 * 404 页面（Clarity 空状态规范，对位 app-error-fallback 的图标 + 标题 + 描述 + 按钮结构）
 */
@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [ClrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="not-found-container">
      <cds-icon class="not-found-icon" shape="error-standard" size="60"></cds-icon>
      <h1 class="not-found-title">页面未找到</h1>
      <p class="not-found-desc">抱歉，您访问的页面不存在或已被移动。</p>
      <div class="not-found-actions">
        <button type="button" class="btn btn-primary" (click)="handleBackHome()">
          返回首页
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        height: 100%;
        width: 100%;
        box-sizing: border-box;
      }

      :host-context(.content-body) {
        min-height: 100%;
      }

      .not-found-container {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        padding: var(--app-spacing-8, 2rem);
        box-sizing: border-box;
        max-width: 480px;
        color: var(--cds-global-color-gray-600, #565656);
      }

      .not-found-icon {
        margin-bottom: var(--app-spacing-4, 1rem);
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }

      .not-found-title {
        margin: 0;
        font-size: var(--app-h2-font-size, 1.5rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
        color: var(--cds-global-color-gray-800, #1a1a1a);
      }

      .not-found-desc {
        margin: var(--app-spacing-2, 0.5rem) 0 0;
        font-size: var(--app-p1-font-size, 0.8125rem);
        line-height: 1.6;
        color: var(--cds-global-color-gray-500, #6a6a6a);
      }

      .not-found-actions {
        display: flex;
        gap: var(--app-spacing-2, 0.5rem);
        margin-top: var(--app-spacing-5, 1.25rem);
      }
    `
  ]
})
export class NotFoundComponent {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  handleBackHome(): void {
    if (this.authService.isAuthenticated()) {
      void this.router.navigateByUrl('/app/dashboard');
    } else {
      void this.router.navigateByUrl('/login');
    }
  }
}
