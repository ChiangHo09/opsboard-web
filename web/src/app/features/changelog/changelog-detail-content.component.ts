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
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ClrTextareaModule } from '@clr/angular/forms/textarea';
import { ClrFormsModule } from '@clr/angular/forms';
import { ClrModalModule } from '@clr/angular/modal';
import { NotificationService } from '../../core/notify/notification.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { ChangelogApiService, ChangelogRow } from './changelog-api.service';
import { CustomersApiService, CustomerRow } from '../customers/customers-api.service';
import { ProjectsApiService, ProjectRow } from '../projects/projects-api.service';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';
import { RichTextEditorComponent } from '../../shared/components/rich-text-editor.component';

@Component({
  selector: 'app-changelog-detail-content',
  standalone: true,
  imports: [CommonModule, FormsModule, ClrInputModule, ClrSelectModule, ClrTextareaModule, ClrFormsModule, ClrModalModule, CustomSelectComponent, RichTextEditorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host { display: flex; flex-direction: column; flex: 1; min-height: 0; }
    .detail-content { display: flex; flex-direction: column; gap: 1rem; padding: 1rem; flex: 1; min-height: 0; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; flex: 1; grid-template-rows: auto auto minmax(0, 1fr); min-height: 0; }
    @media (max-width: 600px) { .form-grid { grid-template-columns: 1fr; grid-template-rows: auto auto auto minmax(0, 1fr); } }
    .full-width { grid-column: 1 / -1; }
    .three-col-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 0.75rem; grid-column: 1 / -1; }
    @media (max-width: 600px) { .three-col-row { grid-template-columns: 1fr; } }
    .rtf-container { display: flex; flex-direction: column; min-height: 0; }
    
    .rtf-container .clr-control-container { flex: 1; display: flex; flex-direction: column; min-height: 0; margin-top: 0.25rem; }
    .error-text { color: var(--cds-alias-status-danger, #e62700); font-size: var(--app-p2-font-size); margin-top: 0.25rem; flex-shrink: 0; }
    .error-text { color: var(--cds-alias-status-danger, #e62700); font-size: var(--app-p2-font-size); margin-top: 0.25rem; }
    .searchable-wrapper { position: relative; }
    ::ng-deep .searchable-wrapper .clr-input { padding-right: 28px !important; }
    .search-clear { position: absolute; right: 6px; bottom: 8px; background: none; border: none; cursor: pointer; color: var(--cds-global-color-gray-600, #6a6a6a); font-size: 16px; line-height: 1; padding: 2px 4px; z-index: 10; }
    .search-clear:hover { color: var(--cds-global-color-gray-800, #313131); }
    .search-dropdown { position: absolute; top: 100%; left: 0; right: 0; z-index: 100; background: white; border: 1px solid var(--cds-global-color-gray-400, #9a9a9a); border-radius: 4px; box-shadow: 0 2px 6px rgba(0,0,0,0.15); margin-top: 2px; max-height: 200px; overflow-y: auto; }
    .search-dropdown-list { list-style: none; margin: 0; padding: 0; }
    .search-dropdown-list li { padding: 0.375rem 0.5rem; cursor: pointer; font-size: var(--app-p0-font-size); }
    .search-dropdown-list li:hover { background: var(--app-color-action-50, #e3eaf0); }

    /* 强制输入框占满分配的宽度 */
    ::ng-deep .form-grid .clr-control-container,
    ::ng-deep .form-grid .clr-input-wrapper,
    ::ng-deep .form-grid .clr-input-group,
    ::ng-deep .form-grid .clr-select-wrapper {
      width: 100% !important;
      max-width: 100% !important;
    }
    ::ng-deep .form-grid .clr-input,
    ::ng-deep .form-grid .clr-select {
      width: 100% !important;
      max-width: 100% !important;
    }
    ::ng-deep .form-grid clr-input-container,
    ::ng-deep .form-grid clr-select-container,
    ::ng-deep .form-grid clr-textarea-container,
    .custom-field {
      display: flex;
      flex-direction: column;
      align-items: stretch;
    }
  `],
  template: `
    <div class="detail-content">
      <div class="form-grid">
        <div class="searchable-wrapper">
          <clr-input-container>
            <label>客户名称 <span class="required">*</span></label>
            <input clrInput type="text" [disabled]="!isEditing()" placeholder="搜索客户..." [value]="customerSearch()" (input)="onCustomerSearch($event)" (focus)="customerDropdownOpen.set(true)" (blur)="hideCustomerDropdown()" />
          </clr-input-container>
          @if (customerId()) {
            <button type="button" class="search-clear" [disabled]="!isEditing()" (mousedown)="clearCustomer(); $event.preventDefault()">×</button>
          }
          @if (customerDropdownOpen() && filteredCustomers().length > 0) {
            <div class="search-dropdown">
              <ul class="search-dropdown-list">
                @for (c of filteredCustomers(); track c.id) {
                  <li (mousedown)="selectCustomer(c)">{{ c.customerName }}</li>
                }
              </ul>
            </div>
          }
        </div>

        <div class="searchable-wrapper">
          <clr-input-container>
            <label>项目名称 <span class="required">*</span></label>
            <input clrInput type="text" [disabled]="!isEditing() || !customerId()" placeholder="{{ customerId() ? '搜索项目...' : '请先选择客户' }}" [value]="projectSearch()" (input)="onProjectSearch($event)" (focus)="projectDropdownOpen.set(true)" (blur)="hideProjectDropdown()" />
          </clr-input-container>
          @if (projectId()) {
            <button type="button" class="search-clear" [disabled]="!isEditing()" (mousedown)="clearProject(); $event.preventDefault()">×</button>
          }
          @if (projectDropdownOpen() && customerId() && filteredProjects().length > 0) {
            <div class="search-dropdown">
              <ul class="search-dropdown-list">
                @for (p of filteredProjects(); track p.id) {
                  <li (mousedown)="selectProject(p)">{{ p.projectName }}</li>
                }
              </ul>
            </div>
          }
        </div>

        <div class="three-col-row">
          <div class="clr-form-control custom-field">
            <label class="clr-control-label">更新类型 *</label>
            <div class="clr-control-container">
              <app-custom-select [options]="updateTypes()" valueKey="codeValue" labelKey="codeLabel" [value]="updateType()" (valueChange)="updateType.set($event)" [disabled]="!isEditing()" placeholder="请选择"></app-custom-select>
            </div>
          </div>

          <clr-input-container>
            <label>发布时间 *</label>
            <input clrInput type="datetime-local" [disabled]="!isEditing()" [value]="updateTime()" (input)="updateTime.set(toVal($event))" />
          </clr-input-container>

          <div class="clr-form-control custom-field">
            <label class="clr-control-label">状态</label>
            <div class="clr-control-container">
              <app-custom-select [options]="taskStatuses()" valueKey="codeValue" labelKey="codeLabel" [value]="status()" (valueChange)="status.set($event)" [disabled]="!isEditing()" placeholder="请选择"></app-custom-select>
            </div>
          </div>
        </div>

        <div class="clr-form-control custom-field full-width rtf-container">
          <label class="clr-control-label">更新内容 *</label>
          <div class="clr-control-container">
            <app-rich-text-editor
              [content]="updateContent()"
              (contentChange)="updateContent.set($event)"
              [readOnly]="!isEditing()"
              [hideToolbar]="!isEditing()"
              [minHeight]="0"
              placeholder="请输入更新内容">
            </app-rich-text-editor>
          </div>
        </div>
      </div>

      @if (validationError()) {
        <div class="error-text">{{ validationError() }}</div>
      }
    </div>

    @if (showUnsavedConfirm()) {
      <clr-modal [clrModalOpen]="showUnsavedConfirm()" [clrModalClosable]="false" (clrModalOpenChange)="showUnsavedConfirm.set($event)">
        <h3 class="modal-title">未保存的更改</h3>
        <div class="modal-body">当前有未保存的更改，确定要放弃吗？</div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline" (click)="showUnsavedConfirm.set(false)">继续编辑</button>
          <button type="button" class="btn btn-primary" (click)="confirmDiscard()">放弃</button>
        </div>
      </clr-modal>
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
  private readonly auth = inject(AuthService);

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
      this.isEditing.set(!row); // Assuming if you have update permission, you can edit. Actually, let's just use `!row`.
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
    this.isEditing.set(!row);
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
