import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { ClrButtonModule, ClrIcon } from '@clr/angular';
import { ClrModalModule } from '@clr/angular/modal';
import { environment } from '../../../../environments/environment';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { SecurityApiService } from '../security-api.service';

interface RotateResult {
  total: number;
  migrated: number;
  alreadyCurrent: number;
  failed: number;
  message: string;
}

@Component({
  selector: 'app-developer-options-tab',
  standalone: true,
  imports: [ClrIcon, ClrButtonModule, ClrModalModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dev-options-tab">
      <section class="card">
        <h3 class="card-title">
          <cds-icon shape="bell" size="18"></cds-icon>
          通知测试
        </h3>
        <div class="button-row">
          <button type="button" class="btn btn-outline btn-sm" (click)="testNotify('success')">成功通知</button>
          <button type="button" class="btn btn-outline btn-sm" (click)="testNotify('info')">信息通知</button>
          <button type="button" class="btn btn-outline btn-sm" (click)="testNotify('warning')">警告通知</button>
          <button type="button" class="btn btn-outline btn-sm" (click)="testNotify('error')">错误通知</button>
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

        @if (rotateResult(); as result) {
          <div class="result-box">
            <div class="result-row">总计：{{ result.total }} 条</div>
            <div class="result-row">已迁移：{{ result.migrated }} 条</div>
            <div class="result-row">已是当前密钥：{{ result.alreadyCurrent }} 条</div>
            <div class="result-row">失败：{{ result.failed }} 条</div>
            @if (result.message) {
              <div class="result-row result-message">{{ result.message }}</div>
            }
          </div>
        }
      </section>

      <section class="card">
        <h3 class="card-title">
          <cds-icon shape="computer" size="18"></cds-icon>
          环境信息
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
  `,
  styles: [
    `
      .dev-options-tab {
        display: flex;
        flex-direction: column;
        gap: var(--app-spacing-5, 1.25rem);
        max-width: 720px;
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
      .button-row {
        display: flex;
        flex-wrap: wrap;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .result-box {
        margin-top: var(--app-spacing-4, 1rem);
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
    `,
  ],
})
export class DeveloperOptionsTabComponent {
  private readonly notification = inject(NotificationService);
  private readonly securityApi = inject(SecurityApiService);

  readonly environment = environment;
  readonly apiUrl = environment.apiUrl;

  readonly showRotateConfirm = signal(false);
  readonly rotating = signal(false);
  readonly rotateResult = signal<RotateResult | null>(null);
  readonly clientTime = signal(new Date().toLocaleString('zh-CN'));

  constructor() {
    setInterval(() => this.clientTime.set(new Date().toLocaleString('zh-CN')), 1000);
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
        this.notification.success('密钥轮转完成');
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
      })
      .finally(() => this.rotating.set(false));
  }
}
