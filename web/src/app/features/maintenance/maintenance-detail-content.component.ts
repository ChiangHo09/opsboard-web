import {
  Component,
  inject,
  input,
  output,
  signal,
  computed,
  effect,
  viewChild,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ClrTextareaModule } from '@clr/angular/forms/textarea';
import { ClrDatepickerModule } from '@clr/angular/forms/datepicker';
import { ClrFormsModule } from '@clr/angular/forms';
import { ClrIcon } from '@clr/angular/icon';
import { ClrModalModule } from '@clr/angular/modal';

import { RegionCascaderComponent, type RegionSelection } from '../../shared/components/region-cascader.component';
import type { Region as ClarityRegion } from '../../shared/components/region-cascader.component';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';
import { RichTextEditorComponent } from '../../shared/components/rich-text-editor.component';
import { SearchableComboboxComponent } from '../../shared/components/searchable-combobox.component';
import { UnsavedChangesModalComponent } from '../../shared/components/unsaved-changes-modal.component';
import { DETAIL_FORM_STYLES } from '../../shared/styles/detail-form-styles';
import {
  MaintenanceApiService,
  MaintenanceRow,
  MaintenanceTarget,
} from './maintenance-api.service';
import { SysCodeApiService } from '../settings/sys-code-api.service';
import { CustomersApiService, CustomerRow } from '../customers/customers-api.service';
import { ServersApiService, ServerRow } from '../servers/servers-api.service';
import { ProjectsApiService, ProjectRow } from '../projects/projects-api.service';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notify/notification.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { DetailFooterButton } from '../../shared/components/base-list-page.component';
import { TicketPrintHostComponent } from '../tickets/print/ticket-print-host.component';

interface TargetGroup {
  _key: number;
  provinceId: string;
  cityId: string;
  districtId: string;
  regionCode: string;
  customerId: string;
  customerName: string;
  regionName: string;
  serverIds: number[];
  projectIds: string[];
}

@Component({
  selector: 'app-maintenance-detail-content',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ClrInputModule,
    ClrSelectModule,
    ClrTextareaModule,
    ClrDatepickerModule,
    ClrFormsModule,
    ClrIcon,
    ClrModalModule,
    RegionCascaderComponent,
    CustomSelectComponent,
    RichTextEditorComponent,
    SearchableComboboxComponent,
    UnsavedChangesModalComponent,
    TicketPrintHostComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './maintenance-detail-content.component.html',
  styleUrl: './maintenance-detail-content.component.scss',
  styles: [DETAIL_FORM_STYLES],
})
export class MaintenanceDetailContentComponent {
  item = input.required<MaintenanceRow | null>();
  saved = output<void>();
  closed = output<void>();

  taskName = signal('');
  type = signal('');
  status = signal('');
  publicationTime = signal('');
  taskDetail = signal('');
  backupStartDate = signal('');
  backupEndDate = signal('');
  backupPath = signal('');
  version = signal<number | undefined>(undefined);

  targetGroups = signal<TargetGroup[]>([]);

  typeOptions = signal<{ codeValue: string; codeLabel: string }[]>([]);
  statusOptions = signal<{ codeValue: string; codeLabel: string }[]>([]);
  regions = signal<ClarityRegion[]>([]);
  allCustomers = signal<CustomerRow[]>([]);
  allServers = signal<ServerRow[]>([]);
  allProjects = signal<ProjectRow[]>([]);

  saving = signal(false);
  showConfirm = signal(false);
  showUnsavedConfirm = signal(false);
  private pendingClose = signal(false);

  private initialized = false;

  private api = inject(MaintenanceApiService);
  private sysCodeApi = inject(SysCodeApiService);
  private customersApi = inject(CustomersApiService);
  private serversApi = inject(ServersApiService);
  private projectsApi = inject(ProjectsApiService);
  private auth = inject(AuthService);
  private notification = inject(NotificationService);

  readonly showBackup = computed(() => this.type() === '备份');

  readonly savedItem = signal<MaintenanceRow | null>(null);
  readonly source = computed(() => this.savedItem() ?? this.item());
  readonly isNew = computed(() => !this.source());
  readonly isEditing = signal(true);
  readonly canEdit = computed(() => this.isNew() || this.auth.hasPermission('maintenance:update'));

  readonly printHost = viewChild(TicketPrintHostComponent);

