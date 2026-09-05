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
import { DetailHeaderComponent } from '../../shared/components/detail-header.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { NotificationService } from '../../core/notify/notification.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { ChangelogApiService, ChangelogRow } from './changelog-api.service';

@Component({
  selector: 'app-changelog-detail-content',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrSelectModule, ClrTextareaModule, ClrFormsModule, DetailHeaderComponent, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .detail-content { display: flex; flex-direction: column; gap: 1rem; padding: 1rem; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    @media (max-width: 600px) { .form-grid { grid-template-columns: 1fr; } }
    .full-width { grid-column: 1 / -1; }
    .error-text { color: var(--clr-color-danger-600, #e62700); font-size: 0.75rem; margin-top: 0.25rem; }
    .button-row { display: flex; justify-content: flex-end; gap: 0.5rem; padding-top: 1rem; border-top: 1px solid var(--clr-color-neutral-200, #cccccc); }
  `],
  template: `
    <div class="detail-content">
      <app-detail-header
        [title]="headerTitle()"
        [isSaving]="saving()"
        (closeClick)="onCancel()"
        (saveClick)="onSave()"
      ></app-detail-header>

      <div class="form-grid">
        <clr-input-container>
          <label>客户名称 *</label>
          <input clrInput type="text" [value]="customerName()" (input)="customerName.set(toVal($event))" placeholder="请输入客户名称" />
        </clr-input-container>

        <clr-input-container>
          <label>项目名称 *</label>
          <input clrInput type="text" [value]="projectName()" (input)="projectName.set(toVal($event))" placeholder="请输入项目名称" />
        </clr-input-container>

        <clr-select-container>
          <label>更新类型 *</label>
          <select clrSelect [value]="updateType()" (change)="updateType.set(toSelectVal($event))">
            <option value="">请选择</option>
            <option value="备份">备份</option>
            <option value="巡检">巡检</option>
          </select>
        </clr-select-container>

        <clr-input-container>
          <label>发布时间 *</label>
          <input clrInput type="datetime-local" [value]="updateTime()" (input)="updateTime.set(toVal($event))" />
        </clr-input-container>

        <clr-select-container>
          <label>状态</label>
          <select clrSelect [value]="status()" (change)="status.set(toSelectVal($event))">
            <option value="">请选择</option>
            <option value="完成">完成</option>
            <option value="挂起">挂起</option>
          </select>
        </clr-select-container>

        <clr-textarea-container class="full-width">
          <label>更新内容 *</label>
          <textarea clrTextarea [value]="updateContent()" (input)="updateContent.set(toVal($event))" placeholder="请输入更新内容" rows="4"></textarea>
        </clr-textarea-container>
      </div>

      @if (validationError()) {
        <div class="error-text">{{ validationError() }}</div>
      }

      <div class="button-row">
        <button type="button" class="btn btn-outline" (click)="onCancel()">取消</button>
        <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="onSave()">
          {{ saving() ? '保存中...' : (isNew() ? '创建' : '保存') }}
        </button>
      </div>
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
})
export class ChangelogDetailContentComponent {
  readonly item = input.required<ChangelogRow | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly api = inject(ChangelogApiService);
  private readonly notification = inject(NotificationService);

  readonly saving = signal(false);
  readonly showUnsavedConfirm = signal(false);
  readonly validationError = signal('');
  readonly customerName = signal('');
  readonly customerId = signal('');
  readonly projectName = signal('');
  readonly projectId = signal('');
  readonly updateType = signal('');
  readonly updateTime = signal('');
  readonly status = signal('');
  readonly updateContent = signal('');

  private readonly original = signal<Record<string, string>>({});
  readonly isNew = computed(() => !this.item());
  readonly headerTitle = computed(() => this.isNew() ? '新建更新日志' : '编辑更新日志');

  private hasChanges = computed(() => {
    const o = this.original();
    return this.customerName() !== (o['customerName'] ?? '') ||
      this.projectName() !== (o['projectName'] ?? '') ||
      this.updateType() !== (o['updateType'] ?? '') ||
      this.status() !== (o['status'] ?? '') ||
      this.updateTime() !== (o['updateTime'] ?? '') ||
      this.updateContent() !== (o['updateContent'] ?? '');
  });

  constructor() {
    effect(() => {
      const row = this.item();
      if (row) {
        this.customerName.set(row.customerName);
        this.updateType.set(row.updateType);
        this.status.set(row.status);
        this.updateTime.set(row.updateTime);
        this.updateContent.set(row.updateContent);
        this.original.set({ customerName: row.customerName, updateType: row.updateType, status: row.status, updateTime: row.updateTime, updateContent: row.updateContent });
      } else {
        this.customerName.set('');
        this.customerId.set('');
        this.projectName.set('');
        this.projectId.set('');
        this.updateType.set('');
        this.status.set('');
        this.updateTime.set('');
        this.updateContent.set('');
        this.original.set({});
      }
      this.validationError.set('');
    });
  }

  toVal(e: Event): string { return (e.target as HTMLInputElement).value; }
  toSelectVal(e: Event): string { return (e.target as HTMLSelectElement).value; }

  onCancel(): void { if (this.hasChanges()) { this.showUnsavedConfirm.set(true); } else { this.closed.emit(); } }
  confirmDiscard(): void { this.showUnsavedConfirm.set(false); this.closed.emit(); }

  onSave(): void {
    this.validationError.set('');
    if (!this.customerName().trim()) { this.validationError.set('客户名称不能为空'); return; }
    if (!this.projectName().trim()) { this.validationError.set('项目名称不能为空'); return; }
    if (!this.updateType()) { this.validationError.set('请选择更新类型'); return; }
    if (!this.updateTime()) { this.validationError.set('请选择发布时间'); return; }
    if (!this.updateContent().trim()) { this.validationError.set('更新内容不能为空'); return; }

    this.saving.set(true);
    const data: Partial<ChangelogRow> = {
      customerName: this.customerName().trim(),
      updateType: this.updateType(),
      status: this.status(),
      updateTime: this.updateTime(),
      updateContent: this.updateContent().trim(),
    };

    const row = this.item();
    const promise = this.isNew() ? this.api.create(data) : this.api.update(row!.id, { ...data, id: row!.id });
    promise
      .then(() => { this.notification.success(this.isNew() ? '更新日志创建成功' : '更新日志已更新'); this.saving.set(false); this.saved.emit(); })
      .catch((e: unknown) => { handleAsyncError(e, this.notification); this.saving.set(false); });
  }
}
