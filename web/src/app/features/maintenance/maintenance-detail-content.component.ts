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
import { DetailHeaderComponent } from '../../shared/components/detail-header.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { NotificationService } from '../../core/notify/notification.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { MaintenanceApiService, MaintenanceRow } from './maintenance-api.service';

@Component({
  selector: 'app-maintenance-detail-content',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrSelectModule, ClrFormsModule, DetailHeaderComponent, ConfirmDialogComponent],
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
          <label>任务名称 *</label>
          <input clrInput type="text" [value]="taskName()" (input)="taskName.set(toVal($event))" placeholder="请输入任务名称" />
        </clr-input-container>

        <clr-select-container>
          <label>类型 *</label>
          <select clrSelect [value]="type()" (change)="type.set(toSelectVal($event))">
            <option value="">请选择</option>
            <option value="巡检">巡检</option>
            <option value="备份">备份</option>
          </select>
        </clr-select-container>

        <clr-select-container>
          <label>状态</label>
          <select clrSelect [value]="status()" (change)="status.set(toSelectVal($event))">
            <option value="">请选择</option>
            <option value="完成">完成</option>
            <option value="挂起">挂起</option>
          </select>
        </clr-select-container>

        <clr-input-container>
          <label>发布时间 *</label>
          <input clrInput type="datetime-local" [value]="publicationTime()" (input)="publicationTime.set(toVal($event))" />
        </clr-input-container>

        <clr-input-container>
          <label>地区</label>
          <input clrInput type="text" [value]="regionName()" (input)="regionName.set(toVal($event))" placeholder="请输入地区" />
        </clr-input-container>

        <clr-input-container>
          <label>客户名称</label>
          <input clrInput type="text" [value]="customerName()" (input)="customerName.set(toVal($event))" placeholder="请输入客户名称" />
        </clr-input-container>

        <clr-input-container>
          <label>目标对象</label>
          <input clrInput type="text" [value]="target()" (input)="target.set(toVal($event))" placeholder="请输入目标对象" />
        </clr-input-container>

        <clr-input-container class="full-width">
          <label>详情</label>
          <input clrInput type="text" [value]="taskName()" (input)="taskName.set(toVal($event))" placeholder="请输入任务详情" />
        </clr-input-container>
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
export class MaintenanceDetailContentComponent {
  readonly item = input.required<MaintenanceRow | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly api = inject(MaintenanceApiService);
  private readonly notification = inject(NotificationService);

  readonly saving = signal(false);
  readonly showUnsavedConfirm = signal(false);
  readonly validationError = signal('');
  readonly taskName = signal('');
  readonly type = signal('');
  readonly status = signal('');
  readonly publicationTime = signal('');
  readonly regionName = signal('');
  readonly customerName = signal('');
  readonly target = signal('');

  private readonly original = signal<Record<string, string>>({});
  readonly isNew = computed(() => !this.item());
  readonly headerTitle = computed(() => this.isNew() ? '新建维护任务' : '编辑维护任务');

  private hasChanges = computed(() => {
    const o = this.original();
    return this.taskName() !== (o['taskName'] ?? '') ||
      this.type() !== (o['type'] ?? '') ||
      this.status() !== (o['status'] ?? '') ||
      this.publicationTime() !== (o['publicationTime'] ?? '') ||
      this.regionName() !== (o['regionName'] ?? '') ||
      this.customerName() !== (o['customerName'] ?? '') ||
      this.target() !== (o['target'] ?? '');
  });

  constructor() {
    effect(() => {
      const row = this.item();
      if (row) {
        this.taskName.set(row.taskName);
        this.type.set(row.type);
        this.status.set(row.status);
        this.publicationTime.set(row.publicationTime);
        this.regionName.set(row.regionName);
        this.customerName.set(row.customerName);
        this.target.set(row.target);
        this.original.set({ taskName: row.taskName, type: row.type, status: row.status, publicationTime: row.publicationTime, regionName: row.regionName, customerName: row.customerName, target: row.target });
      } else {
        this.taskName.set(''); this.type.set(''); this.status.set('');
        this.publicationTime.set(''); this.regionName.set(''); this.customerName.set(''); this.target.set('');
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
    if (!this.taskName().trim()) { this.validationError.set('任务名称不能为空'); return; }
    if (!this.type()) { this.validationError.set('请选择类型'); return; }
    if (!this.publicationTime()) { this.validationError.set('请选择发布时间'); return; }

    this.saving.set(true);
    const data: Partial<MaintenanceRow> = {
      taskName: this.taskName().trim(),
      type: this.type(),
      status: this.status(),
      publicationTime: this.publicationTime(),
      regionName: this.regionName().trim(),
      customerName: this.customerName().trim(),
      target: this.target().trim(),
    };

    const row = this.item();
    const promise = this.isNew() ? this.api.create(data) : this.api.update(row!.id, { ...data, id: row!.id });
    promise
      .then(() => { this.notification.success(this.isNew() ? '维护任务创建成功' : '维护任务已更新'); this.saving.set(false); this.saved.emit(); })
      .catch((e: unknown) => { handleAsyncError(e, this.notification); this.saving.set(false); });
  }
}
