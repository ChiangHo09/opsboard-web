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
import { ProjectsApiService, ProjectRow } from './projects-api.service';

@Component({
  selector: 'app-project-detail-content',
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
          <label>项目名称 *</label>
          <input clrInput type="text" [value]="projectName()" (input)="projectName.set(toVal($event))" placeholder="请输入项目名称" />
        </clr-input-container>

        <clr-select-container>
          <label>所属客户 *</label>
          <select clrSelect [value]="customerId()" (change)="onCustomerChange($event)">
            <option value="">请选择</option>
            @for (c of customerOptions(); track c.id) {
              <option [value]="c.id">{{ c.customerName }}</option>
            }
          </select>
        </clr-select-container>

        <clr-select-container>
          <label>部署类型 *</label>
          <select clrSelect [value]="deploymentType()" (change)="deploymentType.set(toSelectVal($event))">
            <option value="">请选择</option>
            <option value="network">网络版</option>
            <option value="standalone">单机版</option>
          </select>
        </clr-select-container>

        <clr-textarea-container class="full-width">
          <label>项目描述</label>
          <textarea clrTextarea [value]="description()" (input)="description.set(toVal($event))" placeholder="请输入项目描述" rows="3"></textarea>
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
export class ProjectDetailContentComponent {
  readonly item = input.required<ProjectRow | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly api = inject(ProjectsApiService);
  private readonly notification = inject(NotificationService);

  readonly saving = signal(false);
  readonly showUnsavedConfirm = signal(false);
  readonly validationError = signal('');
  readonly projectName = signal('');
  readonly customerName = signal('');
  readonly customerId = signal('');
  readonly deploymentType = signal('');
  readonly description = signal('');

  readonly customerOptions = signal<{ id: string; customerName: string }[]>([]);

  private readonly original = signal<Record<string, string>>({});
  readonly isNew = computed(() => !this.item());
  readonly headerTitle = computed(() => this.isNew() ? '新建项目' : '编辑项目');

  private hasChanges = computed(() => {
    const o = this.original();
    return this.projectName() !== (o['projectName'] ?? '') ||
      this.customerName() !== (o['customerName'] ?? '') ||
      this.deploymentType() !== (o['deploymentType'] ?? '') ||
      this.description() !== (o['description'] ?? '');
  });

  constructor() {
    effect(() => {
      const row = this.item();
      if (row) {
        this.projectName.set(row.projectName);
        this.customerName.set(row.customerName);
        this.customerId.set(row.customerId);
        this.deploymentType.set(row.deploymentType);
        this.description.set(row.description);
        this.original.set({ projectName: row.projectName, customerName: row.customerName, deploymentType: row.deploymentType, description: row.description });
      } else {
        this.projectName.set('');
        this.customerName.set('');
        this.customerId.set('');
        this.deploymentType.set('');
        this.description.set('');
        this.original.set({});
      }
      this.validationError.set('');
    });
  }

  toVal(e: Event): string { return (e.target as HTMLInputElement).value; }
  toSelectVal(e: Event): string { return (e.target as HTMLSelectElement).value; }

  onCustomerChange(e: Event): void {
    const id = this.toSelectVal(e);
    this.customerId.set(id);
    const matched = this.customerOptions().find(c => c.id === id);
    this.customerName.set(matched?.customerName ?? '');
  }

  onCancel(): void { if (this.hasChanges()) { this.showUnsavedConfirm.set(true); } else { this.closed.emit(); } }
  confirmDiscard(): void { this.showUnsavedConfirm.set(false); this.closed.emit(); }

  onSave(): void {
    this.validationError.set('');
    if (!this.projectName().trim()) { this.validationError.set('项目名称不能为空'); return; }
    if (!this.customerId()) { this.validationError.set('请选择所属客户'); return; }
    if (!this.deploymentType()) { this.validationError.set('请选择部署类型'); return; }

    this.saving.set(true);
    const data: Partial<ProjectRow> = {
      projectName: this.projectName().trim(),
      customerName: this.customerName().trim(),
      customerId: this.customerId(),
      deploymentType: this.deploymentType(),
      description: this.description().trim(),
    };

    const row = this.item();
    const promise = this.isNew() ? this.api.create(data) : this.api.update(row!.id, { ...data, id: row!.id });
    promise
      .then(() => { this.notification.success(this.isNew() ? '项目创建成功' : '项目信息已更新'); this.saving.set(false); this.saved.emit(); })
      .catch((e: unknown) => { handleAsyncError(e, this.notification); this.saving.set(false); });
  }
}
