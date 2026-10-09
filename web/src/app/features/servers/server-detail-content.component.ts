import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrTextareaModule } from '@clr/angular/forms/textarea';
import { ClrModalModule } from '@clr/angular/modal';
import { ClrIconModule } from '@clr/angular/icon';

import { UnsavedChangesModalComponent } from '../../shared/components/unsaved-changes-modal.component';
import { DETAIL_FORM_STYLES } from '../../shared/styles/detail-form-styles';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';
import { SearchableComboboxComponent } from '../../shared/components/searchable-combobox.component';
import { RegionCascaderComponent, RegionSelection, Region as CascaderRegion } from '../../shared/components/region-cascader.component';
import { DiskCapacityFieldComponent, DiskPartition } from '../../shared/components/disk-capacity-field.component';
import { UnitSelectFieldComponent, StorageUnit } from '../../shared/components/unit-select-field.component';
import { NotificationService } from '../../core/notify/notification.service';
import { AuthService } from '../../core/auth/auth.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { CustomersApiService, CustomerRow } from '../customers/customers-api.service';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';
import { ServersApiService, ServerDetail, UnitValue, Partition } from './servers-api.service';

interface CustomerGroup {
  key: number;
  provinceId: string;
  cityId: string;
  districtId: string;
  customerId: number | null;
}

