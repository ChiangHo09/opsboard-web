import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ClrPasswordModule } from '@clr/angular/forms/password';
import { ClrIconModule } from '@clr/angular/icon';
import { AuthService } from './auth.service';
import { AuthApiService } from '../../features/auth/auth-api.service';
import { ApiError } from '../http/api-error';
import { DotBackgroundComponent } from '../../shared/components/dot-background.component';
import { STORAGE_KEYS } from '../../shared/constants/storage-keys';

@Component({
  selector: 'app-session-expired-overlay',
  standalone: true,
  imports: [FormsModule, ClrPasswordModule, ClrIconModule, DotBackgroundComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="overlay">
      <app-dot-background />
      <div class="panel">
        <h2>会话已锁定</h2>
        <p>您已长时间未操作，会话已安全锁定。请输入密码继续使用。</p>
        <form class="reauth-form" (ngSubmit)="onReauth()">
          <clr-password-container>
            <label for="reauth-password">密码</label>
            <input
              clrPassword
              id="reauth-password"
              #reauthPasswordInput
              name="reauth-password"
              [(ngModel)]="reauthPassword"
              autocomplete="current-password"
            />
          </clr-password-container>
          @if (reauthError()) {
            <div class="error active">
              <cds-icon shape="info-circle" class="is-solid" status="danger"></cds-icon>
              <span>{{ reauthError() }}</span>
            </div>
          }
          <div class="actions">
            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="reauthLoading()"
            >
              {{ reauthLoading() ? '验证中...' : '密码续接' }}
            </button>
            <button
              type="button"
              class="btn btn-outline"
              [disabled]="reauthLoading()"
              (click)="relogin()"
            >
              退出登录
            </button>
          </div>
        </form>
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
        overflow: hidden;
        z-index: 9999;
      }
      .panel {
        position: relative;
        z-index: 1;
        background: var(--cds-global-color-gray-0, #ffffff);
        padding: var(--app-spacing-8, 3rem) var(--app-spacing-7, 2rem);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.08);
        text-align: center;
        width: 100%;
        max-width: 420px;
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
        width: 100%;
        margin: 0 auto;
      }
      .reauth-form clr-password-container {
        display: block;
        width: 100%;
      }
      ::ng-deep .reauth-form .clr-control-container,
      ::ng-deep .reauth-form .clr-input-wrapper,
      ::ng-deep .reauth-form .clr-input-group {
        width: 100%;
        max-width: 100%;
      }
      .reauth-form input {
        width: 100%;
        min-width: 0;
      }
      .actions {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-2, 0.5rem);
        margin-top: var(--app-spacing-4, 1rem);
      }
      .actions .btn {
        width: 100%;
        margin: 0;
      }
    `
  ]
})
export class SessionExpiredOverlayComponent {
  private readonly auth = inject(AuthService);
  private readonly authApi = inject(AuthApiService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly reauthLoading = signal(false);
  readonly reauthError = signal('');
  reauthPassword = '';

  private readonly passwordRef = viewChild<ElementRef<HTMLInputElement>>('reauthPasswordInput');

  constructor() {
    afterNextRender(() => {
      this.passwordRef()?.nativeElement?.focus();
    });
  }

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
          sessionStorage.setItem(STORAGE_KEYS.accessToken, data.accessToken);
          sessionStorage.setItem(STORAGE_KEYS.refreshToken, data.refreshToken);
          sessionStorage.removeItem(STORAGE_KEYS.sessionLocked);
          if (data.permissions) {
            sessionStorage.setItem(STORAGE_KEYS.permissions, JSON.stringify(data.permissions));
          }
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
