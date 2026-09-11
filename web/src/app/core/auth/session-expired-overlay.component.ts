import { inject } from '@angular/core';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';
import { AuthApiService } from '../../features/auth/auth-api.service';
import { ApiError } from '../http/api-error';

@Component({
  selector: 'app-session-expired-overlay',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overlay">
      <div class="panel">
        <h2>会话已锁定</h2>
        <p>您已长时间未操作，会话已安全锁定。</p>
        @if (!showReauth()) {
          <div class="actions">
            <button type="button" class="btn-primary" (click)="showReauth.set(true)">密码续接</button>
            <button type="button" class="btn-outline" (click)="relogin()">退出登录</button>
          </div>
        } @else {
          <div class="reauth-form">
            <div class="form-group">
              <label for="reauth-password">密码</label>
              <input
                id="reauth-password"
                type="password"
                [(ngModel)]="reauthPassword"
                autocomplete="current-password"
                (keydown.enter)="onReauth()"
              />
            </div>
            @if (reauthError()) {
              <div class="error-message">{{ reauthError() }}</div>
            }
            <div class="actions">
              <button
                type="button"
                class="btn-primary"
                [disabled]="reauthLoading()"
                (click)="onReauth()"
              >
                {{ reauthLoading() ? '验证中...' : '确认' }}
              </button>
              <button
                type="button"
                class="btn-outline"
                [disabled]="reauthLoading()"
                (click)="relogin()"
              >
                退出登录
              </button>
            </div>
          </div>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .overlay {
        position: fixed;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--cds-global-color-gray-700, #313131);
        z-index: 9999;
      }
      .panel {
        background: var(--cds-global-color-gray-0, #ffffff);
        padding: var(--app-spacing-7, 2rem);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        text-align: center;
        width: 100%;
        max-width: 380px;
      }
      .panel h2 {
        margin: 0 0 0.5rem;
        font-size: 1.25rem;
      }
      .panel p {
        margin: 0 0 1.5rem;
        color: var(--cds-global-color-gray-600, #565656);
        font-size: 0.875rem;
      }
      .reauth-form {
        text-align: left;
      }
      .form-group {
        margin-bottom: var(--app-spacing-3, 0.75rem);
      }
      .form-group label {
        display: block;
        margin-bottom: 0.25rem;
        font-size: 0.75rem;
        font-weight: 600;
        text-transform: uppercase;
      }
      .form-group input {
        width: 100%;
        padding: 0.5rem 0.75rem;
        font-size: 0.875rem;
        border: 1px solid var(--cds-global-color-gray-600, #6a6a6a);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        outline: none;
        box-sizing: border-box;
      }
      .form-group input:focus {
        border-color: var(--app-color-action-600, #0072a3);
        box-shadow: 0 0 0 2px var(--app-color-action-200, #e1f0ff);
      }
      .error-message {
        margin-bottom: var(--app-spacing-3, 0.75rem);
        padding: var(--app-spacing-2, 0.5rem);
        background: var(--cds-alias-status-danger-tint, #e627000d);
        border-left: 3px solid var(--cds-alias-status-danger, #e62700);
        color: var(--cds-alias-status-danger-shade, #a21c00);
        font-size: 0.8125rem;
      }
      .actions {
        display: flex;
        gap: var(--app-spacing-3, 0.75rem);
        justify-content: center;
        margin-top: var(--app-spacing-4, 1rem);
      }
      .btn-primary {
        padding: 0.5rem 1.5rem;
        font-size: 0.875rem;
        color: var(--cds-global-color-gray-0, #fff);
        background: var(--app-color-action-600, #0072a3);
        border: none;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        cursor: pointer;
      }
      .btn-primary:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .btn-primary:hover:not(:disabled) {
        background: var(--app-color-action-700, #005f8b);
      }
      .btn-outline {
        padding: 0.5rem 1.5rem;
        font-size: 0.875rem;
        color: var(--cds-global-color-gray-600, #565656);
        background: var(--cds-global-color-gray-0, #fff);
        border: 1px solid var(--cds-global-color-gray-400, #9a9a9a);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        cursor: pointer;
      }
      .btn-outline:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .btn-outline:hover:not(:disabled) {
        background: var(--cds-global-color-gray-100, #f0f0f0);
      }
    `
  ]
})
export class SessionExpiredOverlayComponent {
  private readonly auth = inject(AuthService);
  private readonly authApi = inject(AuthApiService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly showReauth = signal(false);
  readonly reauthLoading = signal(false);
  readonly reauthError = signal('');
  reauthPassword = '';

  onReauth(): void {
    const password = this.reauthPassword.trim();
    if (!password) {
      this.reauthError.set('请输入密码。');
      return;
    }

    this.reauthLoading.set(true);
    this.reauthError.set('');

    const refreshToken = this.auth.refreshToken;
    if (!refreshToken) {
      this.relogin();
      return;
    }

    this.authApi.reauth(refreshToken, password).subscribe({
      next: (data) => {
        try {
          sessionStorage.setItem('accessToken', data.accessToken);
          sessionStorage.setItem('refreshToken', data.refreshToken);
          sessionStorage.removeItem('sessionLocked');
        } catch {
          // ignore
        }
        window.location.reload();
      },
      error: (err: unknown) => {
        this.reauthLoading.set(false);
        if (err instanceof ApiError) {
          this.reauthError.set(
            (typeof err.data === 'string' && err.data) || err.message || '验证失败'
          );
        } else {
          this.reauthError.set('验证失败，请重试。');
        }
        this.cdr.markForCheck();
      }
    });
  }

  relogin(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