  readonly secondaryButtons = computed<DetailFooterButton[]>(() => [
    {
      label: '打印工单',
      style: 'outline',
      visible: () => !this.isEditing() && !this.isNew(),
      onClick: () => this.onPrintTicket(),
    },
  ]);

  private originalTargetGroups = '';
  private baseline = signal<Record<string, string>>({});

  private keyCounter = 0;

  constructor() {
    effect(() => {
      const row = this.source();
      if (row && !this.initialized) {
        this.initialized = true;
        this.initData(row);
        this.isEditing.set(false);
      } else if (!row && !this.initialized) {
        this.initialized = true;
        this.isEditing.set(true);
        // Ensure options load for new items
        this.initData({} as MaintenanceRow);
      }
    });
  }

  private async initData(row: MaintenanceRow): Promise<void> {
    this.taskName.set(row.taskName || '');
    this.type.set(row.type || '');
    this.status.set(row.status || '');
    this.publicationTime.set(row.publicationTime || '');
    this.taskDetail.set(row.taskDetail || '');
    this.backupStartDate.set(row.backupStartDate || '');
    this.backupEndDate.set(row.backupEndDate || '');
    this.backupPath.set(row.backupPath || '');
    this.version.set(row.version);

    const [types, statuses, regions, customers, servers, projects] = await Promise.all([
      this.sysCodeApi.getByType('maintenance_type'),
      this.sysCodeApi.getByType('task_status'),
      this.customersApi.fetchRegions(),
      this.customersApi.fetchAll(1, 3000, { regionName: '', customerName: '', contactPerson: '' }).then(r => r.data),
      this.serversApi.fetchAll(1, 3000, { customerName: '', serverName: '', ip: '', role: '', status: '' }).then(r => r.data),
      this.projectsApi.fetchAll(1, 3000, { customerName: '', projectName: '', deploymentType: '' }).then(r => r.data),
    ]);

    this.typeOptions.set(types.map(t => ({ codeValue: t.codeValue, codeLabel: t.codeLabel })));
    this.statusOptions.set(statuses.map(t => ({ codeValue: t.codeValue, codeLabel: t.codeLabel })));
    this.regions.set(regions.map(r => ({
      code: r.regionCode,
      name: r.regionName,
      parentCode: r.parentCode,
      regionLevel: r.regionLevel as 1 | 2 | 3,
    })));
    this.allCustomers.set(customers);
    this.allServers.set(servers);
    this.allProjects.set(projects);

    if (!this.type()) {
      const first = types[0];
      if (first) this.type.set(first.codeValue);
    }
    if (!this.status()) {
      const pending = statuses.find(s => s.codeLabel === '挂起' || s.codeValue === '挂起') || statuses[0];
      if (pending) this.status.set(pending.codeValue);
    }

    this.buildTargetGroups(row.targets || [], customers);
    this.originalTargetGroups = this.targetGroupsSnapshot();
    this.baseline.set(this.stringSnapshot());
  }

  private stringSnapshot(): Record<string, string> {
    return {
      taskName: this.taskName(),
      type: this.type(),
      status: this.status(),
      publicationTime: this.formatDate(this.publicationTime()),
      taskDetail: this.taskDetail(),
      backupStartDate: this.formatDate(this.backupStartDate()),
      backupEndDate: this.formatDate(this.backupEndDate()),
      backupPath: this.backupPath(),
    };
  }