@Component({
  selector: 'app-server-detail-content',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrTextareaModule, ClrModalModule, ClrIconModule, CustomSelectComponent, SearchableComboboxComponent, RegionCascaderComponent, DiskCapacityFieldComponent, UnitSelectFieldComponent, UnsavedChangesModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form clrForm clrLayout="vertical" class="detail-content" (ngSubmit)="$event.preventDefault()">
      @if (missingHardware()) { <div class="alert alert-warning">该服务器尚未录入硬件信息</div> }
      @if (missingDisks()) { <div class="alert alert-warning">该服务器尚未录入磁盘分区信息</div> }
      <div class="form-grid">
        <h4>基础信息</h4>
        <clr-input-container><label>服务器名称 *</label><input clrInput [disabled]="!isEditing()" [value]="serverName()" (input)="serverName.set(toVal($event))" /></clr-input-container>
        <clr-input-container><label>IP 地址 *</label><input clrInput [disabled]="!isEditing()" [value]="ipAddress()" (input)="ipAddress.set(toVal($event))" /></clr-input-container>
        <div class="clr-form-control custom-field"><label class="clr-control-label">状态</label><div class="clr-control-container"><app-custom-select [options]="statuses()" valueKey="codeValue" labelKey="codeLabel" [value]="status()" (valueChange)="status.set($event)" [disabled]="!isEditing()" placeholder="请选择"></app-custom-select></div></div>
        <div class="clr-form-control custom-field"><label class="clr-control-label">角色 *</label><div class="clr-control-container"><app-custom-select [options]="roles()" valueKey="codeValue" labelKey="codeLabel" [value]="role()" (valueChange)="role.set($event)" [disabled]="!isEditing()" placeholder="请选择"></app-custom-select></div></div>
        
        <div class="section-header full-width">
          <h4>所属客户</h4>
        </div>

        @for (group of customerGroups(); track group.key; let i = $index) {
          <div class="customer-group-card full-width">
            @if (customerGroups().length > 1 || isEditing()) {
              <div class="customer-group-header">
                <span class="customer-group-label">
                  <cds-icon shape="user" size="16"></cds-icon>
                  客户 {{ i + 1 }}
                </span>
                @if (isEditing() && customerGroups().length > 1) {
                  <button type="button" class="btn btn-sm btn-icon btn-danger-outline" (click)="removeCustomerGroup(i)" title="删除客户">
                    <cds-icon shape="trash" size="14"></cds-icon>
                  </button>
                }
              </div>
            }

            <div class="cascader-collapse-wrapper" [class.hidden]="!isEditing()">
              <div class="cascader-inner-content">
                <app-region-cascader
                  [regions]="regions()"
                  [provinceId]="group.provinceId"
                  [cityId]="group.cityId"
                  [districtId]="group.districtId"
                  [disabled]="!isEditing()"
                  (regionChange)="onRegionChange(i, $event)"
                />
              </div>
            </div>

            <div class="customer-select-row">
              <app-searchable-combobox
                [items]="customerOptions(i)"
                [value]="toString(group.customerId)"
                (valueChange)="onCustomerChange(i, toNumber($event))"
                labelKey="customerName"
                valueKey="id"
                label="客户"
                [required]="true"
                [disabled]="!isEditing()"
                [placeholder]="!isEditing() ? '' : '搜索客户...'"
                [iconShape]="'user'"
              />
            </div>
          </div>
        }

        @if (isEditing()) {
          <div class="add-customer-row full-width">
            <button type="button" class="btn btn-sm btn-outline add-customer-btn" (click)="addCustomerGroup()">+ 添加客户</button>
          </div>
        }
        <h4>配置与备注</h4>
        <div class="clr-form-control custom-field full-width"><label class="clr-control-label">使用备注</label><div class="clr-control-container"><textarea clrTextarea class="full-width-textarea" [disabled]="!isEditing()" [value]="usageNote()" (input)="usageNote.set(toVal($event))" rows="3"></textarea></div></div>
        <h4>硬件信息</h4>
        <clr-input-container class="full-width"><label>处理器型号</label><input clrInput [disabled]="!isEditing()" [value]="processorModel()" (input)="processorModel.set(toVal($event))" /></clr-input-container>
        <div class="hardware-row">
          <app-unit-select-field [label]="'内存'" [value]="memoryValue()" [unit]="memoryUnit()" [isEditing]="isEditing()" (valueChange)="memoryValue.set($event)" (unitChange)="memoryUnit.set($event)" />
          <app-unit-select-field [label]="'磁盘总容量'" [value]="diskTotalValue()" [unit]="diskTotalUnit()" [isEditing]="isEditing()" (valueChange)="diskTotalValue.set($event)" (unitChange)="diskTotalUnit.set($event)" />
        </div>
        <app-disk-capacity-field [partitions]="partitions()" [isEditing]="isEditing()" (addPartition)="addPartition()" (removePartition)="removePartition($event)" (updatePartition)="updatePartition($event)" />
      </div>
      <app-unsaved-changes-modal
        [open]="showUnsavedConfirm()"
        (openChange)="showUnsavedConfirm.set($event)"
        (continueEditing)="showUnsavedConfirm.set(false)"
        (discard)="discard()"
      />
    </form>
  `,
  styles: [DETAIL_FORM_STYLES, `
    .form-grid h4, .full-width, app-disk-capacity-field { grid-column: 1 / -1; }
    .hardware-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: var(--app-spacing-2, 0.5rem);
      grid-column: 1 / -1;
    }
    .section-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 4px;
    }
    .section-header h4 {
      margin: 0;
    }
    .customer-group-card {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 6px 0 12px 0;
      border-bottom: 1px dashed var(--cds-alias-object-border-color, #e0e0e0);
    }
    .customer-group-card:last-of-type {
      border-bottom: none;
      padding-bottom: 4px;
    }
    .customer-group-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .customer-group-label {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: var(--app-p1-font-size, 0.75rem);
      font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
      color: var(--clr-p6-color, #565656);
    }
    .btn-danger-outline {
      color: var(--cds-alias-status-danger, #e62700);
      border-color: var(--cds-alias-status-danger, #e62700);
      padding: 2px 6px;
    }
    .cascader-collapse-wrapper {
      max-height: 120px;
      opacity: 1;
      overflow: hidden;
      transition: max-height 0.3s ease, opacity 0.3s ease;
      width: 100%;
    }
    .cascader-collapse-wrapper.hidden {
      max-height: 0;
      opacity: 0;
      pointer-events: none;
      margin: 0;
    }
    .cascader-inner-content {
      width: 100%;
    }
    .customer-select-row {
      width: 100%;
    }
    .add-customer-row {
      display: flex;
      justify-content: flex-start;
      margin-top: 4px;
    }
    .add-customer-btn {
      width: calc(100% * 2 / 3);
      margin: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .full-width-textarea {
      width: 100% !important;
      max-width: 100% !important;
    }
  `]
})
export class ServerDetailContentComponent {
  readonly item = input.required<ServerDetail | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();
  readonly saving = signal(false);
  readonly isEditing = signal(false);
  readonly showUnsavedConfirm = signal(false);
  private readonly pendingClose = signal(false);
  readonly serverName = signal('');
  readonly ipAddress = signal('');
  readonly status = signal('');
  readonly role = signal('');
  readonly usageNote = signal('');
  readonly processorModel = signal('');
  readonly memoryValue = signal(0);
  readonly memoryUnit = signal<StorageUnit>('GB');
  readonly diskTotalValue = signal(0);
  readonly diskTotalUnit = signal<StorageUnit>('GB');
  readonly customerGroups = signal<CustomerGroup[]>([]);
  readonly partitions = signal<DiskPartition[]>([]);
  readonly statuses = signal<SysCodeRow[]>([]);
  readonly roles = signal<SysCodeRow[]>([]);
  readonly regions = signal<CascaderRegion[]>([]);
  readonly customers = signal<CustomerRow[]>([]);
  readonly version = signal<number | undefined>(undefined);
  readonly savedItem = signal<ServerDetail | null>(null);
  readonly source = computed(() => this.savedItem() ?? this.item());
  readonly isNew = computed(() => !this.source());
  private readonly auth = inject(AuthService);
  readonly canEdit = computed(() => this.auth.hasPermission('server:update'));
  readonly missingHardware = computed(() => !this.isNew() && this.item()?.hasHardware === false);
  readonly missingDisks = computed(() => !this.isNew() && this.item()?.hasDisks === false);
  private readonly api = inject(ServersApiService);
  private readonly customersApi = inject(CustomersApiService);
  private readonly sysCodeApi = inject(SysCodeApiService);
  private readonly notification = inject(NotificationService);
  private original = signal('');
  private key = 0;

  constructor() {
    // 字典/客户列表加载失败时保留空选项（标签回退原始值），错误提示由 ApiClient 统一分流
    this.sysCodeApi.getByType('sys_status').then((items) => this.statuses.set(items)).catch(() => undefined);
    this.sysCodeApi.getByType('server_role').then((items) => this.roles.set(items)).catch(() => undefined);
    this.customersApi.fetchRegions().then((items) => this.regions.set(items.map((item) => ({ code: item.regionCode, name: item.regionName, parentCode: item.parentCode, regionLevel: item.regionLevel as 1 | 2 | 3 })))).catch(() => undefined);
    this.customersApi.fetchAll(1, 3000, { regionName: '', customerName: '', contactPerson: '' }).then((result) => this.customers.set(result.data)).catch(() => undefined);
    effect(() => {
      const item = this.item();
      untracked(() => this.load(item));
    });
    // 当 regions 或 customers 加载完成后，重新解析客户组的地区信息
    effect(() => {
      const regions = this.regions();
      const customers = this.customers();
      untracked(() => {
        if (regions.length > 0 && customers.length > 0) {
          this.reResolveCustomerGroups();
        }
      });
    });
  }

  private load(row: ServerDetail | null): void {
    if (!row) {
      this.isEditing.set(true); this.customerGroups.set([this.emptyGroup()]); this.status.set('0'); this.original.set(this.snapshot()); return;
    }
    this.isEditing.set(false); this.serverName.set(row.serverName); this.ipAddress.set(row.ipAddress); this.status.set(row.status); this.role.set(row.role); this.usageNote.set(row.usageNote); this.processorModel.set(row.processorModel ?? ''); this.version.set(row.version);
    this.memoryValue.set(Number(row.memory?.value ?? 0)); this.memoryUnit.set(row.memory?.unit ?? 'GB'); this.diskTotalValue.set(Number(row.diskCapacity?.total.value ?? 0)); this.diskTotalUnit.set(row.diskCapacity?.total.unit ?? 'GB'); this.partitions.set((row.diskCapacity?.partitions ?? []).map((p) => this.toDiskPartition(p)));
    this.customerGroups.set((row.customerIds ?? []).map((id) => this.groupForCustomer(id)));
    if (!this.customerGroups().length) this.customerGroups.set([this.emptyGroup()]);
    this.original.set(this.snapshot());
  }

  private groupForCustomer(id: number): CustomerGroup { const customer = this.customers().find((item) => Number(item.id) === id); if (!customer) return { key: ++this.key, provinceId: '', cityId: '', districtId: '', customerId: id }; const path = this.regionPath(customer.regionCode); return { key: ++this.key, ...path, customerId: id }; }
  private reResolveCustomerGroups(): void {
    const currentGroups = this.customerGroups();
    if (!currentGroups.length) return;
    // 重新解析每个客户组的地区信息
    const resolvedGroups = currentGroups.map((group) => {
      if (!group.customerId) return group;
      const customer = this.customers().find((item) => Number(item.id) === group.customerId);
      if (!customer) return group;
      const path = this.regionPath(customer.regionCode);
      return { ...group, ...path };
    });
    this.customerGroups.set(resolvedGroups);
    this.original.set(this.snapshot());
  }
  private regionPath(code: string): Pick<CustomerGroup, 'provinceId' | 'cityId' | 'districtId'> { const current = this.regions().find((item) => item.code === code); if (!current) return { provinceId: '', cityId: '', districtId: '' }; if (current.regionLevel === 1) return { provinceId: code, cityId: '', districtId: '' }; if (current.regionLevel === 2) return { provinceId: current.parentCode, cityId: code, districtId: '' }; const city = this.regions().find((item) => item.code === current.parentCode); return { provinceId: city?.parentCode ?? '', cityId: current.parentCode, districtId: code }; }
  private emptyGroup(): CustomerGroup { return { key: ++this.key, provinceId: '', cityId: '', districtId: '', customerId: null }; }
  customerOptions(index: number): CustomerRow[] { const group = this.customerGroups()[index]; const selectedRegion = group?.districtId || group?.cityId || group?.provinceId; const descendants = selectedRegion ? this.descendants(selectedRegion) : []; return this.customers().filter((item) => !selectedRegion || descendants.includes(item.regionCode)); }
  private descendants(code: string): string[] { const result = [code]; for (const region of this.regions()) if (result.includes(region.parentCode)) result.push(region.code); return result; }
  addCustomerGroup(): void { this.customerGroups.update((groups) => [...groups, this.emptyGroup()]); }
  removeCustomerGroup(index: number): void { this.customerGroups.update((groups) => groups.filter((_, i) => i !== index)); }
  onRegionChange(index: number, selection: RegionSelection): void { this.customerGroups.update((groups) => groups.map((group, i) => i === index ? { ...group, ...selection, customerId: null } : group)); }
  onCustomerChange(index: number, id: number | null): void { this.customerGroups.update((groups) => groups.map((group, i) => i === index ? { ...group, customerId: id } : group)); }
  addPartition(): void { this.partitions.update((items) => [...items, { mountPoint: '/', totalBytes: 0, usedBytes: 0, fsType: '' }]); }
  removePartition(index: number): void { this.partitions.update((items) => items.filter((_, i) => i !== index)); }
  updatePartition(event: { index: number; partition: DiskPartition }): void { this.partitions.update((items) => items.map((item, i) => i === event.index ? event.partition : item)); }
  onEdit(): void { this.isEditing.set(true); }
  onCancel(): void {
    this.pendingClose.set(false);
    if (!this.isEditing()) { this.closed.emit(); return; }
    if (this.snapshot() !== this.original()) { this.showUnsavedConfirm.set(true); return; }
    if (this.isNew()) { this.closed.emit(); return; }
    this.isEditing.set(false);
  }
  onCloseRequest(): void {
    if (this.isEditing() && this.snapshot() !== this.original()) { this.pendingClose.set(true); this.showUnsavedConfirm.set(true); return; }
    this.closed.emit();
  }
  discard(): void {
    this.showUnsavedConfirm.set(false);
    if (this.pendingClose()) { this.pendingClose.set(false); this.closed.emit(); return; }
    this.load(this.source());
  }
  onSave(): void {
    if (!this.isEditing()) return;
    const groups = this.customerGroups();
    if (!this.serverName().trim() || !this.ipAddress().trim() || !this.role() || !groups.length || groups.some((group) => !group.customerId)) { this.notification.warning('请检查服务器名称、IP 地址、角色和所属客户'); return; }
    const payload: Partial<ServerDetail> = { serverName: this.serverName().trim(), ipAddress: this.ipAddress().trim(), customerIds: groups.map((group) => group.customerId!).filter(Boolean), role: this.role(), status: this.status() || '0', usageNote: this.usageNote().trim(), processorModel: this.processorModel().trim() || undefined, memory: { value: this.memoryValue(), unit: this.memoryUnit() }, diskCapacity: { total: { value: this.diskTotalValue(), unit: this.diskTotalUnit() }, partitions: this.partitions().map((p) => this.fromDiskPartition(p)) }, version: this.version() };
    const row = this.source();
    this.saving.set(true); const request = this.isNew() ? this.api.create(payload) : this.api.update(String(row!.id), payload);
    request.then((result) => {
      if (this.isNew() && result && typeof result === 'object') {
        const created = result as ServerDetail;
        this.version.set(created.version);
        this.savedItem.set(created);
      } else if (!this.isNew() && typeof result === 'object' && result) {
        this.version.set(result.version);
        if (row) {
          this.savedItem.set({
            ...row,
            ...payload,
            version: this.version(),
          } as ServerDetail);
        }
      }
      this.original.set(this.snapshot());
      this.notification.success(this.isNew() ? '服务器创建成功' : '服务器信息已更新');
      this.saving.set(false);
      this.isEditing.set(false);
      this.saved.emit();
    }).catch((error: unknown) => { handleAsyncError(error, this.notification); this.saving.set(false); });
  }
  private snapshot(): string { return JSON.stringify({ serverName: this.serverName(), ipAddress: this.ipAddress(), status: this.status(), role: this.role(), usageNote: this.usageNote(), processorModel: this.processorModel(), memory: [this.memoryValue(), this.memoryUnit()], disk: [this.diskTotalValue(), this.diskTotalUnit(), this.partitions()], groups: this.customerGroups() }); }
  private toDiskPartition(partition: Partition): DiskPartition { return { mountPoint: partition.path, totalBytes: this.bytes(partition.totalSpace), usedBytes: this.bytes(partition.usedSpace), fsType: '' }; }
  private fromDiskPartition(partition: DiskPartition): Partition { return { id: 0, path: partition.mountPoint, usedSpace: this.unitValue(partition.usedBytes), totalSpace: this.unitValue(partition.totalBytes) }; }
  private bytes(value: UnitValue): number { return Number(value.value) * (value.unit === 'TB' ? 1024 ** 4 : 1024 ** 3); }
  private unitValue(bytes: number): UnitValue { return { value: bytes / 1024 ** 3, unit: 'GB' }; }
  toVal(event: Event): string { return (event.target as HTMLInputElement | HTMLTextAreaElement).value; }
  toString(val: unknown): string | null { return val != null ? String(val) : null; }
  toNumber(val: string | null): number | null { return val != null ? Number(val) : null; }
}
