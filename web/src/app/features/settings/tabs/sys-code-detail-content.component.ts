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
import { ClrFormsModule } from '@clr/angular/forms';
import { ClrTextareaModule } from '@clr/angular/forms/textarea';
import { CustomSelectComponent } from '../../../shared/components/custom-select.component';
import { DetailInputComponent } from '../../../shared/components/detail-input.component';
import { SysCodeApiService, SysCodeRow } from '../sys-code-api.service';
import { NotificationService } from '../../../core/notify/notification.service';
import { UnsavedChangesModalComponent } from '../../../shared/components/unsaved-changes-modal.component';
import { DETAIL_FORM_STYLES } from '../../../shared/styles/detail-form-styles';

import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';

interface SysCodeFormSnapshot {
  codeType: string;
  codeTypeName: string;
  codeLabel: string;
  codeValue: string;
  sort: number;
  status: string;
  remark: string;
}

@Component({
  selector: 'app-sys-code-detail-content',
  standalone: true,
  imports: [ClrFormsModule, ClrTextareaModule, CustomSelectComponent, DetailInputComponent, UnsavedChangesModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    DETAIL_FORM_STYLES,
    `
      .type-suggestions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.5rem; }
      .form-grid {
        grid-template-rows: auto auto auto minmax(0, 1fr);
        flex: 1;
        min-height: 0;
      }
      .remark-row {
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      ::ng-deep .remark-row clr-textarea-container {
        flex: 1;
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      ::ng-deep .remark-row .clr-control-container {
        flex: 1;
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      ::ng-deep .remark-row .clr-textarea-wrapper {
        flex: 1;
        display: flex;
        min-height: 0;
      }
      ::ng-deep .remark-row textarea {
        flex: 1;
        width: 100%;
        min-height: 6rem;
        resize: none;
      }
    `
  ],
  template: `
    <form clrForm clrLayout="vertical" class="detail-content" (ngSubmit)="$event.preventDefault()">
      <div class="form-grid">
        <div class="full-width">
          <app-detail-input
            label="代码类别"
            [required]="true"
            placeholder="输入或选择类别"
            [isEditing]="isEditing()"
            [value]="codeType()"
            (valueChange)="onCodeTypeInput($event)"
          />
          @if (distinctTypes().length > 0) {
            <div class="type-suggestions">
              @for (t of filteredTypes(); track t) {
                <button type="button" class="btn btn-sm btn-link" [disabled]="!isEditing()" (click)="selectType(t)">{{ t }}</button>
              }
            </div>
          }
        </div>

        <app-detail-input
          label="模块类别名称"
          [isEditing]="isEditing()"
          [value]="codeTypeName()"
          (valueChange)="codeTypeName.set($event)"
        />

        <app-detail-input
          label="显示标签"
          [required]="true"
          [isEditing]="isEditing()"
          [value]="codeLabel()"
          (valueChange)="codeLabel.set($event)"
        />

        <div class="three-col-row">
          <app-detail-input
            label="存储键值"
            [required]="true"
            [isEditing]="isEditing()"
            [value]="codeValue()"
            (valueChange)="codeValue.set($event)"
          />

          <app-detail-input
            label="层级排序"
            type="number"
            [isEditing]="isEditing()"
            [value]="sort()"
            (valueChange)="onSortInput($event)"
          />

          <div class="clr-form-control custom-field">
            <label class="clr-control-label">状态</label>
            <div class="clr-control-container">
              <app-custom-select
                [options]="statusOptions"
                valueKey="value"
                labelKey="label"
                [value]="status()"
                (valueChange)="status.set($event)"
                [disabled]="!isEditing()"
                placeholder="请选择状态"
              ></app-custom-select>
            </div>
          </div>
        </div>

        <div class="full-width remark-row">
          <clr-textarea-container>
            <label>备注说明</label>
            <textarea clrTextarea [value]="remark()" [disabled]="!isEditing()" (input)="onRemarkInput($event)"></textarea>
          </clr-textarea-container>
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
  `
})
export class SysCodeDetailContentComponent {
  readonly item = input.required<SysCodeRow | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly sysCodeApi = inject(SysCodeApiService);
  private readonly notification = inject(NotificationService);
  private readonly auth = inject(AuthService);

  readonly isSaving = signal(false);
  readonly isEditing = signal(true);
  readonly distinctTypes = signal<string[]>([]);
  readonly showUnsavedConfirm = signal(false);
  private readonly pendingClose = signal(false);

  readonly codeType = signal('');
  readonly codeTypeName = signal('');
  readonly codeLabel = signal('');
  readonly codeValue = signal('');
  readonly sort = signal(0);
  readonly status = signal('1');
  readonly remark = signal('');
  readonly version = signal<number | undefined>(undefined);

  readonly statusOptions = [
    { value: '1', label: '启用' },
    { value: '0', label: '停用' },
  ];