  private buildTargetGroups(targets: MaintenanceTarget[], customers: CustomerRow[]): void {
    if (!targets || targets.length === 0) {
      this.targetGroups.set([this.createEmptyGroup()]);
      return;
    }

    const customerIds = new Set<string>();
    const serverIds: number[] = [];
    const projectIds: string[] = [];

    targets.forEach(t => {
      if (t.targetType === 'SERVER') serverIds.push(Number(t.targetId));
      else if (t.targetType === 'PROJECT') projectIds.push(t.targetId);
      else if (t.targetType === 'CUSTOMER') customerIds.add(t.targetId);
    });

    const groupedByCustomer = new Map<string, { servers: number[]; projects: string[] }>();

    serverIds.forEach(sid => {
      const server = this.allServers().find(s => Number(s.id) === sid);
      if (server) {
        const cid = String(server.customerId);
        if (!groupedByCustomer.has(cid)) groupedByCustomer.set(cid, { servers: [], projects: [] });
        groupedByCustomer.get(cid)!.servers.push(sid);
      }
    });

    projectIds.forEach(pid => {
      const project = this.allProjects().find(p => String(p.id) === pid);
      if (project) {
        const cid = String(project.customerId);
        if (!groupedByCustomer.has(cid)) groupedByCustomer.set(cid, { servers: [], projects: [] });
        groupedByCustomer.get(cid)!.projects.push(pid);
      }
    });

    customerIds.forEach(cid => {
      if (!groupedByCustomer.has(cid)) groupedByCustomer.set(cid, { servers: [], projects: [] });
    });

    const groups: TargetGroup[] = [];
    groupedByCustomer.forEach((data, cid) => {
      const customer = customers.find(c => String(c.id) === cid);
      if (!customer) return;

      let provinceId = '';
      let cityId = '';
      let districtId = '';
      if (customer.regionCode) {
        const regionPath = this.getRegionPath(customer.regionCode);
        provinceId = regionPath.provinceId;
        cityId = regionPath.cityId;
        districtId = regionPath.districtId;
      }

      groups.push({
        _key: this.keyCounter++,
        provinceId,
        cityId,
        districtId,
        regionCode: customer.regionCode || '',
        customerId: cid,
        customerName: customer.customerName,
        regionName: this.getRegionPathName(provinceId, cityId, districtId),
        serverIds: data.servers,
        projectIds: data.projects,
      });
    });

    if (groups.length === 0) {
      groups.push(this.createEmptyGroup());
    }

    this.targetGroups.set(groups);
  }

  private getRegionPath(regionCode: string): { provinceId: string; cityId: string; districtId: string } {
    const current = this.regions().find(r => r.code === regionCode);
    if (!current) return { provinceId: '', cityId: '', districtId: '' };

    if (current.regionLevel === 1) {
      return { provinceId: current.code, cityId: '', districtId: '' };
    } else if (current.regionLevel === 2) {
      return { provinceId: current.parentCode || '', cityId: current.code, districtId: '' };
    } else if (current.regionLevel === 3) {
      const parent = this.regions().find(r => r.code === current.parentCode);
      return {
        provinceId: parent?.parentCode || '',
        cityId: parent?.code || '',
        districtId: current.code,
      };
    }
    return { provinceId: '', cityId: '', districtId: '' };
  }

  private createEmptyGroup(): TargetGroup {
    return {
      _key: this.keyCounter++,
      provinceId: '',
      cityId: '',
      districtId: '',
      regionCode: '',
      customerId: '',
      customerName: '',
      regionName: '',
      serverIds: [],
      projectIds: [],
    };
  }

  
  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    return dateStr.replace(/\//g, '-').split(' ')[0].split('T')[0];
  }

