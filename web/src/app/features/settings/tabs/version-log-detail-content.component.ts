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
import { UnsavedChangesModalComponent } from '../../../shared/components/unsaved-changes-modal.component';
import { DETAIL_FORM_STYLES } from '../../../shared/styles/detail-form-styles';

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, '').trim();
}

function today(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}


import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';

@Component({
  selector: 'app-version-log-detail-content',
  standalone: true,
  imports: [FormsModule, ClrInputModule, RichTextEditorComponent, UnsavedChangesModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form clrForm clrLayout="vertical" class="detail-content" (ngSubmit)="$event.preventDefault()">
      <div class="form-grid">
        <clr-input-container>
          <label>版本号</label>
          <input
            clrInput
            name="version"
            [(ngModel)]="formVersion"
            [disabled]="!isEditing()"
            placeholder="如 Build 1.0.0"
          />
        </clr-input-container>
        <clr-input-container>
          <label>构建日期</label>
          <input clrInput type="date" name="buildDate" [(ngModel)]="formBuildDate" [disabled]="!isEditing()" />
        </clr-input-container>

        <div class="clr-form-control custom-field full-width rtf-container">
          <label class="clr-control-label">变更内容</label>
          <div class="clr-control-container">
            <app-rich-text-editor
              [content]="formLogContent()"
              (contentChange)="onLogContentChange($event)"
              [readOnly]="!isEditing()"
              [hideToolbar]="!isEditing()"
              [minHeight]="0"
            ></app-rich-text-editor>
          </div>
        </div>
      </div>
    </form>

    @if (showUnsavedConfirm()) {
      <app-unsaved-changes-modal
        [open]="showUnsavedConfirm()"
        (openChange)="showUnsavedConfirm.set($event)"
        (continueEditing)="showUnsavedConfirm.set(false)"
        (discard)="confirmDiscard()"
      />
    }
  `,
  styles: [
    DETAIL_FORM_STYLES,
    `
      @use 'styles/responsive' as r;

      .rich-text-content {
        border: 1px solid var(--cds-global-color-gray-200, #cccccc);
        border-radius: 4px;
        padding: 0.5rem;
        background: var(--cds-global-color-gray-50, #f9f9f9);
      }
      .form-grid {
        grid-template-rows: auto minmax(0, 1fr);
        flex: 1;
        min-height: 0;
      }
      @include r.form-single-col {
        .form-grid {
          grid-template-rows: auto auto minmax(0, 1fr);
        }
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
  private readonly pendingClose = signal(false);

  readonly formVersion = signal('Build ');
  readonly formBuildDate = signal(today());
  readonly formLogContent = signal('');

  readonly isEditing = signal(true);
  readonly savedItem = signal<VersionLogRow | null>(null);
  readonly source = computed(() => this.savedItem() ?? this.item());
  readonly isNew = computed(() => !this.source());
  readonly canEdit = computed(() => this.isNew() || this.auth.hasPermission(PERMISSIONS.VERSION_LOG_UPDATE));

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
      const row = this.source();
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
    this.pendingClose.set(false);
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

  onCloseRequest(): void {
    if (this.isEditing() && this.hasChanges()) {
      this.pendingClose.set(true);
      this.showUnsavedConfirm.set(true);
      return;
    }
    this.closed.emit();
  }

  confirmDiscard(): void {
    this.showUnsavedConfirm.set(false);
    if (this.pendingClose()) {
      this.pendingClose.set(false);
      this.closed.emit();
      return;
    }
    const row = this.source();
    if (row) {
      this.formVersion.set(row.version || 'Build ');
      this.formBuildDate.set(row.buildDate?.slice(0, 10) || today());
      this.formLogContent.set(row.logContent || '');
      this.isEditing.set(false);
    } else {
      this.closed.emit();
    }
  }

  onSave(): void {
    const version = this.formVersion().trim();
    const buildDate = this.formBuildDate();
    if (!version || !buildDate || this.logContentEmpty()) {
      this.notification.warning('请填写完整：版本号、构建日期、变更内容');
      return;
    }

    const row = this.source();
    const payload = { version, buildDate, logContent: this.formLogContent() };
    const req = row?.id ? this.api.update(row.id, payload) : this.api.create(payload);

    this.saving.set(true);
    req
      .then((result) => {
        this.notification.success(row?.id ? '更新成功' : '创建成功');
        if (this.isNew() && result) {
          this.savedItem.set(result as VersionLogRow);
        } else if (row) {
          this.savedItem.set({
            ...row,
            version: this.formVersion(),
            buildDate: this.formBuildDate(),
            logContent: this.formLogContent(),
          });
        }
        this.original.set({ version: this.formVersion(), buildDate: this.formBuildDate(), logContent: this.formLogContent() });
        this.isEditing.set(false);
        this.saved.emit();
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
      })
      .finally(() => this.saving.set(false));
  }
}