  private readonly original = signal<SysCodeFormSnapshot | null>(null);

  readonly filteredTypes = computed(() => {
    const typed = this.codeType().toLowerCase();
    if (!typed) return this.distinctTypes();
    return this.distinctTypes().filter((t) => t.toLowerCase().includes(typed));
  });

  readonly savedItem = signal<SysCodeRow | null>(null);
  readonly source = computed(() => this.savedItem() ?? this.item());
  readonly isNew = computed(() => !this.source());
  readonly canEdit = computed(() => this.isNew() || this.auth.hasPermission(PERMISSIONS.SETTINGS_SYSCODE));

  private readonly hasChanges = computed(() => {
    const orig = this.original();
    return (
      this.codeType() !== (orig?.codeType ?? '') ||
      this.codeTypeName() !== (orig?.codeTypeName ?? '') ||
      this.codeLabel() !== (orig?.codeLabel ?? '') ||
      this.codeValue() !== (orig?.codeValue ?? '') ||
      this.sort() !== (orig?.sort ?? 0) ||
      this.status() !== (orig?.status ?? '1') ||
      this.remark() !== (orig?.remark ?? '')
    );
  });

  constructor() {
    effect(() => {
      this.syncFrom(this.source());
    });

    this.loadDistinctTypes();
  }

  private syncFrom(row: SysCodeRow | null): void {
    this.isEditing.set(!row);
    this.codeType.set(row?.codeType ?? '');
    this.codeTypeName.set(row?.codeTypeName ?? '');
    this.codeLabel.set(row?.codeLabel ?? '');
    this.codeValue.set(row?.codeValue ?? '');
    this.sort.set(row?.sort ?? 0);
    this.status.set(row?.status ?? '1');
    this.remark.set(row?.remark ?? '');
    this.version.set(row?.version);
    this.original.set(
      row
        ? {
            codeType: row.codeType,
            codeTypeName: row.codeTypeName,
            codeLabel: row.codeLabel,
            codeValue: row.codeValue,
            sort: row.sort,
            status: row.status,
            remark: row.remark,
          }
        : null
    );
  }

  private loadDistinctTypes(): void {
    this.sysCodeApi.getDistinctTypes().then((types) => {
      this.distinctTypes.set(types);
    }).catch(() => {});
  }

  onCodeTypeInput(value: string): void {
    this.codeType.set(value);
    this.onCodeTypeChange();
  }

  onCodeTypeChange(): void {
    const codeType = this.codeType();
    if (!codeType || !this.isEditing()) return;
    this.sysCodeApi.getMaxSort(codeType).then((maxSort) => {
      this.sort.set(maxSort + 1);
    }).catch(() => {});
  }

  selectType(type: string): void {
    this.codeType.set(type);
    this.onCodeTypeChange();
  }

  onSortInput(value: string): void {
    this.sort.set(Number(value) || 0);
  }

  onRemarkInput(event: Event): void {
    this.remark.set((event.target as HTMLTextAreaElement).value);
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
      this.syncFrom(row);
    } else {
      this.closed.emit();
    }
  }

  onSave(): void {
    if (!this.codeType() || !this.codeLabel() || !this.codeValue()) {
      this.notification.warning('请填写完整：代码类别、显示标签、存储键值');
      return;
    }

    const row = this.source();
    const payload: Partial<SysCodeRow> = {
      codeType: this.codeType(),
      codeTypeName: this.codeTypeName(),
      codeLabel: this.codeLabel(),
      codeValue: this.codeValue(),
      sort: this.sort(),
      status: this.status(),
      remark: this.remark(),
      version: this.version(),
    };
    this.isSaving.set(true);

    const req = row?.id
      ? this.sysCodeApi.update(row.id, payload)
      : this.sysCodeApi.create(payload);

    req
      .then((result: SysCodeRow) => {
        this.notification.success(row?.id ? '更新成功' : '创建成功');
        const version = result?.version ?? this.version();
        const savedRow: SysCodeRow = {
          id: row?.id ? row.id : result?.id ?? 0,
          codeType: this.codeType(),
          codeTypeName: this.codeTypeName(),
          codeLabel: this.codeLabel(),
          codeValue: this.codeValue(),
          sort: this.sort(),
          cssClass: result?.cssClass || row?.cssClass || '',
          listClass: result?.listClass || row?.listClass || '',
          status: this.status(),
          remark: this.remark(),
          createdAt: result?.createdAt || row?.createdAt || '',
          updatedAt: result?.updatedAt || row?.updatedAt || '',
          version,
        };
        this.savedItem.set(savedRow);
        this.version.set(version);
        this.isEditing.set(false);
        this.saved.emit();
      })
      .catch(() => {
        this.notification.error('保存失败，请重试');
      })
      .finally(() => this.isSaving.set(false));
  }
}
