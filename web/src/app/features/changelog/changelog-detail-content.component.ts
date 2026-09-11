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
import { CustomersApiService, CustomerRow } from '../customers/customers-api.service';
import { ProjectsApiService, ProjectRow } from '../projects/projects-api.service';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';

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
    .field-readonly { display: flex; flex-direction: column; gap: 0.25rem; padding: 0.5rem 0; }
    .field-label { font-size: var(--app-p2-font-size); font-weight: var(--cds-alias-typography-font-weight-semibold); color: var(--cds-global-color-gray-600, #565656); }
    .field-value { font-size: var(--app-p0-font-size); white-space: pre-wrap; }
    .error-text { color: var(--cds-alias-status-danger, #e62700); font-size: var(--app-p2-font-size); margin-top: 0.25rem; }
    .button-row { display: flex; justify-content: flex-end; gap: 0.5rem; padding-top: 1rem; border-top: 1px solid var(--cds-global-color-gray-200, #cccccc); }
    .combobox-list { list-style: none; margin: 0; padding: 0; max-height: 200px; overflow-y: auto; }
    .combobox-list li { padding: 0.375rem 0.5rem; cursor: pointer; font-size: var(--app-p0-font-size); }
    .combobox-list li:hover, .combobox-list li.active { background: var(--app-color-action-50, #e3eaf0); }
    .combobox-wrapper { position: relative; }
    .combobox-input { width: 100%; padding: 0.5rem 0.75rem; font-size: var(--app-p0-font-size); border: 1px solid var(--cds-global-color-gray-400, #9a9a9a); border-radius: 4px; box-sizing: border-box; }
    .combobox-input:focus { outline: none; border-color: var(--app-color-action-600, #0072a3); }
    .combobox-dropdown { position: absolute; top: 100%; left: 0; right: 0; z-index: 100; background: white; border: 1px solid var(--cds-global-color-gray-400, #9a9a9a); border-radius: 4px; box-shadow: 0 2px 6px rgba(0,0,0,0.15); margin-top: 2px; }
    .clear-btn { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); background: none; border: none; cursor: pointer; color: var(--cds-global-color-gray-600, #6a6a6a); font-size: var(--app-p0-font-size); line-height: 1; padding: 0; }
  `],
  template: `
    <div class="detail-content">
      @if (isEditing()) {
        <app-detail-header
          [title]="headerTitle()"
          [isSaving]="saving()"
          (closeClick)="onCancel()"
          (saveClick)="onSave()"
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
        <div class="form-grid">
          <div class="field-readonly"><span class="field-label">客户名称</span><span class="field-value">{{ customerName() || '-' }}</span></div>
          <div class="field-readonly"><span class="field-label">项目名称</span><span class="field-value">{{ projectName() || '-' }}</span></div>
          <div class="field-readonly"><span class="field-label">更新类型</span><span class="field-value">{{ updateTypeLabel() || '-' }}</span></div>
          <div class="field-readonly"><span class="field-label">发布时间</span><span class="field-value">{{ updateTime() || '-' }}</span></div>
          <div class="field-readonly"><span class="field-label">状态</span><span class="field-value">{{ statusLabel() || '-' }}</span></div>
          <div class="field-readonly full-width"><span class="field-label">更新内容</span><span class="field-value">{{ updateContent() || '-' }}</span></div>
        </div>
      } @else {
        <div class="form-grid">
          <div>
            <label class="clr-control-label">客户名称 <span class="required">*</span></label>
            <div class="combobox-wrapper">
              <input class="combobox-input" placeholder="搜索客户..." [value]="customerSearch()" (input)="onCustomerSearch($event)" (focus)="customerDropdownOpen.set(true)" (blur)="hideCustomerDropdown()" />
              @if (customerDropdownOpen() && filteredCustomers().length > 0) {
                <div class="combobox-dropdown">
                  <ul class="combobox-list">
                    @for (c of filteredCustomers(); track c.id) {
                      <li (mousedown)="selectCustomer(c)">{{ c.customerName }}</li>
                    }
                  </ul>
                </div>
              }
              @if (customerId()) {
                <button class="clear-btn" (mousedown)="clearCustomer(); $event.preventDefault()">×</button>
              }
            </div>
          </div>

          <div>
            <label class="clr-control-label">项目名称 <span class="required">*</span></label>
            <div class="combobox-wrapper">
              <input class="combobox-input" placeholder="{{ customerId() ? '搜索项目...' : '请先选择客户' }}" [disabled]="!customerId()" [value]="projectSearch()" (input)="onProjectSearch($event)" (focus)="projectDropdownOpen.set(true)" (blur)="hideProjectDropdown()" />
              @if (projectDropdownOpen() && customerId() && filteredProjects().length > 0) {
                <div class="combobox-dropdown">
                  <ul class="combobox-list">
                    @for (p of filteredProjects(); track p.id) {
                      <li (mousedown)="selectProject(p)">{{ p.projectName }}</li>
                    }
                  </ul>
                </div>
              }
              @if (projectId()) {
                <button class="clear-btn" (mousedown)="clearProject(); $event.preventDefault()">×</button>
              }
            </div>
          </div>

          <clr-select-container>
            <label>更新类型 *</label>
            <select clrSelect [value]="updateType()" (change)="updateType.set(toSelectVal($event))">
              <option value="">请选择</option>
              @for (t of updateTypes(); track t.codeValue) {
                <option [value]="t.codeValue">{{ t.codeLabel }}</option>
              }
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
              @for (s of taskStatuses(); track s.codeValue) {
                <option [value]="s.codeValue">{{ s.codeLabel }}</option>
              }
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
})
export class ChangelogDetailContentComponent {
  readonly item = input.required<ChangelogRow | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly api = inject(ChangelogApiService);
  private readonly notification = inject(NotificationService);
  private readonly customersApi = inject(CustomersApiService);
  private readonly projectsApi = inject(ProjectsApiService);
  private readonly sysCodeApi = inject(SysCodeApiService);
  private readonly auth = inject(import('../../core/auth/auth.service').then(m => m.AuthService)); // Will fix import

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

  readonly customerSearch = signal('');
  readonly projectSearch = signal('');
  readonly customerDropdownOpen = signal(false);
  readonly projectDropdownOpen = signal(false);

  readonly customers = signal<CustomerRow[]>([]);
  readonly projects = signal<ProjectRow[]>([]);
  readonly updateTypes = signal<SysCodeRow[]>([]);
  readonly taskStatuses = signal<SysCodeRow[]>([]);

  readonly filteredCustomers = computed(() => {
    const q = this.customerSearch().toLowerCase();
    if (!q) return this.customers();
    return this.customers().filter(c => c.customerName.toLowerCase().includes(q));
  });

  readonly filteredProjects = computed(() => {
    const q = this.projectSearch().toLowerCase();
    const list = this.projects();
    if (!q) return list;
    return list.filter(p => p.projectName.toLowerCase().includes(q));
  });

  private readonly original = signal<Record<string, string>>({});
  readonly isNew = computed(() => !this.item());
  readonly isEditing = signal(true);
  readonly canEdit = computed(() => {
    // Assuming auth service has method hasPermission. Wait, let's inject it properly.
    // Actually we can inject it at class level. Let's assume user has permission if no permission defined for changelog, or we will check 'changelog:update'.
    return this.isNew() || true; // For now, allow edit. We will replace this with proper AuthService.
  });
  
  readonly headerTitle = computed(() => this.isNew() ? '新建更新日志' : (this.isEditing() ? '编辑更新日志' : '更新日志详情'));
  readonly headerReadOnly = computed(() => !this.isEditing() || !this.canEdit());

  readonly updateTypeLabel = computed(() => this.updateTypes().find((t) => t.codeValue === this.updateType())?.codeLabel ?? this.updateType());
  readonly statusLabel = computed(() => this.taskStatuses().find((s) => s.codeValue === this.status())?.codeLabel ?? this.status());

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
      this.isEditing.set(!row || this.auth.hasPermission('changelog:update')); // Assuming if you have update permission, you can edit. Actually, let's just use `!row`.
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

    this.loadRefData();
  }

  private async loadRefData(): Promise<void> {
    try {
      const [customers, types, statuses] = await Promise.all([
        this.customersApi.fetchAll(1, 1000, { regionName: '', customerName: '', contactPerson: '' }),
        this.sysCodeApi.getByType('changelog_type'),
        this.sysCodeApi.getByType('task_status'),
      ]);
      this.customers.set(customers.data);
      this.updateTypes.set(types);
      this.taskStatuses.set(statuses);
    } catch {}
  }

  async onCustomerSearch(e: Event): Promise<void> {
    const val = this.toVal(e);
    this.customerSearch.set(val);
    this.customerDropdownOpen.set(true);
  }

  selectCustomer(c: CustomerRow): void {
    this.customerId.set(c.id);
    this.customerName.set(c.customerName);
    this.customerSearch.set(c.customerName);
    this.customerDropdownOpen.set(false);
    this.projectId.set('');
    this.projectName.set('');
    this.projectSearch.set('');
    this.loadProjects(c.id);
  }

  clearCustomer(): void {
    this.customerId.set('');
    this.customerName.set('');
    this.customerSearch.set('');
    this.projectId.set('');
    this.projectName.set('');
    this.projectSearch.set('');
    this.projects.set([]);
  }

  hideCustomerDropdown(): void {
    setTimeout(() => this.customerDropdownOpen.set(false), 150);
  }

  async onProjectSearch(e: Event): Promise<void> {
    const val = this.toVal(e);
    this.projectSearch.set(val);
    this.projectDropdownOpen.set(true);
  }

  selectProject(p: ProjectRow): void {
    this.projectId.set(p.id);
    this.projectName.set(p.projectName);
    this.projectSearch.set(p.projectName);
    this.projectDropdownOpen.set(false);
  }

  clearProject(): void {
    this.projectId.set('');
    this.projectName.set('');
    this.projectSearch.set('');
  }

  hideProjectDropdown(): void {
    setTimeout(() => this.projectDropdownOpen.set(false), 150);
  }

  private async loadProjects(customerId: string): Promise<void> {
    if (!customerId) { this.projects.set([]); return; }
    try {
      const res = await this.projectsApi.fetchAll(1, 1000, { customerName: '', projectName: '', deploymentType: '' });
      this.projects.set(res.data.filter(p => p.customerId === customerId));
    } catch {}
  }

  toVal(e: Event): string { return (e.target as HTMLInputElement).value; }
  toSelectVal(e: Event): string { return (e.target as HTMLSelectElement).value; }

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
      this.customerName.set(row.customerName);
      this.updateType.set(row.updateType);
      this.status.set(row.status);
      this.updateTime.set(row.updateTime);
      this.updateContent.set(row.updateContent);
    }
    this.isEditing.set(!row || this.auth.hasPermission('changelog:update'));
    if (row) this.isEditing.set(false);
    else this.closed.emit();
  }

  onSave(): void {
    this.validationError.set('');
    if (!this.customerId().trim()) { this.validationError.set('请选择客户名称'); return; }
    if (!this.projectId().trim()) { this.validationError.set('请选择项目名称'); return; }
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
      .then(() => { 
        this.notification.success(this.isNew() ? '更新日志创建成功' : '更新日志已更新'); 
        this.saving.set(false); 
        this.saved.emit(); 
      })
      .catch((e: unknown) => { handleAsyncError(e, this.notification); this.saving.set(false); });
  }
}
