import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  inject,
  signal,
  viewChild
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { AuthApiService, ChallengeData } from './auth-api.service';
import { Credentials } from '../../shared/models/user';
import { ApiError } from '../../core/http/api-error';
import { DotBackgroundComponent } from '../../shared/components/dot-background.component';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [FormsModule, DotBackgroundComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: block;
        position: relative;
        min-height: 100vh;
        overflow: hidden;
      }
      .login-container {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        padding: var(--clr-spacing-7, 2rem);
      }
      .brand-panel {
        flex: 1 1 60%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        color: var(--clr-color-action-700, #005f8b);
      }
      .brand-logo {
        height: 120px;
        width: auto;
        margin-bottom: var(--clr-spacing-4, 1rem);
      }
      .brand-title {
        font-size: 2.5rem;
        font-weight: 700;
        margin: 0;
        letter-spacing: -0.02em;
      }
      .login-card {
        flex: 0 0 auto;
        width: 100%;
        max-width: 400px;
        padding: var(--clr-spacing-7, 2rem);
        background: var(--clr-color-neutral-0, #fff);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        box-shadow: var(--clr-elevation-1, 0 1px 3px rgba(0, 0, 0, 0.12));
        z-index: 1;
      }
      .login-card h1 {
        text-align: center;
        margin-bottom: var(--clr-spacing-5, 1.5rem);
        font-size: 1.5rem;
        font-weight: 500;
      }
      .form-group {
        margin-bottom: var(--clr-spacing-4, 1rem);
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
        border: 1px solid var(--clr-color-neutral-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        outline: none;
        box-sizing: border-box;
      }
      .form-group input:focus {
        border-color: var(--clr-color-action-600, #0072a3);
        box-shadow: 0 0 0 2px var(--clr-color-action-200, #e1f0ff);
      }
      .error-message {
        margin-top: var(--clr-spacing-2, 0.5rem);
        padding: var(--clr-spacing-3, 0.75rem);
        background: var(--clr-color-danger-100, #e627000d);
        border-left: 3px solid var(--clr-color-danger-600, #e62700);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        color: var(--clr-color-danger-700, #a21c00);
        font-size: 0.8125rem;
      }
      .login-btn {
        width: 100%;
        padding: 0.5rem;
        margin-top: var(--clr-spacing-3, 0.75rem);
        font-size: 0.875rem;
        color: var(--clr-color-neutral-0, #fff);
        background: var(--clr-color-action-600, #0072a3);
        border: none;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        cursor: pointer;
      }
      .login-btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }
      .login-btn:hover:not(:disabled) {
        background: var(--clr-color-action-700, #005f8b);
      }
      @media (max-width: 768px) {
        .brand-panel {
          display: none;
        }
      }
    `
  ],
  template: `
    <app-dot-background />
    <div class="login-container">
      <div class="brand-panel">
        <img src="logo.svg" alt="logo" class="brand-logo" />
        <h1 class="brand-title">运维信息表</h1>
      </div>
      <div class="login-card">
        <h1>运维信息表</h1>
        <div class="form-group">
          <label for="username">用户名</label>
          <input
            id="username"
            #usernameInput
            type="text"
            [(ngModel)]="username"
            autocomplete="username"
            (keydown.enter)="onSubmit()"
          />
        </div>
        <div class="form-group">
          <label for="password">密码</label>
          <input
            id="password"
            type="password"
            [(ngModel)]="password"
            autocomplete="current-password"
            (keydown.enter)="onSubmit()"
          />
        </div>
        <div
          aria-hidden="true"
          style="opacity: 0; position: absolute; top: -9999px; left: -9999px; height: 0; overflow: hidden"
        >
          <label [for]="honeypotFieldName()">请勿填写此字段</label>
          <input
            type="text"
            [id]="honeypotFieldName()"
            [name]="honeypotFieldName()"
            [tabindex]="-1"
            autocomplete="off"
            [ngModel]="honeypotValue()"
            (ngModelChange)="honeypotValue.set($event)"
          />
        </div>
        @if (errorMessage()) {
          <div class="error-message">{{ errorMessage() }}</div>
        }
        <button
          type="button"
          class="login-btn"
          [disabled]="isSubmitting()"
          (click)="onSubmit()"
        >
          {{ isSubmitting() ? '登录中...' : '登录' }}
        </button>
      </div>
    </div>
  `
})
export class LoginPageComponent implements AfterViewInit, OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly authApi = inject(AuthApiService);
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = { subscriptions: new Subscription() };

  username = '';
  password = '';

  readonly isSubmitting = signal(false);
  readonly errorMessage = signal('');
  readonly challengeToken = signal('');
  readonly challengePayload = signal('');
  readonly honeypotFieldName = signal('');
  readonly honeypotHv = signal('');
  readonly honeypotValue = signal('');

  private readonly usernameRef = viewChild<ElementRef<HTMLInputElement>>('usernameInput');

  ngAfterViewInit(): void {
    this.loadChallenge();
    queueMicrotask(() => {
      this.usernameRef()?.nativeElement?.focus();
    });
  }

  ngOnDestroy(): void {
    this.destroyRef.subscriptions.unsubscribe();
  }

  loadChallenge(): void {
    this.destroyRef.subscriptions.add(
      this.authApi.getChallenge().subscribe({
        next: (res) => {
          this.challengeToken.set(res.token);
          this.challengePayload.set(res.payload);
          try {
            const decoded = JSON.parse(atob(res.payload)) as ChallengeData;
            this.honeypotFieldName.set(decoded.hn ?? '');
            this.honeypotHv.set(decoded.hv ?? '');
          } catch {
            this.honeypotFieldName.set('');
            this.honeypotHv.set('');
          }
        },
        error: () => {
          this.errorMessage.set('无法获取安全验证，请刷新重试。');
          this.cdr.markForCheck();
        }
      })
    );
  }

  async onSubmit(): Promise<void> {
    if (this.isSubmitting()) return;

    const username = this.username.trim();
    const password = this.password;
    if (!username || !password) {
      this.errorMessage.set('请输入用户名和密码。');
      return;
    }

    this.isSubmitting.set(true);
    this.errorMessage.set('');
    this.cdr.markForCheck();

    try {
      const challengeData = this.parseChallengePayload();
      let nonce = 0;
      if (challengeData) {
        const prefix = '0'.repeat(challengeData.pd);
        const maxNonce = 500_000;
        while (nonce <= maxNonce) {
          const hash = await this.sha256Hex(`${challengeData.ps}${nonce}`);
          if (hash.startsWith(prefix)) break;
          nonce++;
          if (nonce > maxNonce) {
            this.errorMessage.set('安全验证超时，请重试。');
            this.isSubmitting.set(false);
            this.loadChallenge();
            return;
          }
        }
      }

      const env = {
        submitTime: Date.now(),
        wd: typeof navigator !== 'undefined' ? navigator.webdriver : false,
        w: typeof window !== 'undefined' ? window.screen.width : 0,
        h: typeof window !== 'undefined' ? window.screen.height : 0
      };
      const envBase64 = typeof btoa !== 'undefined' ? btoa(JSON.stringify(env)) : '';

      const honeypotField = this.honeypotFieldName();
      const credentials: Credentials = {
        username,
        password,
        ct: this.challengeToken() || undefined,
        cp: this.challengePayload() || undefined,
        cn: nonce,
        ce: envBase64 || undefined,
        ...(honeypotField ? { [honeypotField]: this.honeypotValue() || this.honeypotHv() } : {})
      };

      this.destroyRef.subscriptions.add(
        this.auth.login(credentials).subscribe({
          next: () => {
            this.destroyRef.subscriptions.add(
              this.auth.loadCurrentUser().subscribe({
                next: () => {
                  this.isSubmitting.set(false);
                  void this.router.navigate(['/app/dashboard']);
                },
                error: () => {
                  this.isSubmitting.set(false);
                  void this.router.navigate(['/app/dashboard']);
                }
              })
            );
          },
          error: (err: unknown) => {
            this.isSubmitting.set(false);
            this.errorMessage.set(this.parseLoginError(err));
            this.cdr.markForCheck();
            this.loadChallenge();
          }
        })
      );
    } catch {
      this.isSubmitting.set(false);
      this.errorMessage.set('登录处理异常，请重试。');
      this.cdr.markForCheck();
    }
  }

  private parseChallengePayload(): ChallengeData | null {
    const raw = this.challengePayload();
    if (!raw) return null;
    try {
      return JSON.parse(atob(raw)) as ChallengeData;
    } catch {
      return null;
    }
  }

  private parseLoginError(error: unknown): string {
    if (error instanceof ApiError) {
      if (typeof error.data === 'string' && error.data) {
        return error.data;
      }
      return error.message || '登录失败，请检查用户名和密码。';
    }
    return '登录失败，请检查网络连接后重试。';
  }

  private async sha256Hex(plainText: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(plainText);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = new Uint8Array(hashBuffer);
    return Array.from(hashArray)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
}
