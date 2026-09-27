import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { ClrButtonModule, ClrIcon } from '@clr/angular';
import { ClrModalModule } from '@clr/angular/modal';
import { ENVIRONMENT } from '../../../../environments/environment';
import { AuthService } from '../../../core/auth/auth.service';
import { NotificationService } from '../../../core/notify/notification.service';
import { ErrorFallbackComponent } from '../../../shared/components/error-fallback.component';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { SecurityApiService } from '../security-api.service';

interface RotateResult {
  total: number;
  migrated: number;
  alreadyCurrent: number;
  failed: number;
  message: string;
}

interface ErrorOption {
  title: string;
  description: string;
  action: () => void;
  btnClass: string;
}

@Component({
  selector: 'app-developer-options-tab',
  standalone: true,
  imports: [ClrIcon, ClrButtonModule, ClrModalModule, ErrorFallbackComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'app-tab-content-wrapper' },
  template: `
    @if (moduleError()) {
      <app-error-fallback variant="local" [hasRetry]="true" (retry)="moduleError.set(false)" />
    } @else {
    <div class="dev-options-tab">
      <div class="alert alert-warning" role="alert">
        <cds-icon shape="warning" size="16"></cds-icon>
        <span>警告：以下操作将故意触发错误、跳转或锁定会话，仅用于测试系统的健壮性和错误处理机制。</span>
      </div>

      <section class="card">
        <h3 class="card-title">
          <cds-icon shape="error-standard" size="18"></cds-icon>
          异常与边界测试
        </h3>
        <div class="error-grid">
          @for (opt of errorOptions; track opt.title) {
            <div class="error-item">
              <div class="error-item-title">{{ opt.title }}</div>
              <p class="error-item-desc">{{ opt.description }}</p>
              <button type="button" class="btn btn-sm" [class]="opt.btnClass" (click)="opt.action()">立即触发</button>
            </div>
          }
        </div>
      </section>

      <section class="card">
        <h3 class="card-title">
          <cds-icon shape="bell" size="18"></cds-icon>
          通知与彩蛋测试
        </h3>
        <div class="button-row">
          <button type="button" class="btn btn-success-outline btn-sm" (click)="testNotify('success')">成功通知</button>
          <button type="button" class="btn btn-outline btn-sm" (click)="testNotify('info')">信息通知</button>
          <button type="button" class="btn btn-warning-outline btn-sm" (click)="testNotify('warning')">警告通知</button>
          <button type="button" class="btn btn-danger-outline btn-sm" (click)="testNotify('error')">错误通知</button>
          <button type="button" class="btn btn-danger btn-sm" (click)="showEgg.set(true)">疯狂星期四彩蛋</button>
        </div>
      </section>

      <section class="card">
        <h3 class="card-title">
          <cds-icon shape="shield" size="18"></cds-icon>
          安全工具
        </h3>
        <p class="section-desc">密钥轮转：将历史工单数据迁移到当前加密密钥。执行前请确认已备份。</p>
        <button
          type="button"
          class="btn btn-danger btn-sm"
          [disabled]="rotating()"
          (click)="showRotateConfirm.set(true)"
        >
          {{ rotating() ? '执行中...' : '执行密钥轮转' }}
        </button>
      </section>

      <section class="card">
        <h3 class="card-title">
          <cds-icon shape="computer" size="18"></cds-icon>
          环境与构建信息
        </h3>
        <div class="info-grid">
          <div class="info-item">
            <span class="info-label">API 地址</span>
            <span class="info-value">{{ apiUrl }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">生产模式</span>
            <span class="info-value">{{ environment.production ? '是' : '否' }}</span>
          </div>
          <div class="info-item">
            <span class="info-label">客户端时间</span>
            <span class="info-value">{{ clientTime() }}</span>
          </div>
        </div>
      </section>
    </div>

    @if (showRotateConfirm()) {
      <clr-modal [clrModalOpen]="showRotateConfirm()" [clrModalClosable]="false" (clrModalOpenChange)="showRotateConfirm.set($event)">
        <h3 class="modal-title">确认执行密钥轮转</h3>
        <div class="modal-body">密钥轮转会遍历全部历史工单并使用当前密钥重新加密，数据量大时耗时较长。确定继续吗？</div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" (click)="showRotateConfirm.set(false)">取消</button>
          <button type="button" class="btn btn-primary" (click)="executeRotate()">执行轮转</button>
        </div>
      </clr-modal>
    }

    @if (rotateResult(); as result) {
      <clr-modal [clrModalOpen]="true" [clrModalClosable]="true" (clrModalOpenChange)="rotateResult.set(null)">
        <h3 class="modal-title">{{ result.failed > 0 ? '轮转部分完成' : '密钥轮转成功' }}</h3>
        <div class="modal-body">
          <div class="result-box">
            <div class="result-row">总计：{{ result.total }} 条</div>
            <div class="result-row">已迁移：{{ result.migrated }} 条</div>
            <div class="result-row">已是当前密钥：{{ result.alreadyCurrent }} 条</div>
            <div class="result-row">失败：{{ result.failed }} 条</div>
            @if (result.message) {
              <div class="result-row result-message">{{ result.message }}</div>
            }
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" (click)="rotateResult.set(null)">我知道了</button>
        </div>
      </clr-modal>
    }

    @if (showEgg()) {
      <div class="egg-overlay" (click)="showEgg.set(false)" role="button" tabindex="0" (keydown.enter)="showEgg.set(false)">
        <div class="egg-content">
          <cds-icon shape="heart" size="64"></cds-icon>
          <p class="egg-text">疯狂星期四，V 我 50</p>
          <p class="egg-hint">点击任意处关闭</p>
        </div>
      </div>
    }
    }
  `,
  styles: [
    `
      .dev-options-tab {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-5, 1.25rem);
        max-width: 860px;
      }
      .alert {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        padding: var(--app-spacing-3, 0.75rem) var(--app-spacing-4, 1rem);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        font-size: var(--app-p3-font-size, 0.65rem);
      }
      .alert-warning {
        background: var(--cds-alias-status-warning-tint, #fef2e0);
        color: var(--cds-alias-status-warning-shade, #8a5300);
        border: 1px solid var(--cds-alias-status-warning, #ff9800);
      }
      .card {
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        padding: var(--app-spacing-5, 1.25rem);
        background: var(--cds-global-color-gray-0, #ffffff);
      }
      .card-title {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-2, 0.5rem);
        margin: 0 0 var(--app-spacing-4, 1rem);
        font-size: var(--app-h5-font-size, 1rem);
      }
      .section-desc {
        margin: 0 0 var(--app-spacing-3, 0.75rem);
        font-size: var(--app-p4-font-size, 0.55rem);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .error-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: var(--app-spacing-4, 1rem);
      }
      .error-item {
        border: 1px solid var(--cds-global-color-gray-200, #e0e0e0);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        padding: var(--app-spacing-4, 1rem);
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .error-item-title {
        font-weight: var(--cds-alias-typography-font-weight-semibold);
        font-size: var(--app-p2-font-size, 0.6rem);
      }
      .error-item-desc {
        margin: 0;
        font-size: var(--app-p4-font-size, 0.55rem);
        color: var(--cds-global-color-gray-600, #565656);
        flex: 1;
      }
      .button-row {
        display: flex;
        flex-wrap: wrap;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .result-box {
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: var(--clr-basemap-border-radius, 0.25rem);
        padding: var(--app-spacing-4, 1rem);
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-1, 0.25rem);
      }
      .result-row {
        font-size: var(--app-p4-font-size, 0.55rem);
      }
      .result-message {
        color: var(--cds-global-color-gray-600, #565656);
      }
      .info-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: var(--app-spacing-4, 1rem);
      }
      .info-item {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-1, 0.25rem);
      }
      .info-label {
        font-size: var(--app-p4-font-size, 0.6rem);
        font-weight: var(--cds-alias-typography-font-weight-semibold);
        color: var(--cds-global-color-gray-600, #565656);
        text-transform: uppercase;
      }
      .info-value {
        font-size: var(--app-p3-font-size, 0.8rem);
        font-family: var(--app-font-mono);
      }
      .egg-overlay {
        position: fixed;
        inset: 0;
        z-index: 9999;
        background: rgba(0, 0, 0, 0.75);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
      }
      .egg-content {
        text-align: center;
        color: #fff;
      }
      .egg-content cds-icon {
        color: var(--cds-alias-status-danger, #c92100);
      }
      .egg-text {
        font-size: 1.5rem;
        font-weight: 700;
        margin: var(--app-spacing-4, 1rem) 0 var(--app-spacing-2, 0.5rem);
      }
      .egg-hint {
        font-size: var(--app-p4-font-size, 0.55rem);
        color: rgba(255, 255, 255, 0.7);
      }
    `,
  ],
})
export class DeveloperOptionsTabComponent {
  private readonly notification = inject(NotificationService);
  private readonly securityApi = inject(SecurityApiService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly environment = inject(ENVIRONMENT);
  readonly apiUrl = this.environment.apiUrl;

  readonly showRotateConfirm = signal(false);
  readonly rotating = signal(false);
  readonly rotateResult = signal<RotateResult | null>(null);
  readonly showEgg = signal(false);
  readonly moduleError = signal(false);
  readonly clientTime = signal(new Date().toLocaleString('zh-CN'));

  readonly errorOptions: ErrorOption[] = [
    {
      title: '渲染错误 (Render Error)',
      description: '在组件渲染过程中抛出错误，验证全局错误处理器兜底。',
      action: () => this.triggerRenderError(),
      btnClass: 'btn-danger',
    },
    {
      title: '模块错误 (Module Error)',
      description: '在组件渲染过程中抛出错误，触发局部的错误边界。',
      action: () => this.triggerModuleError(),
      btnClass: 'btn-danger',
    },
    {
      title: '事件错误 (Event Error)',
      description: '在按钮点击事件中直接抛出错误。仅控制台可见，UI 不会变化。',
      action: () => this.triggerEventError(),
      btnClass: 'btn-outline',
    },
    {
      title: '异步错误 (Async Error)',
      description: '在 Promise 异步操作中抛出错误，验证异步错误捕获。',
      action: () => this.triggerAsyncError(),
      btnClass: 'btn-outline',
    },
    {
      title: '404 页面',
      description: '跳转到一个不存在的路径，测试 Not Found 页面。',
      action: () => void this.router.navigate(['/app/this-page-does-not-exist']),
      btnClass: 'btn-outline',
    },
    {
      title: '触发会话超时 (Session Timeout)',
      description: '调用系统内置的超时逻辑，触发安全锁定界面。',
      action: () => this.auth.triggerSessionTimeout(),
      btnClass: 'btn-danger',
    },
  ];

  constructor() {
    const timer = setInterval(() => this.clientTime.set(new Date().toLocaleString('zh-CN')), 1000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  triggerRenderError(): void {
    throw new Error('这是一个测试用的渲染错误！');
  }

  triggerModuleError(): void {
    this.moduleError.set(true);
  }

  triggerEventError(): void {
    throw new Error('这是一个测试用的事件处理错误！');
  }

  triggerAsyncError(): void {
    void new Promise((_, reject) => setTimeout(() => reject(new Error('这是一个测试用的异步错误！')), 500))
      .catch((err: unknown) => {
        this.notification.error(err instanceof Error ? err.message : '异步错误');
      });
  }

  testNotify(severity: 'success' | 'info' | 'warning' | 'error'): void {
    const labels: Record<string, string> = {
      success: '成功',
      info: '信息',
      warning: '警告',
      error: '错误',
    };
    this.notification.notify(`这是一条测试${labels[severity]}通知`, severity);
  }

  executeRotate(): void {
    this.showRotateConfirm.set(false);
    this.rotating.set(true);

    this.securityApi
      .rotateKeys()
      .then((result) => {
        this.rotateResult.set(result);
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification, '密钥轮转执行失败');
      })
      .finally(() => this.rotating.set(false));
  }
}
