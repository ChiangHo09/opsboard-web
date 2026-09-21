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
import { ClarityModule } from '@clr/angular';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [FormsModule, ClarityModule, DotBackgroundComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .login-wrapper {
        background: transparent !important;
        background-size: 100% !important;
        position: relative;
        display: flex;
        align-items: center;
        justify-content: flex-start;
        min-height: 100vh;
        padding: var(--app-spacing-6, 1.5rem);
      }
      .login-wrapper .login {
        z-index: 1;
        width: 420px;
        max-width: calc(50vw - var(--app-spacing-6, 1.5rem));
        min-height: 0;
        height: auto;
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12), 0 2px 8px rgba(0, 0, 0, 0.08);
        padding: var(--app-spacing-8, 3rem) var(--app-spacing-7, 2rem);
        margin-left: calc(25vw - 210px);
      }
      .login-wrapper .login::after {
        content: none;
      }
      .login-header {
        display: none;
      }
      .login-body .login-logo {
        display: block;
        height: 48px;
        width: auto;
        margin: 0 auto var(--app-spacing-5, 1.5rem);
      }
      .login .login-body {
        width: 100%;
        margin: 0 auto;
        text-align: center;
      }
      .login .login-body .login-logo {
        text-align: center;
      }
      .login .login-body .title {
        text-align: center;
      }
      .login .login-footer {
        margin-top: var(--clr-login-footer-gap);
      }
    `
  ],
  template: `
    <div class="login-wrapper">
      <app-dot-background />
      <div class="login">
        <div class="login-header">
        <div class="login-body">
            <img src="logo.svg" alt="logo" class="login-logo" />
            <h1 class="title welcome">
            运维信息表
          </h1>
          <div class="login-group">
            <clr-input-container>
              <label for="username">用户名</label>
              <input
                clrInput
                id="username"
                #usernameInput
                type="text"
                name="username"
                [(ngModel)]="username"
                autocomplete="username"
                (keydown.enter)="onSubmit()"
              />
            </clr-input-container>
            <clr-password-container>
              <label for="password">密码</label>
              <input
                clrPassword
                id="password"
                name="password"
                [(ngModel)]="password"
                autocomplete="current-password"
                (keydown.enter)="onSubmit()"
              />
            </clr-password-container>
            <div
              aria-hidden="true"
              style="opacity:0;position:absolute;top:-9999px;left:-9999px;height:0;overflow:hidden"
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
              <div class="error">
                <cds-icon shape="info-circle" class="is-solid" status="danger"></cds-icon>
                <span>{{ errorMessage() }}</span>
              </div>
            }
            <button
              type="button"
              class="btn btn-primary login-btn"
              [disabled]="isSubmitting()"
              (click)="onSubmit()"
            >
              {{ isSubmitting() ? '登录中...' : '登录' }}
            </button>
          </div>
        </div>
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
