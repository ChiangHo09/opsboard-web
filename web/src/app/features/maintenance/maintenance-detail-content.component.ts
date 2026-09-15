import {
  Component,
  inject,
  input,
  output,
  signal,
  computed,
  effect,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ClrTextareaModule } from '@clr/angular/forms/textarea';
import { ClarityModule } from '@clr/angular';
import { ClrModalModule } from '@clr/angular/modal';

import { RegionCascaderComponent, type RegionSelection } from '../../shared/components/region-cascader.component';
import type { Region as ClarityRegion } from '../../shared/components/region-cascader.component';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';
import { RichTextEditorComponent } from '../../shared/components/rich-text-editor.component';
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
  customerSearch: string;
  serverSearch: string;
  projectSearch: string;
  customerDropdownOpen?: boolean;
  serverDropdownOpen?: boolean;
  projectDropdownOpen?: boolean;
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
    ClarityModule,
    ClrModalModule,
    RegionCascaderComponent,
    CustomSelectComponent,
    RichTextEditorComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './maintenance-detail-content.component.html',
  styleUrl: './maintenance-detail-content.component.scss',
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

  private initialized = false;

  private api = inject(MaintenanceApiService);
  private sysCodeApi = inject(SysCodeApiService);
  private customersApi = inject(CustomersApiService);
  private serversApi = inject(ServersApiService);
  private projectsApi = inject(ProjectsApiService);
  private auth = inject(AuthService);
  private notification = inject(NotificationService);

  readonly showBackup = computed(() => this.type() === '备份');

  readonly isNew = computed(() => !this.item());
  readonly isEditing = signal(true);
  readonly canEdit = computed(() => this.isNew() || this.auth.hasPermission('maintenance:update'));

  private originalRow = signal<MaintenanceRow | null>(null);

  private keyCounter = 0;

  constructor() {
    effect(() => {
      const row = this.item();
      if (row && !this.initialized) {
        this.initialized = true;
        this.originalRow.set(row);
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
        customerSearch: customer.customerName,
        serverSearch: '',
        projectSearch: '',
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
      customerSearch: '',
      serverSearch: '',
      projectSearch: '',
    };
  }

  
  openDropdown(index: number, type: 'customer' | 'server' | 'project'): void {
    if (!this.isEditing()) return;
    this.targetGroups.update(groups => {
      const next = [...groups];
      if (type === 'customer') next[index].customerDropdownOpen = true;
      if (type === 'server') next[index].serverDropdownOpen = true;
      if (type === 'project') next[index].projectDropdownOpen = true;
      return next;
    });
  }

  closeDropdown(index: number, type: 'customer' | 'server' | 'project'): void {
    setTimeout(() => {
      this.targetGroups.update(groups => {
        const next = [...groups];
        if (type === 'customer') {
          next[index].customerDropdownOpen = false;
        }
        if (type === 'server') {
          next[index].serverDropdownOpen = false;
          next[index].serverSearch = '';
        }
        if (type === 'project') {
          next[index].projectDropdownOpen = false;
          next[index].projectSearch = '';
        }
        return next;
      });
    }, 150);
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    return dateStr.replace(/\//g, '-').split(' ')[0].split('T')[0];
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
      g.customerSearch = '';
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

  getCustomersForGroup(group: TargetGroup): CustomerRow[] {
    const activeRegionCode = group.districtId || group.cityId || group.provinceId;
    if (!activeRegionCode) return this.allCustomers();

    const descendantCodes = this.getDescendantRegionIds(activeRegionCode);
    const filtered = this.allCustomers().filter(c => descendantCodes.includes(c.regionCode));
    console.log('[DEBUG] activeRegionCode:', activeRegionCode);
    console.log('[DEBUG] descendantCodes:', descendantCodes);
    console.log('[DEBUG] allCustomers count:', this.allCustomers().length);
    console.log('[DEBUG] filtered customers count:', filtered.length);
    return filtered;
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

  selectCustomer(index: number, customer: CustomerRow): void {
    this.targetGroups.update(groups => {
      const g = { ...groups[index] };
      g.customerId = String(customer.id);
      g.customerName = customer.customerName;
      g.customerSearch = customer.customerName;
      g.serverIds = [];
      g.projectIds = [];
      if (customer.regionCode) {
        const path = this.getRegionPath(customer.regionCode);
        g.provinceId = path.provinceId;
        g.cityId = path.cityId;
        g.districtId = path.districtId;
        g.regionCode = customer.regionCode;
        g.regionName = this.getRegionPathName(path.provinceId, path.cityId, path.districtId);
      }
      const next = [...groups];
      next[index] = g;
      return next;
    });
  }

  getCustomerDropdown(group: TargetGroup): CustomerRow[] {
    const q = group.customerSearch.toLowerCase();
    const list = this.getCustomersForGroup(group);
    if (!q) return list;
    return list.filter(c => c.customerName.toLowerCase().includes(q));
  }

  onCustomerSearchInput(index: number, e: Event): void {
    const val = this.toVal(e);
    this.targetGroups.update(groups => {
      const g = { ...groups[index] };
      g.customerSearch = val;
      g.customerId = '';
      g.customerName = '';
      g.serverIds = [];
      g.projectIds = [];
      const next = [...groups];
      next[index] = g;
      return next;
    });
  }

  onCustomerClear(index: number): void {
    this.targetGroups.update(groups => {
      const g = { ...groups[index] };
      g.customerSearch = '';
      g.customerId = '';
      g.customerName = '';
      g.regionName = '';
      g.serverIds = [];
      g.projectIds = [];
      const next = [...groups];
      next[index] = g;
      return next;
    });
  }

  getServersForGroup(group: TargetGroup): ServerRow[] {
    if (!group.customerId) return [];
    const q = group.serverSearch.toLowerCase();
    const list = this.allServers().filter(s => String(s.customerId) === group.customerId);
    if (!q) return list;
    return list.filter(s => s.serverName.toLowerCase().includes(q) || s.ip.toLowerCase().includes(q));
  }

  toggleServer(index: number, server: ServerRow): void {
    this.targetGroups.update(groups => {
      const g = { ...groups[index] };
      const sid = Number(server.id);
      if (g.serverIds.includes(sid)) {
        g.serverIds = g.serverIds.filter(id => id !== sid);
      } else {
        g.serverIds = [...g.serverIds, sid];
      }
      const next = [...groups];
      next[index] = g;
      return next;
    });
  }

  isServerSelected(group: TargetGroup, server: ServerRow): boolean {
    return group.serverIds.includes(Number(server.id));
  }

  getServerLabel(group: TargetGroup): string {
    if (group.serverIds.length === 0) return '';
    return this.allServers()
      .filter(s => group.serverIds.includes(Number(s.id)))
      .map(s => s.serverName)
      .join(', ');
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

  getServerLabelById(sid: number): string {
    const server = this.allServers().find(s => Number(s.id) === sid);
    return server ? `${server.serverName} (${server.ip})` : String(sid);
  }

  getProjectsForGroup(group: TargetGroup): ProjectRow[] {
    if (!group.customerId) return [];
    const q = group.projectSearch.toLowerCase();
    const list = this.allProjects().filter(p => String(p.customerId) === group.customerId);
    if (!q) return list;
    return list.filter(p => p.projectName.toLowerCase().includes(q));
  }

  toggleProject(index: number, project: ProjectRow): void {
    this.targetGroups.update(groups => {
      const g = { ...groups[index] };
      const pid = String(project.id);
      if (g.projectIds.includes(pid)) {
        g.projectIds = g.projectIds.filter(id => id !== pid);
      } else {
        g.projectIds = [...g.projectIds, pid];
      }
      const next = [...groups];
      next[index] = g;
      return next;
    });
  }

  isProjectSelected(group: TargetGroup, project: ProjectRow): boolean {
    return group.projectIds.includes(String(project.id));
  }

  getProjectLabel(group: TargetGroup): string {
    if (group.projectIds.length === 0) return '';
    return this.allProjects()
      .filter(p => group.projectIds.includes(String(p.id)))
      .map(p => p.projectName)
      .join(', ');
  }

  getProjectLabelById(pid: string): string {
    const project = this.allProjects().find(p => String(p.id) === pid);
    return project?.projectName || pid;
  }

  onServerSearchInput(index: number, e: Event): void {
    const val = this.toVal(e);
    this.targetGroups.update(groups => {
      const g = { ...groups[index] };
      g.serverSearch = val;
      const next = [...groups];
      next[index] = g;
      return next;
    });
  }

  onProjectSearchInput(index: number, e: Event): void {
    const val = this.toVal(e);
    this.targetGroups.update(groups => {
      const g = { ...groups[index] };
      g.projectSearch = val;
      const next = [...groups];
      next[index] = g;
      return next;
    });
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

  onCancel() {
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
    const orig = this.originalRow();
    if (!orig) return true; // new
    if (
      this.taskName() !== (orig.taskName || '') ||
      this.type() !== (orig.type || '') ||
      this.status() !== (orig.status || '') ||
      this.publicationTime() !== (orig.publicationTime || '') ||
      this.taskDetail() !== (orig.taskDetail || '') ||
      this.backupStartDate() !== (orig.backupStartDate || '') ||
      this.backupEndDate() !== (orig.backupEndDate || '') ||
      this.backupPath() !== (orig.backupPath || '')
    ) {
      return true;
    }
    // Deep comparison of targets is complex, simply return true if we changed something
    return true; // Simple approach for now
  }

  confirmDiscard() {
    this.showUnsavedConfirm.set(false);
    const row = this.item();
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

    const row = this.item();
    const promise = row?.id
      ? this.api.update(row.id, payload)
      : this.api.create(payload);

    promise
      .then(() => {
        this.saving.set(false);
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
