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

import { DetailHeaderComponent } from '../../../shared/components/detail-header.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog.component';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-version-log-detail-content',
  standalone: true,
  imports: [FormsModule, ClrInputModule, RichTextEditorComponent, DetailHeaderComponent, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="detail-content">
      @if (isEditing()) {
        <app-detail-header
          [title]="headerTitle()"
          [isSaving]="saving()"
          (closeClick)="onCancel()"
          (saveClick)="save()"
        ></app-detail-header>
      } @else {
        <app-detail-header
          [title]="headerTitle()"
          [readOnly]="headerReadOnly()"
          (closeClick)="onCancel()"
          (editClick)="onEdit()"
        ></app-detail-header>
      }

      @if (!isEditing()) {
        <div class="field-grid">
          <div class="field-readonly"><span class="field-label">版本号</span><span class="field-value">{{ formVersion() || '-' }}</span></div>
          <div class="field-readonly"><span class="field-label">构建日期</span><span class="field-value">{{ formBuildDate() || '-' }}</span></div>
          <div class="field-readonly full-width">
            <span class="field-label">变更内容</span>
            <div class="field-value rich-text-content" [innerHTML]="formLogContent() || '-'"></div>
          </div>
        </div>
      } @else {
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
          <button type="button" class="btn btn-outline" (click)="onCancel()">取消</button>
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="saving()"
            (click)="save()"
          >
            {{ item()?.id ? '更新' : '创建' }}
          </button>
        </div>
      }
    </div>

    @if (showUnsavedConfirm()) {
      <app-confirm-dialog
        [open]="true"
        [title]="'未保存的更改'"
        [content]="'当前有未保存的更改，确定要放弃吗？'"
        [severity]="'warning'"
        [confirmText]="'放弃'"
        [cancelText]="'继续编辑'"
        (confirmed)="confirmDiscard()"
        (cancelled)="showUnsavedConfirm.set(false)"
      ></app-confirm-dialog>
    }
  `,
  styles: [
    `
      .detail-content {
        display: flex;
        flex-direction: column;
        gap: 1rem;
        padding: 1rem;
      }
      .field-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.75rem;
      }
      .full-width {
        grid-column: 1 / -1;
      }
      .field-readonly {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        padding: 0.5rem 0;
      }
      .field-label {
        font-size: var(--app-p2-font-size);
        font-weight: var(--cds-alias-typography-font-weight-semibold);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .field-value {
        font-size: var(--app-p0-font-size);
        white-space: pre-wrap;
      }
      .rich-text-content {
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: 4px;
        padding: 0.5rem;
        background: var(--cds-global-color-gray-50, #f9f9f9);
      }
      .editor-field {
        display: flex;
        flex-direction: column;
        gap: 0.375rem;
      }
      .editor-label {
        font-size: var(--app-p2-font-size);
        font-weight: 600;
        color: var(--cds-global-color-gray-600, #565656);
      }
      .error-text {
        font-size: var(--app-p2-font-size);
        color: var(--cds-alias-status-danger-shade, #c21d00);
      }
      .action-row {
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
        padding-top: 1rem;
        border-top: 1px solid var(--cds-global-color-gray-200, #cccccc);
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
  private readonly auth = inject(AuthService);

  readonly saving = signal(false);
  readonly showUnsavedConfirm = signal(false);

  readonly formVersion = signal('Build ');
  readonly formBuildDate = signal(today());
  readonly formLogContent = signal('');

  readonly isEditing = signal(true);
  readonly isNew = computed(() => !this.item());
  readonly canEdit = computed(() => this.isNew() || this.auth.hasPermission('settings:update'));
  readonly headerTitle = computed(() => this.isNew() ? '新建版本日志' : (this.isEditing() ? '编辑版本日志' : '版本日志详情'));
  readonly headerReadOnly = computed(() => !this.isEditing() || !this.canEdit());

  private readonly original = signal<Record<string, string>>({});

  readonly logContentEmpty = computed(() => stripHtml(this.formLogContent()) === '');

  private hasChanges = computed(() => {
    const o = this.original();
    return this.formVersion() !== (o['version'] ?? 'Build ') ||
           this.formBuildDate() !== (o['buildDate'] ?? today()) ||
           this.formLogContent() !== (o['logContent'] ?? '');
  });

  private initialized = false;

  constructor() {
    effect(() => {
      const row = this.item();
      if (row && !this.initialized) {
        this.initialized = true;
        this.formVersion.set(row.version || 'Build ');
        this.formBuildDate.set(row.buildDate?.slice(0, 10) || today());
        this.formLogContent.set(row.logContent || '');
        this.original.set({ version: this.formVersion(), buildDate: this.formBuildDate(), logContent: this.formLogContent() });
        this.isEditing.set(false);
      } else if (!row && !this.initialized) {
        this.initialized = true;
        this.isEditing.set(true);
        this.original.set({});
      }
    });
  }

  onLogContentChange(value: string): void {
    this.formLogContent.set(value);
  }

  onEdit(): void {
    if (this.canEdit()) this.isEditing.set(true);
  }

  onCancel(): void {
    if (!this.isEditing()) {
      this.closed.emit();
    } else if (this.hasChanges()) {
      this.showUnsavedConfirm.set(true);
    } else if (this.isNew()) {
      this.closed.emit();
    } else {
      this.isEditing.set(false);
    }
  }

  confirmDiscard(): void {
    this.showUnsavedConfirm.set(false);
    const row = this.item();
    if (row) {
      this.formVersion.set(row.version || 'Build ');
      this.formBuildDate.set(row.buildDate?.slice(0, 10) || today());
      this.formLogContent.set(row.logContent || '');
      this.isEditing.set(false);
    } else {
      this.closed.emit();
    }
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
}
