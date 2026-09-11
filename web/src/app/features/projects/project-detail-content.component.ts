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
import { SearchableSelectComponent, SelectOption } from '../../shared/components/searchable-select.component';
import { NotificationService } from '../../core/notify/notification.service';
import { AuthService } from '../../core/auth/auth.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { ProjectsApiService, ProjectRow } from './projects-api.service';
import { CustomersApiService, CustomerRow } from '../customers/customers-api.service';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';

@Component({
  selector: 'app-project-detail-content',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrSelectModule, ClrTextareaModule, ClrFormsModule, DetailHeaderComponent, ConfirmDialogComponent, SearchableSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .detail-content { display: flex; flex-direction: column; gap: 1rem; padding: 1rem; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    @media (max-width: 600px) { .form-grid { grid-template-columns: 1fr; } }
    .full-width { grid-column: 1 / -1; }
    .error-text { color: var(--cds-alias-status-danger, #e62700); font-size: 0.75rem; margin-top: 0.25rem; }
    .button-row { display: flex; justify-content: flex-end; gap: 0.5rem; padding-top: 1rem; border-top: 1px solid var(--cds-global-color-gray-200, #cccccc); }
    .readonly-value { min-height: 2.25rem; padding: 0.5rem 0.75rem; border: 1px solid var(--cds-global-color-gray-300, #cccccc); border-radius: 4px; }
  `],
  template: `
    <div class="detail-content">
      @if (isEditing()) {
        <app-detail-header [title]="headerTitle()" [isSaving]="saving()" (closeClick)="onCancel()" (saveClick)="onSave()"></app-detail-header>
      } @else {
        <app-detail-header [title]="headerTitle()" [readOnly]="headerReadOnly()" (closeClick)="onCancel()" (editClick)="onEdit()"></app-detail-header>
      }
      <div class="form-grid">
        <clr-input-container>
          <label>项目名称{{ isEditing() ? ' *' : '' }}</label>
          @if (isEditing()) { <input clrInput type="text" [value]="projectName()" (input)="projectName.set(toVal($event))" /> } @else { <div class="readonly-value">{{ projectName() || '未设置' }}</div> }
        </clr-input-container>
        <div>
          <label>所属客户{{ isEditing() ? ' *' : '' }}</label>
          @if (isEditing()) {
            <app-searchable-select [label]="''" [options]="customerOptions()" [value]="customerId()" [loading]="customersLoading()" (valueChange)="onCustomerChange($event)"></app-searchable-select>
          } @else { <div class="readonly-value">{{ customerName() || '未设置' }}</div> }
        </div>
        <clr-select-container>
          <label>部署类型{{ isEditing() ? ' *' : '' }}</label>
          @if (isEditing()) {
            <select clrSelect [value]="deploymentType()" (change)="deploymentType.set(toSelectVal($event))">
              <option value="">请选择</option>
              @for (type of deploymentTypes(); track type.codeValue) { <option [value]="type.codeValue">{{ type.codeLabel }}</option> }
            </select>
          } @else { <div class="readonly-value">{{ deploymentTypeLabel() }}</div> }
        </clr-select-container>
        <clr-textarea-container class="full-width">
          <label>项目描述</label>
          @if (isEditing()) { <textarea clrTextarea [value]="description()" (input)="description.set(toVal($event))" rows="3"></textarea> } @else { <div class="readonly-value">{{ description() || '未设置' }}</div> }
        </clr-textarea-container>
      </div>
      @if (validationError()) { <div class="error-text">{{ validationError() }}</div> }
      <div class="button-row">
        @if (isEditing()) {
          <button type="button" class="btn btn-outline" (click)="onCancel()">取消</button>
          <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="onSave()">{{ saving() ? '保存中...' : (isNew() ? '创建' : '保存') }}</button>
        }
      </div>
    </div>
    @if (showUnsavedConfirm()) {
      <app-confirm-dialog [open]="true" [title]="'未保存的更改'" [content]="'当前有未保存的更改，确定要放弃吗？'" [severity]="'warning'" [confirmText]="'放弃'" [cancelText]="'继续编辑'" (confirmed)="confirmDiscard()" (cancelled)="showUnsavedConfirm.set(false)"></app-confirm-dialog>
    }
  `,
})
export class ProjectDetailContentComponent {
  readonly item = input.required<ProjectRow | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly api = inject(ProjectsApiService);
  private readonly customersApi = inject(CustomersApiService);
  private readonly sysCodeApi = inject(SysCodeApiService);
  private readonly notification = inject(NotificationService);
  private readonly auth = inject(AuthService);

  readonly saving = signal(false);
  readonly showUnsavedConfirm = signal(false);
  readonly validationError = signal('');
  readonly projectName = signal('');
  readonly customerName = signal('');
  readonly customerId = signal<string | null>(null);
  readonly deploymentType = signal('');
  readonly description = signal('');
  readonly version = signal<number | undefined>(undefined);
  readonly customers = signal<CustomerRow[]>([]);
  readonly deploymentTypes = signal<SysCodeRow[]>([]);
  readonly customersLoading = signal(true);
  readonly isEditing = signal(false);
  readonly isNew = computed(() => !this.item());
  readonly canEdit = computed(() => this.auth.hasPermission('project:update'));
  readonly headerTitle = computed(() => this.isNew() ? '新建项目' : (this.isEditing() ? '编辑项目' : '项目详情'));
  readonly headerReadOnly = computed(() => !this.isNew() && !this.isEditing());
  readonly customerOptions = computed<SelectOption<string>[]>(() => this.customers().map((customer) => ({ value: customer.id, label: customer.customerName })));
  readonly deploymentTypeLabel = computed(() => this.deploymentTypes().find((type) => type.codeValue === this.deploymentType())?.codeLabel ?? this.deploymentType());
  private readonly original = signal({ projectName: '', customerId: '', customerName: '', deploymentType: '', description: '', version: undefined as number | undefined });
  private readonly hasChanges = computed(() => this.projectName() !== this.original().projectName || this.customerId() !== this.original().customerId || this.deploymentType() !== this.original().deploymentType || this.description() !== this.original().description);

  constructor() {
    effect(() => {
      const row = this.item();
      this.isEditing.set(!row);
      this.projectName.set(row?.projectName ?? '');
      this.customerName.set(row?.customerName ?? '');
      this.customerId.set(row?.customerId ?? null);
      this.deploymentType.set(row?.deploymentType ?? '');
      this.description.set(row?.description ?? '');
      this.version.set(row?.version);
      this.original.set({ projectName: row?.projectName ?? '', customerId: row?.customerId ?? '', customerName: row?.customerName ?? '', deploymentType: row?.deploymentType ?? '', description: row?.description ?? '', version: row?.version });
      this.validationError.set('');
    });
    Promise.all([
      this.customersApi.fetchAll(1, 1000, { regionName: '', customerName: '', contactPerson: '' }),
      this.sysCodeApi.getByType('project_deployment_type'),
    ]).then(([customers, types]) => {
      this.customers.set(customers.data);
      this.deploymentTypes.set(types);
      this.customersLoading.set(false);
      if (this.isNew() && !this.deploymentType() && types[0]) this.deploymentType.set(types[0].codeValue);
    }).catch((error: unknown) => {
      this.customersLoading.set(false);
      handleAsyncError(error, this.notification);
    });
  }

  toVal(event: Event): string { return (event.target as HTMLInputElement).value; }
  toSelectVal(event: Event): string { return (event.target as HTMLSelectElement).value; }

  onCustomerChange(id: string | null): void {
    const customer = this.customers().find((item) => item.id === id);
    this.customerId.set(id);
    this.customerName.set(customer?.customerName ?? '');
  }

  onEdit(): void {
    if (this.canEdit()) this.isEditing.set(true);
  }

  onCancel(): void {
    if (this.isNew()) { this.closed.emit(); return; }
    if (this.hasChanges()) { this.showUnsavedConfirm.set(true); return; }
    this.isEditing.set(false);
  }

  confirmDiscard(): void {
    const original = this.original();
    this.projectName.set(original.projectName);
    this.customerId.set(original.customerId || null);
    this.customerName.set(original.customerName);
    this.deploymentType.set(original.deploymentType);
    this.description.set(original.description);
    this.version.set(original.version);
    this.showUnsavedConfirm.set(false);
    this.validationError.set('');
    this.isEditing.set(false);
  }

  onSave(): void {
    this.validationError.set('');
    if (!this.projectName().trim()) { this.validationError.set('项目名称不能为空'); return; }
    if (!this.customerId()) { this.validationError.set('请选择所属客户'); return; }
    if (!this.deploymentType()) { this.validationError.set('请选择部署类型'); return; }
    this.saving.set(true);
    const payload: Partial<ProjectRow> = { projectName: this.projectName().trim(), customerId: this.customerId()!, deploymentType: this.deploymentType(), description: this.description().trim(), version: this.version() };
    const row = this.item();
    const request = this.isNew()
      ? this.api.create(payload).then(() => undefined)
      : this.api.update(row!.id, payload).then((result) => {
        if (result.version !== undefined) this.version.set(result.version);
      });
    request.then(() => {
      this.notification.success(this.isNew() ? '项目创建成功' : '项目信息已更新');
      this.saving.set(false);
      this.isEditing.set(false);
      this.saved.emit();
    }).catch((error: unknown) => { handleAsyncError(error, this.notification); this.saving.set(false); });
  }
}
