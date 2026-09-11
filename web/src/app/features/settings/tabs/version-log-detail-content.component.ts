import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { RichTextEditorComponent } from '../../../shared/components/rich-text-editor.component';
import { NotificationService } from '../../../core/notify/notification.service';
import { handleAsyncError } from '../../../shared/utils/error-handler';
import { VersionLogApiService, VersionLogRow } from '../version-log-api.service';

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '').trim();
}

function today(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

@Component({
  selector: 'app-version-log-detail-content',
  standalone: true,
  imports: [FormsModule, ClrInputModule, RichTextEditorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="detail-content">
      <div class="field-grid">
        <clr-input-container>
          <label>版本号</label>
          <input
            clrInput
            name="version"
            [(ngModel)]="formVersion"
            placeholder="如 Build 1.0.0"
          />
          @if (formVersion().trim() === '') {
            <clr-control-error>请输入版本号</clr-control-error>
          }
        </clr-input-container>
        <clr-input-container>
          <label>构建日期</label>
          <input clrInput type="date" name="buildDate" [(ngModel)]="formBuildDate" />
          @if (formBuildDate() === '') {
            <clr-control-error>请选择构建日期</clr-control-error>
          }
        </clr-input-container>
      </div>

      <div class="editor-field">
        <label class="editor-label">变更内容</label>
        <app-rich-text-editor
          [content]="formLogContent()"
          (contentChange)="onLogContentChange($event)"
        />
        @if (logContentEmpty()) {
          <span class="error-text">请输入变更内容</span>
        }
      </div>

      <div class="action-row">
        <button type="button" class="btn btn-outline" (click)="cancel()">取消</button>
        <button
          type="button"
          class="btn btn-primary"
          [disabled]="saving()"
          (click)="save()"
        >
          {{ item()?.id ? '更新' : '创建' }}
        </button>
      </div>
    </div>
  `,
  styles: [
    `
      .detail-content {
        display: flex;
        flex-direction: column;
        gap: 1rem;
      }
      .field-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 0 1rem;
      }
      .editor-field {
        display: flex;
        flex-direction: column;
        gap: 0.375rem;
      }
      .editor-label {
        font-size: 0.75rem;
        font-weight: 600;
        color: var(--cds-global-color-gray-600, #565656);
      }
      .error-text {
        font-size: 0.75rem;
        color: var(--cds-alias-status-danger-shade, #c21d00);
      }
      .action-row {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
        padding-top: 0.5rem;
      }
    `,
  ],
})
export class VersionLogDetailContentComponent {
  readonly item = input.required<VersionLogRow | null>();

  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly api = inject(VersionLogApiService);
  private readonly notification = inject(NotificationService);

  readonly saving = signal(false);

  readonly formVersion = signal('Build ');
  readonly formBuildDate = signal(today());
  readonly formLogContent = signal('');

  readonly logContentEmpty = computed(() => stripHtml(this.formLogContent()) === '');

  private initialized = false;

  constructor() {
    // 首次渲染时（setInput 已完成）用 item 初始化表单
    effect(() => {
      const row = this.item();
      if (this.initialized || !row) return;
      this.initialized = true;
      this.formVersion.set(row.version || 'Build ');
      this.formBuildDate.set(row.buildDate?.slice(0, 10) || today());
      this.formLogContent.set(row.logContent || '');
    });
  }

  onLogContentChange(value: string): void {
    this.formLogContent.set(value);
  }

  save(): void {
    const version = this.formVersion().trim();
    const buildDate = this.formBuildDate();
    if (!version || !buildDate || this.logContentEmpty()) {
      this.notification.warning('请填写完整：版本号、构建日期、变更内容');
      return;
    }

    const row = this.item();
    const payload = { version, buildDate, logContent: this.formLogContent() };
    const req = row?.id ? this.api.update(row.id, payload) : this.api.create(payload);

    this.saving.set(true);
    req
      .then(() => {
        this.notification.success(row?.id ? '更新成功' : '创建成功');
        this.saved.emit();
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
      })
      .finally(() => this.saving.set(false));
  }

  cancel(): void {
    this.closed.emit();
  }
}
