import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ClrTextareaModule } from '@clr/angular/forms/textarea';
import { ClrModalModule } from '@clr/angular/modal';

import { SelectOption } from '../../shared/components/searchable-select.component';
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
  imports: [FormsModule, ClrInputModule, ClrSelectModule, ClrTextareaModule, ClrModalModule, RegionCascaderComponent, DiskCapacityFieldComponent, UnitSelectFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="detail-content">
      @if (missingHardware()) { <div class="alert alert-warning">该服务器尚未录入硬件信息</div> }
      @if (missingDisks()) { <div class="alert alert-warning">该服务器尚未录入磁盘分区信息</div> }
      <div class="form-grid">
        <h4>基础信息</h4>
        <clr-input-container><label>服务器名称 *</label><input clrInput [disabled]="!editing()" [value]="serverName()" (input)="serverName.set(toVal($event))" /></clr-input-container>
        <clr-input-container><label>IP 地址 *</label><input clrInput [disabled]="!editing()" [value]="ipAddress()" (input)="ipAddress.set(toVal($event))" /></clr-input-container>
        <clr-select-container><label>状态</label><select clrSelect [disabled]="!editing()" [value]="status()" (change)="status.set(toSelectVal($event))"><option value="">请选择</option>@for (item of statuses(); track item.codeValue) {<option [value]="item.codeValue">{{ item.codeLabel }}</option>}</select></clr-select-container>
        <clr-select-container><label>角色 *</label><select clrSelect [disabled]="!editing()" [value]="role()" (change)="role.set(toSelectVal($event))"><option value="">请选择</option>@for (item of roles(); track item.codeValue) {<option [value]="item.codeValue">{{ item.codeLabel }}</option>}</select></clr-select-container>
        <h4>所属客户</h4>
        @for (group of customerGroups(); track group.key; let i = $index) {
          <div class="customer-group">
            <app-region-cascader [regions]="regions()" [provinceId]="group.provinceId" [cityId]="group.cityId" [districtId]="group.districtId" [disabled]="!editing()" (regionChange)="onRegionChange(i, $event)" />
            <div class="customer-select">
              <clr-select-container>
                <label>客户 *</label>
                <select clrSelect [disabled]="!editing()" [value]="group.customerId ?? ''" (change)="onCustomerChange(i, toSelectNumVal($event))">
                  <option value="">请选择客户</option>
                  @for (opt of customerOptions(i); track opt.value) {
                    <option [value]="opt.value">{{ opt.label }}</option>
                  }
                </select>
              </clr-select-container>
            </div>
            @if (editing()) { <button type="button" class="btn btn-sm btn-link" (click)="removeCustomerGroup(i)">删除</button> }
          </div>
        }
        @if (editing()) { <button type="button" class="btn btn-sm btn-outline" (click)="addCustomerGroup()">追加更多客户</button> }
        <h4>配置与备注</h4>
        <clr-textarea-container class="full-width"><label>使用备注</label><textarea clrTextarea [disabled]="!editing()" [value]="usageNote()" (input)="usageNote.set(toVal($event))" rows="3"></textarea></clr-textarea-container>
        <h4>硬件信息</h4>
        <clr-input-container><label>处理器型号</label><input clrInput [disabled]="!editing()" [value]="processorModel()" (input)="processorModel.set(toVal($event))" /></clr-input-container>
        <app-unit-select-field [label]="'内存'" [value]="memoryValue()" [unit]="memoryUnit()" [isEditing]="editing()" (valueChange)="memoryValue.set($event)" (unitChange)="memoryUnit.set($event)" />
        <app-unit-select-field [label]="'磁盘总容量'" [value]="diskTotalValue()" [unit]="diskTotalUnit()" [isEditing]="editing()" (valueChange)="diskTotalValue.set($event)" (unitChange)="diskTotalUnit.set($event)" />
        <app-disk-capacity-field [partitions]="partitions()" [isEditing]="editing()" (addPartition)="addPartition()" (removePartition)="removePartition($event)" (updatePartition)="updatePartition($event)" />
      </div>
      @if (validationError()) { <div class="error-text">{{ validationError() }}</div> }
      @if (showUnsavedConfirm()) {
        <clr-modal [clrModalOpen]="showUnsavedConfirm()" [clrModalClosable]="false" (clrModalOpenChange)="showUnsavedConfirm.set($event)">
          <h3 class="modal-title">未保存的更改</h3>
          <div class="modal-body">当前有未保存的更改，确定要放弃吗？</div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline" (click)="showUnsavedConfirm.set(false)">继续编辑</button>
            <button type="button" class="btn btn-primary" (click)="discard()">放弃</button>
          </div>
        </clr-modal>
      }
    </div>
  `,
  styles: [`
    .detail-content { display: flex; flex-direction: column; gap: 1rem; padding: 1rem; }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem; }
    .form-grid h4, .full-width, app-disk-capacity-field { grid-column: 1 / -1; }
    .customer-group { grid-column: 1 / -1; display: flex; gap: .75rem; align-items: end; flex-wrap: wrap; }
    .customer-group app-region-cascader { flex: 1; min-width: 360px; }
    .customer-group .customer-select { flex: 1; min-width: 220px; }
    .error-text { color: var(--cds-alias-status-danger, #e62700); }
    @media (max-width: 600px) { .form-grid { grid-template-columns: 1fr; } }
  `]
})
export class ServerDetailContentComponent {
  readonly item = input.required<ServerDetail | null>();
  readonly saved = output<void>();
  readonly closed = output<void>();
  readonly saving = signal(false);
  readonly editing = signal(false);
  readonly showUnsavedConfirm = signal(false);
  readonly validationError = signal('');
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
  readonly isNew = computed(() => !this.item());
  readonly canEdit = inject(AuthService).hasPermission('server:update');
  readonly missingHardware = computed(() => !this.isNew() && this.item()?.hasHardware === false);
  readonly missingDisks = computed(() => !this.isNew() && this.item()?.hasDisks === false);
  private readonly api = inject(ServersApiService);
  private readonly customersApi = inject(CustomersApiService);
  private readonly sysCodeApi = inject(SysCodeApiService);
  private readonly notification = inject(NotificationService);
  private original = signal('');
  private key = 0;

  constructor() {
    this.editing.set(this.isNew());
    this.sysCodeApi.getByType('sys_status').then((items) => this.statuses.set(items));
    this.sysCodeApi.getByType('server_role').then((items) => this.roles.set(items));
    this.customersApi.fetchRegions().then((items) => this.regions.set(items.map((item) => ({ code: item.regionCode, name: item.regionName, parentCode: item.parentCode, regionLevel: item.regionLevel as 1 | 2 | 3 }))));
    this.customersApi.fetchAll(1, 3000, { regionName: '', customerName: '', contactPerson: '' }).then((result) => this.customers.set(result.data));
    effect(() => this.load(this.item()));
  }

  private load(row: ServerDetail | null): void {
    if (!row) {
      this.editing.set(true); this.customerGroups.set([this.emptyGroup()]); this.status.set('0'); this.original.set(''); return;
    }
    this.editing.set(false); this.serverName.set(row.serverName); this.ipAddress.set(row.ipAddress); this.status.set(row.status); this.role.set(row.role); this.usageNote.set(row.usageNote); this.processorModel.set(row.processorModel ?? ''); this.version.set(row.version);
    this.memoryValue.set(Number(row.memory?.value ?? 0)); this.memoryUnit.set(row.memory?.unit ?? 'GB'); this.diskTotalValue.set(Number(row.diskCapacity?.total.value ?? 0)); this.diskTotalUnit.set(row.diskCapacity?.total.unit ?? 'GB'); this.partitions.set((row.diskCapacity?.partitions ?? []).map(this.toDiskPartition));
    this.customerGroups.set((row.customerIds ?? []).map((id) => this.groupForCustomer(id)).filter((group): group is CustomerGroup => !!group));
    if (!this.customerGroups().length) this.customerGroups.set([this.emptyGroup()]);
    this.original.set(this.snapshot());
  }

  private groupForCustomer(id: number): CustomerGroup | null { const customer = this.customers().find((item) => Number(item.id) === id); if (!customer) return null; const path = this.regionPath(customer.regionCode); return { key: ++this.key, ...path, customerId: id }; }
  private regionPath(code: string): Pick<CustomerGroup, 'provinceId' | 'cityId' | 'districtId'> { const current = this.regions().find((item) => item.code === code); if (!current) return { provinceId: '', cityId: '', districtId: '' }; if (current.regionLevel === 1) return { provinceId: code, cityId: '', districtId: '' }; if (current.regionLevel === 2) return { provinceId: current.parentCode, cityId: code, districtId: '' }; const city = this.regions().find((item) => item.code === current.parentCode); return { provinceId: city?.parentCode ?? '', cityId: current.parentCode, districtId: code }; }
  private emptyGroup(): CustomerGroup { return { key: ++this.key, provinceId: '', cityId: '', districtId: '', customerId: null }; }
  customerOptions(index: number): SelectOption<number>[] { const group = this.customerGroups()[index]; const selectedRegion = group?.districtId || group?.cityId || group?.provinceId; const descendants = selectedRegion ? this.descendants(selectedRegion) : []; return this.customers().filter((item) => !selectedRegion || descendants.includes(item.regionCode)).map((item) => ({ value: Number(item.id), label: item.customerName })); }
  private descendants(code: string): string[] { const result = [code]; for (const region of this.regions()) if (result.includes(region.parentCode)) result.push(region.code); return result; }
  addCustomerGroup(): void { this.customerGroups.update((groups) => [...groups, this.emptyGroup()]); }
  removeCustomerGroup(index: number): void { this.customerGroups.update((groups) => groups.filter((_, i) => i !== index)); }
  onRegionChange(index: number, selection: RegionSelection): void { this.customerGroups.update((groups) => groups.map((group, i) => i === index ? { ...group, ...selection, customerId: null } : group)); }
  onCustomerChange(index: number, id: number | null): void { this.customerGroups.update((groups) => groups.map((group, i) => i === index ? { ...group, customerId: id } : group)); }
  toSelectNumVal(event: Event): number | null { const val = (event.target as HTMLSelectElement).value; return val ? Number(val) : null; }
  addPartition(): void { this.partitions.update((items) => [...items, { mountPoint: '/', totalBytes: 0, usedBytes: 0, fsType: '' }]); }
  removePartition(index: number): void { this.partitions.update((items) => items.filter((_, i) => i !== index)); }
  updatePartition(event: { index: number; partition: DiskPartition }): void { this.partitions.update((items) => items.map((item, i) => i === event.index ? event.partition : item)); }
  startEdit(): void { this.editing.set(true); }
  onCancel(): void { if (this.editing() && this.snapshot() !== this.original()) this.showUnsavedConfirm.set(true); else this.closed.emit(); }
  discard(): void { this.showUnsavedConfirm.set(false); this.load(this.item()); }
  onSave(): void {
    if (!this.editing()) return;
    this.validationError.set(''); const groups = this.customerGroups();
    if (!this.serverName().trim() || !this.ipAddress().trim() || !this.role() || !groups.length || groups.some((group) => !group.customerId)) { this.validationError.set('请检查服务器名称、IP 地址、角色和所属客户'); return; }
    const payload: Partial<ServerDetail> = { serverName: this.serverName().trim(), ipAddress: this.ipAddress().trim(), customerIds: groups.map((group) => group.customerId!).filter(Boolean), role: this.role(), status: this.status() || '0', usageNote: this.usageNote().trim(), processorModel: this.processorModel().trim() || undefined, memory: { value: this.memoryValue(), unit: this.memoryUnit() }, diskCapacity: { total: { value: this.diskTotalValue(), unit: this.diskTotalUnit() }, partitions: this.partitions().map(this.fromDiskPartition) }, version: this.version() };
    this.saving.set(true); const request = this.isNew() ? this.api.create(payload) : this.api.update(String(this.item()!.id), payload);
    request.then((result) => { if (!this.isNew() && typeof result === 'object' && result) this.version.set(result.version); this.notification.success(this.isNew() ? '服务器创建成功' : '服务器信息已更新'); this.saving.set(false); this.saved.emit(); }).catch((error: unknown) => { handleAsyncError(error, this.notification); this.saving.set(false); });
  }
  private snapshot(): string { return JSON.stringify({ serverName: this.serverName(), ipAddress: this.ipAddress(), status: this.status(), role: this.role(), usageNote: this.usageNote(), processorModel: this.processorModel(), memory: [this.memoryValue(), this.memoryUnit()], disk: [this.diskTotalValue(), this.diskTotalUnit(), this.partitions()], groups: this.customerGroups() }); }
  private toDiskPartition(partition: Partition): DiskPartition { return { mountPoint: partition.path, totalBytes: this.bytes(partition.totalSpace), usedBytes: this.bytes(partition.usedSpace), fsType: '' }; }
  private fromDiskPartition(partition: DiskPartition): Partition { return { id: 0, path: partition.mountPoint, usedSpace: this.unitValue(partition.usedBytes), totalSpace: this.unitValue(partition.totalBytes) }; }
  private bytes(value: UnitValue): number { return Number(value.value) * (value.unit === 'TB' ? 1024 ** 4 : 1024 ** 3); }
  private unitValue(bytes: number): UnitValue { return { value: bytes / 1024 ** 3, unit: 'GB' }; }
  toVal(event: Event): string { return (event.target as HTMLInputElement | HTMLTextAreaElement).value; }
  toSelectVal(event: Event): string { return (event.target as HTMLSelectElement).value; }
}
