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
import { ClrFormsModule } from '@clr/angular/forms';
import { SysCodeApiService, SysCodeRow } from '../sys-code-api.service';
import { NotificationService } from '../../../core/notify/notification.service';

@Component({
  selector: 'app-sys-code-detail-content',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrSelectModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .detail-form { display: flex; flex-direction: column; gap: 1rem; padding: 1rem 0; }
      .form-row { display: flex; gap: 1rem; flex-wrap: wrap; }
      .form-row > * { flex: 1; min-width: 200px; }
      .full-row { width: 100%; }
      .readonly-field { padding: 0.5rem 0; font-size: 0.875rem; color: var(--clr-color-neutral-700, #313131); }
      textarea { min-height: 80px; resize: vertical; }
    `
  ],
  template: `
    <div class="detail-form">
      <div class="form-row">
        <div class="full-row">
          <clr-input-container>
            <label>代码类别</label>
            <input clrInput [(ngModel)]="formData.codeType" (ngModelChange)="onCodeTypeChange()" [readonly]="isReadOnly()" placeholder="输入或选择类别" />
          </clr-input-container>
          @if (distinctTypes().length > 0 && !isReadOnly()) {
            <div class="type-suggestions">
              @for (t of filteredTypes(); track t) {
                <button type="button" class="btn btn-sm btn-link" (click)="selectType(t)">{{ t }}</button>
              }
            </div>
          }
        </div>
      </div>
      <div class="form-row">
        <div>
          <clr-input-container>
            <label>模块类别名称</label>
            <input clrInput [(ngModel)]="formData.codeTypeName" [readonly]="isReadOnly()" />
          </clr-input-container>
        </div>
        <div>
          <clr-input-container>
            <label>显示标签 *</label>
            <input clrInput [(ngModel)]="formData.codeLabel" [readonly]="isReadOnly()" required />
          </clr-input-container>
        </div>
      </div>
      <div class="form-row">
        <div>
          <clr-input-container>
            <label>存储键值 *</label>
            <input clrInput [(ngModel)]="formData.codeValue" [readonly]="isReadOnly()" required />
          </clr-input-container>
        </div>
        <div>
          <clr-input-container>
            <label>层级排序</label>
            <input clrInput type="number" [(ngModel)]="formData.sort" [readonly]="isReadOnly()" />
          </clr-input-container>
        </div>
      </div>
      <div class="form-row">
        <div>
          <clr-select-container>
            <label>状态</label>
            <select clrSelect [(ngModel)]="formData.status" [disabled]="isReadOnly()">
              <option [value]="1">启用</option>
              <option [value]="0">停用</option>
            </select>
          </clr-select-container>
        </div>
      </div>
      <div class="form-row">
        <div class="full-row">
          <label class="textarea-label">备注说明</label>
          <textarea class="clr-textarea" [(ngModel)]="formData.remark" [readonly]="isReadOnly()"></textarea>
        </div>
      </div>
    </div>
  `
})
export class SysCodeDetailContentComponent {
  readonly item = input.required<SysCodeRow | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly sysCodeApi = inject(SysCodeApiService);
  private readonly notification = inject(NotificationService);

  readonly isSaving = signal(false);
  readonly isReadOnly = signal(true);
  readonly distinctTypes = signal<string[]>([]);

  readonly formData = {
    codeType: '',
    codeTypeName: '',
    codeLabel: '',
    codeValue: '',
    sort: 0,
    status: 1,
    remark: '',
    version: undefined as number | undefined,
  };

  readonly filteredTypes = computed(() => {
    const typed = this.formData.codeType.toLowerCase();
    if (!typed) return this.distinctTypes();
    return this.distinctTypes().filter((t) => t.toLowerCase().includes(typed));
  });

  private loaded = false;

  constructor() {
    effect(() => {
      const row = this.item();
      if (row && !this.loaded) {
        this.loaded = true;
        this.formData.codeType = row.codeType;
        this.formData.codeTypeName = row.codeTypeName;
        this.formData.codeLabel = row.codeLabel;
        this.formData.codeValue = row.codeValue;
        this.formData.sort = row.sort;
        this.formData.status = row.status;
        this.formData.remark = row.remark;
        this.formData.version = row.version;
      } else if (!row && !this.loaded) {
        // 新建模式：空表单直接进入编辑态
        this.loaded = true;
        this.isReadOnly.set(false);
      }
    });

    this.loadDistinctTypes();
  }

  private loadDistinctTypes(): void {
    this.sysCodeApi.getDistinctTypes().then((types) => {
      this.distinctTypes.set(types);
    }).catch(() => {});
  }

  onCodeTypeChange(): void {
    const codeType = this.formData.codeType;
    if (!codeType || this.isReadOnly()) return;
    this.sysCodeApi.getMaxSort(codeType).then((maxSort) => {
      this.formData.sort = maxSort + 1;
    }).catch(() => {});
  }

  selectType(type: string): void {
    this.formData.codeType = type;
    this.onCodeTypeChange();
  }

  startEdit(): void {
    this.isReadOnly.set(false);
  }

  cancelEdit(): void {
    if (this.item()?.id) {
      // 编辑模式：恢复只读并回填原值
      const row = this.item();
      if (row) {
        this.formData.codeType = row.codeType;
        this.formData.codeTypeName = row.codeTypeName;
        this.formData.codeLabel = row.codeLabel;
        this.formData.codeValue = row.codeValue;
        this.formData.sort = row.sort;
        this.formData.status = row.status;
        this.formData.remark = row.remark;
        this.formData.version = row.version;
      }
      this.isReadOnly.set(true);
    } else {
      // 新建模式：直接关闭面板
      this.closed.emit();
    }
  }

  save(): void {
    if (!this.formData.codeType || !this.formData.codeLabel || !this.formData.codeValue) {
      this.notification.warning('请填写完整：代码类别、显示标签、存储键值');
      return;
    }

    const row = this.item();
    const payload = { ...this.formData };
    this.isSaving.set(true);

    const req = row?.id
      ? this.sysCodeApi.update(row.id, payload)
      : this.sysCodeApi.create(payload);

    req
      .then(() => {
        this.notification.success(row?.id ? '更新成功' : '创建成功');
        this.saved.emit();
      })
      .catch(() => {
        this.notification.error('保存失败，请重试');
      })
      .finally(() => this.isSaving.set(false));
  }
}
