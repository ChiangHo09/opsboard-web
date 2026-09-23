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
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ClrTextareaModule } from '@clr/angular/forms/textarea';
import { ClrFormsModule } from '@clr/angular/forms';
import { SysCodeApiService, SysCodeRow } from '../sys-code-api.service';
import { NotificationService } from '../../../core/notify/notification.service';
import { UnsavedChangesModalComponent } from '../../../shared/components/unsaved-changes-modal.component';
import { DETAIL_FORM_STYLES } from '../../../shared/styles/detail-form-styles';

import { AuthService } from '../../../core/auth/auth.service';
import { PERMISSIONS } from '../../../core/auth/permissions';

@Component({
  selector: 'app-sys-code-detail-content',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrSelectModule, ClrTextareaModule, ClrFormsModule, UnsavedChangesModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    DETAIL_FORM_STYLES,
    `
      .type-suggestions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.5rem; }
    `
  ],
  template: `
    <form clrForm clrLayout="vertical" class="detail-content" (ngSubmit)="$event.preventDefault()">
      <div class="form-grid">
        <div class="full-width">
          <clr-input-container>
            <label>代码类别 <span class="required">*</span></label>
            <input clrInput [(ngModel)]="formData.codeType" [disabled]="!isEditing()" (ngModelChange)="onCodeTypeChange()" placeholder="输入或选择类别" />
          </clr-input-container>
          @if (distinctTypes().length > 0) {
            <div class="type-suggestions">
              @for (t of filteredTypes(); track t) {
                <button type="button" class="btn btn-sm btn-link" [disabled]="!isEditing()" (click)="selectType(t)">{{ t }}</button>
              }
            </div>
          }
        </div>

        <div>
          <clr-input-container>
            <label>模块类别名称</label>
            <input clrInput [(ngModel)]="formData.codeTypeName" [disabled]="!isEditing()" />
          </clr-input-container>
        </div>

        <div>
          <clr-input-container>
            <label>显示标签 <span class="required">*</span></label>
            <input clrInput [(ngModel)]="formData.codeLabel" [disabled]="!isEditing()" required />
          </clr-input-container>
        </div>

        <div>
          <clr-input-container>
            <label>存储键值 <span class="required">*</span></label>
            <input clrInput [(ngModel)]="formData.codeValue" [disabled]="!isEditing()" required />
          </clr-input-container>
        </div>

        <div>
          <clr-input-container>
            <label>层级排序</label>
            <input clrInput type="number" [(ngModel)]="formData.sort" [disabled]="!isEditing()" />
          </clr-input-container>
        </div>

        <div>
          <clr-select-container>
            <label>状态</label>
            <select clrSelect [(ngModel)]="formData.status" [disabled]="!isEditing()">
              <option [ngValue]="'1'">启用</option>
              <option [ngValue]="'0'">停用</option>
            </select>
          </clr-select-container>
        </div>

        <div class="full-width">
          <clr-textarea-container>
            <label>备注说明</label>
            <textarea clrTextarea [(ngModel)]="formData.remark" [disabled]="!isEditing()"></textarea>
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

  readonly formData = {
    codeType: '',
    codeTypeName: '',
    codeLabel: '',
    codeValue: '',
    sort: 0,
    status: '1',
    remark: '',
    version: undefined as number | undefined,
  };

  private originalData = { ...this.formData };

  readonly filteredTypes = computed(() => {
    const typed = this.formData.codeType.toLowerCase();
    if (!typed) return this.distinctTypes();
    return this.distinctTypes().filter((t) => t.toLowerCase().includes(typed));
  });

  readonly savedItem = signal<SysCodeRow | null>(null);
  readonly source = computed(() => this.savedItem() ?? this.item());
  readonly isNew = computed(() => !this.source());
  readonly canEdit = computed(() => this.isNew() || this.auth.hasPermission(PERMISSIONS.SETTINGS_SYSCODE));

  private loaded = false;

  constructor() {
    effect(() => {
      const row = this.source();
      if (row && !this.loaded) {
        this.loaded = true;
        this.initFormData(row);
        this.isEditing.set(false);
      } else if (!row && !this.loaded) {
        // 新建模式：空表单直接进入编辑态
        this.loaded = true;
        this.isEditing.set(true);
      }
    });

    this.loadDistinctTypes();
  }

  private initFormData(row: SysCodeRow) {
    this.formData.codeType = row.codeType;
    this.formData.codeTypeName = row.codeTypeName;
    this.formData.codeLabel = row.codeLabel;
    this.formData.codeValue = row.codeValue;
    this.formData.sort = row.sort;
    this.formData.status = row.status;
    this.formData.remark = row.remark;
    this.formData.version = row.version;
    this.originalData = { ...this.formData };
  }

  private loadDistinctTypes(): void {
    this.sysCodeApi.getDistinctTypes().then((types) => {
      this.distinctTypes.set(types);
    }).catch(() => {});
  }

  onCodeTypeChange(): void {
    const codeType = this.formData.codeType;
    if (!codeType || !this.isEditing()) return;
    this.sysCodeApi.getMaxSort(codeType).then((maxSort) => {
      this.formData.sort = maxSort + 1;
    }).catch(() => {});
  }

  selectType(type: string): void {
    this.formData.codeType = type;
    this.onCodeTypeChange();
  }

  onEdit(): void {
    if (this.canEdit()) this.isEditing.set(true);
  }

  private hasChanges(): boolean {
    return this.formData.codeType !== this.originalData.codeType ||
      this.formData.codeTypeName !== this.originalData.codeTypeName ||
      this.formData.codeLabel !== this.originalData.codeLabel ||
      this.formData.codeValue !== this.originalData.codeValue ||
      this.formData.sort !== this.originalData.sort ||
      this.formData.status !== this.originalData.status ||
      this.formData.remark !== this.originalData.remark;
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
      this.initFormData(row);
      this.isEditing.set(false);
    } else {
      this.closed.emit();
    }
  }

  onSave(): void {
    if (!this.formData.codeType || !this.formData.codeLabel || !this.formData.codeValue) {
      this.notification.warning('请填写完整：代码类别、显示标签、存储键值');
      return;
    }

    const row = this.source();
    const payload = { ...this.formData };
    this.isSaving.set(true);

    const req = row?.id
      ? this.sysCodeApi.update(row.id, payload)
      : this.sysCodeApi.create(payload);

    req
      .then((result) => {
        this.notification.success(row?.id ? '更新成功' : '创建成功');
        if (this.isNew() && result) {
          this.savedItem.set(result as SysCodeRow);
        } else if (row) {
          this.savedItem.set({
            ...row,
            ...this.formData,
          });
        }
        this.originalData = { ...this.formData };
        this.isEditing.set(false);
        this.saved.emit();
      })
      .catch(() => {
        this.notification.error('保存失败，请重试');
      })
      .finally(() => this.isSaving.set(false));
  }
}