  private formatDateToIso(d: Date | null): string {
    if (!d || isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  onBackupStartDateChange(date: Date | null): void {
    this.backupStartDate.set(this.formatDateToIso(date));
  }

  onBackupEndDateChange(date: Date | null): void {
    this.backupEndDate.set(this.formatDateToIso(date));
  }

  toVal(e: Event): string {
    return (e.target as HTMLInputElement | HTMLSelectElement).value;
  }

  onRegionChange(index: number, sel: RegionSelection): void {
    this.targetGroups.update(groups => {
      const g = { ...groups[index] };
      g.provinceId = sel.provinceId;
      g.cityId = sel.cityId;
      g.districtId = sel.districtId;
      g.regionCode = sel.districtId || sel.cityId || sel.provinceId;
      g.regionName = this.getRegionPathName(sel.provinceId, sel.cityId, sel.districtId);
      
      // Clear customer and subsequent selections when region changes
      g.customerId = '';
      g.customerName = '';
      g.serverIds = [];
      g.projectIds = [];
      
      const next = [...groups];
      next[index] = g;
      return next;
    });
  }

  addTargetGroup(): void {
    this.targetGroups.update(groups => [...groups, this.createEmptyGroup()]);
  }

  removeTargetGroup(index: number): void {
    this.targetGroups.update(groups => groups.filter((_, i) => i !== index));
  }

  onCustomerSelect(index: number, id: string | null): void {
    this.targetGroups.update(groups => {
      const g = { ...groups[index] };
      if (id) {
        const customer = this.allCustomers().find(c => String(c.id) === id);
        g.customerId = id;
        g.customerName = customer?.customerName || '';
        if (customer?.regionCode) {
          const path = this.getRegionPath(customer.regionCode);
          g.provinceId = path.provinceId;
          g.cityId = path.cityId;
          g.districtId = path.districtId;
          g.regionCode = customer.regionCode;
          g.regionName = this.getRegionPathName(path.provinceId, path.cityId, path.districtId);
        }
      } else {
        g.customerId = '';
        g.customerName = '';
        g.regionName = '';
      }
      g.serverIds = [];
      g.projectIds = [];
      const next = [...groups];
      next[index] = g;
      return next;
    });
  }

  onServerSelect(index: number, values: string[]): void {
    this.targetGroups.update(groups => {
      const g = { ...groups[index] };
      g.serverIds = values.map(Number);
      const next = [...groups];
      next[index] = g;
      return next;
    });
  }

  onProjectSelect(index: number, values: string[]): void {
    this.targetGroups.update(groups => {
      const g = { ...groups[index] };
      g.projectIds = values;
      const next = [...groups];
      next[index] = g;
      return next;
    });
  }

  getCustomersForGroup(group: TargetGroup): CustomerRow[] {
    const activeRegionCode = group.districtId || group.cityId || group.provinceId;
    if (!activeRegionCode) return this.allCustomers();

    const descendantCodes = this.getDescendantRegionIds(activeRegionCode);
    return this.allCustomers().filter(c => descendantCodes.includes(c.regionCode));
  }

  private getDescendantRegionIds(selectedCode: string): string[] {
    if (!selectedCode) return [];
    const result = [selectedCode];
    const findChildren = (pCode: string) => {
      this.regions().forEach(r => {
        if (r.parentCode === pCode) {
          result.push(r.code);
          findChildren(r.code);
        }
      });
    };
    findChildren(selectedCode);
    return result;
  }

  getServersForGroup(group: TargetGroup): ServerRow[] {
    if (!group.customerId) return [];
    return this.allServers().filter(s => String(s.customerId) === group.customerId);
  }

  getRegionName(group: TargetGroup): string {
    if (group.regionName) return group.regionName;
    return this.getRegionPathName(group.provinceId, group.cityId, group.districtId);
  }

  private getRegionPathName(provinceId: string, cityId: string, districtId: string): string {
    const parts: string[] = [];
    if (provinceId) {
      const province = this.regions().find(r => r.code === provinceId);
      if (province) parts.push(province.name);
    }
    if (cityId) {
      const city = this.regions().find(r => r.code === cityId);
      if (city) parts.push(city.name);
    }
    if (districtId) {
      const district = this.regions().find(r => r.code === districtId);
      if (district) parts.push(district.name);
    }
    return parts.join(' ') || '-';
  }

  stringifyIds(ids: number[]): string[] {
    return ids.map(id => String(id));
  }

  getProjectsForGroup(group: TargetGroup): ProjectRow[] {
    if (!group.customerId) return [];
    return this.allProjects().filter(p => String(p.customerId) === group.customerId);
  }

  private buildTargets(): MaintenanceTarget[] {
    const type = this.type();
    const results: MaintenanceTarget[] = [];

    this.targetGroups().forEach(g => {
      if (type === '巡检' && g.serverIds.length > 0) {
        g.serverIds.forEach(sid => {
          const server = this.allServers().find(s => Number(s.id) === sid);
          results.push({
            targetType: 'SERVER',
            targetId: String(sid),
            targetName: server?.serverName || `Server ${sid}`,
          });
        });
      } else if (type === '备份' && g.projectIds.length > 0) {
        g.projectIds.forEach(pid => {
          const project = this.allProjects().find(p => String(p.id) === pid);
          results.push({
            targetType: 'PROJECT',
            targetId: pid,
            targetName: project?.projectName || `Project ${pid}`,
          });
        });
      } else if (g.customerId) {
        results.push({
          targetType: 'CUSTOMER',
          targetId: g.customerId,
          targetName: g.customerName || `Customer ${g.customerId}`,
        });
      }
    });

    return results;
  }

  onEdit() {
    if (this.canEdit()) this.isEditing.set(true);
  }

  onPrintTicket(): void {
    const row = this.item();
    if (row?.id) {
      void this.printHost()?.print(`M${row.id}`);
    }
  }

  onCancel() {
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

  private hasChanges(): boolean {
    const current = this.stringSnapshot();
    const base = this.baseline();
    if (
      current['taskName'] !== (base['taskName'] ?? '') ||
      current['type'] !== (base['type'] ?? '') ||
      current['status'] !== (base['status'] ?? '') ||
      current['publicationTime'] !== (base['publicationTime'] ?? '') ||
      current['taskDetail'] !== (base['taskDetail'] ?? '') ||
      current['backupStartDate'] !== (base['backupStartDate'] ?? '') ||
      current['backupEndDate'] !== (base['backupEndDate'] ?? '') ||
      current['backupPath'] !== (base['backupPath'] ?? '')
    ) {
      return true;
    }
    return this.targetGroupsSnapshot() !== this.originalTargetGroups;
  }

  private targetGroupsSnapshot(): string {
    return JSON.stringify(this.targetGroups().map(g => ({
      customerId: g.customerId,
      serverIds: g.serverIds,
      projectIds: g.projectIds,
      provinceId: g.provinceId,
      cityId: g.cityId,
      districtId: g.districtId,
    })));
  }

  onCloseRequest() {
    if (this.isEditing() && this.hasChanges()) {
      this.pendingClose.set(true);
      this.showUnsavedConfirm.set(true);
      return;
    }
    this.closed.emit();
  }

  confirmDiscard() {
    this.showUnsavedConfirm.set(false);
    if (this.pendingClose()) {
      this.pendingClose.set(false);
      this.closed.emit();
      return;
    }
    const row = this.source();
    if (row) {
      this.initData(row);
      this.isEditing.set(false);
    } else {
      this.closed.emit();
    }
  }

  onSave() {
    if (!this.taskName() || !this.type() || !this.publicationTime()) {
      this.notification.error('请填写所有必填项');
      return;
    }
    const groups = this.targetGroups();
    if (groups.length === 0) {
      this.notification.error('请至少添加一个涉及对象');
      return;
    }
    const hasInvalid = groups.some(g => {
      const baseMissing = !g.provinceId || !g.customerId;
      if (this.type() === '巡检') return baseMissing || g.serverIds.length === 0;
      if (this.type() === '备份') return baseMissing || g.projectIds.length === 0;
      return baseMissing;
    });
    if (hasInvalid) {
      this.notification.error('请完善涉及对象的必填项（区域、客户、服务器/项目）');
      return;
    }
    if (this.showBackup() && (!this.backupStartDate() || !this.backupEndDate() || !this.backupPath())) {
      this.notification.error('备份类型下请填写完整备份信息');
      return;
    }
    this.showConfirm.set(true);
  }

  onConfirmSave() {
    this.showConfirm.set(false);
    this.saving.set(true);

    const payload: Partial<MaintenanceRow> = {
      taskName: this.taskName(),
      type: this.type(),
      status: this.status(),
      publicationTime: this.publicationTime(),
      taskDetail: this.taskDetail(),
      targets: this.buildTargets(),
      version: this.version(),
    };
    if (this.showBackup()) {
      payload.backupStartDate = this.backupStartDate();
      payload.backupEndDate = this.backupEndDate();
      payload.backupPath = this.backupPath();
    }

    const row = this.source();
    const promise = row?.id
      ? this.api.update(row.id, payload)
      : this.api.create(payload);

    promise
      .then((result) => {
        this.saving.set(false);
        if (this.isNew() && result) {
          const created = result as MaintenanceRow;
          this.version.set(created.version);
          this.savedItem.set(created);
        } else {
          const res = result as { version?: number };
          if (res?.version !== undefined) {
            this.version.set(res.version);
          }
          if (row) {
            const updatedRow: MaintenanceRow = {
              ...row,
              taskName: this.taskName(),
              type: this.type(),
              status: this.status(),
              publicationTime: this.publicationTime(),
              taskDetail: this.taskDetail(),
              targets: payload.targets,
              backupStartDate: payload.backupStartDate,
              backupEndDate: payload.backupEndDate,
              backupPath: payload.backupPath,
              version: this.version(),
            };
            this.savedItem.set(updatedRow);
          }
        }
        this.originalTargetGroups = this.targetGroupsSnapshot();
        this.baseline.set(this.stringSnapshot());
        this.isEditing.set(false);
        this.saved.emit();
      })
      .catch((err: unknown) => {
        this.saving.set(false);
        handleAsyncError(err, this.notification);
      });
  }

  onCancelConfirm() {
    this.showConfirm.set(false);
  }

  onClose() {
    this.onCancel();
  }
}
