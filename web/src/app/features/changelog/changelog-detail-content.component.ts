import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';
import { ClrModalModule } from '@clr/angular/modal';
import { NotificationService } from '../../core/notify/notification.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { ChangelogApiService, ChangelogRow } from './changelog-api.service';
import { CustomersApiService, CustomerRow } from '../customers/customers-api.service';
import { ProjectsApiService, ProjectRow } from '../projects/projects-api.service';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';
import { RichTextEditorComponent } from '../../shared/components/rich-text-editor.component';
import { SearchableComboboxComponent } from '../../shared/components/searchable-combobox.component';
import { UnsavedChangesModalComponent } from '../../shared/components/unsaved-changes-modal.component';
import { DetailFooterButton } from '../../shared/components/base-list-page.component';
import { TicketPrintHostComponent } from '../tickets/print/ticket-print-host.component';
import { RegionCascaderComponent, type RegionSelection } from '../../shared/components/region-cascader.component';
import type { Region as ClarityRegion } from '../../shared/components/region-cascader.component';
import { DETAIL_FORM_STYLES } from '../../shared/styles/detail-form-styles';

interface RegionPath {
  provinceId: string;
  cityId: string;
  districtId: string;
}

@Component({
  selector: 'app-changelog-detail-content',
  standalone: true,
  imports: [
    CommonModule,
    ClrInputModule,
    ClrFormsModule,
    ClrModalModule,
    CustomSelectComponent,
    RichTextEditorComponent,
    SearchableComboboxComponent,
    UnsavedChangesModalComponent,
    TicketPrintHostComponent,
    RegionCascaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    DETAIL_FORM_STYLES,
    `
      @use 'styles/responsive' as r;

      .form-grid {
        grid-template-rows: auto auto auto minmax(0, 1fr);
        flex: 1;
        min-height: 0;
      }
      .form-grid.readonly {
        grid-template-rows: auto auto minmax(0, 1fr);
      }
      @include r.form-single-col {
        .form-grid {
          grid-template-rows: auto auto auto auto minmax(0, 1fr);
        }
        .form-grid.readonly {
          grid-template-rows: auto auto auto minmax(0, 1fr);
        }
      }
      ::ng-deep .form-grid .clr-form-control,
      .custom-field {
        margin-top: 0 !important;
      }
      .region-collapse-wrapper {
        grid-column: 1 / -1;
        max-height: 120px;
        opacity: 1;
        overflow: hidden;
        transition: max-height 0.3s ease, opacity 0.3s ease;
        width: 100%;
        &.hidden {
          max-height: 0;
          opacity: 0;
          pointer-events: none;
          display: none;
        }
      }
      .cascader-inner-content {
        width: 100%;
      }
    `,
  ],
  template: `
    <form clrForm clrLayout="vertical" class="detail-content" (ngSubmit)="$event.preventDefault()">
      <div class="form-grid" [class.readonly]="!isEditing()">
        <div class="region-collapse-wrapper" [class.hidden]="!isEditing()">
          <div class="cascader-inner-content">
            <app-region-cascader
              [regions]="regions()"
              [provinceId]="regionPath().provinceId"
              [cityId]="regionPath().cityId"
              [districtId]="regionPath().districtId"
              [disabled]="regionsLoading() || !isEditing()"
              (regionChange)="onRegionChange($event)"
            />
          </div>
        </div>

        <app-searchable-combobox
          [items]="filteredCustomers()"
          [value]="customerId()"
          (valueChange)="onCustomerChange($event)"
          labelKey="customerName"
          valueKey="id"
          label="客户名称"
          [required]="true"
          [disabled]="!isEditing()"
          placeholder="搜索客户..."
        />

        <app-searchable-combobox
          [items]="projects()"
          [value]="projectId()"
          (valueChange)="onProjectChange($event)"
          labelKey="projectName"
          valueKey="id"
          label="项目名称"
          [required]="true"
          [disabled]="!isEditing() || !customerId()"
          [placeholder]="!customerId() ? '请先选择客户' : '搜索项目...'"
        />

        <div class="three-col-row">
          <div class="clr-form-control custom-field">
            <label class="clr-control-label">更新类型 *</label>
            <div class="clr-control-container">
              <app-custom-select
                [options]="updateTypes()"
                valueKey="codeValue"
                labelKey="codeLabel"
                [value]="updateType()"
                (valueChange)="updateType.set($event)"
                [disabled]="!isEditing()"
                placeholder="请选择"
              ></app-custom-select>
            </div>
          </div>

          <clr-input-container>
            <label>发布时间 *</label>
            <input
              clrInput
              type="date"
              [disabled]="!isEditing()"
              [value]="formatDate(updateTime())"
              (input)="updateTime.set(toVal($event))"
            />
          </clr-input-container>

          <div class="clr-form-control custom-field">
            <label class="clr-control-label">状态</label>
            <div class="clr-control-container">
              <app-custom-select
                [options]="taskStatuses()"
                valueKey="codeValue"
                labelKey="codeLabel"
                [value]="status()"
                (valueChange)="status.set($event)"
                [disabled]="!isEditing()"
                placeholder="请选择"
              ></app-custom-select>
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
              placeholder="请输入更新内容"
            ></app-rich-text-editor>
          </div>
        </div>
      </div>
    </form>

    <app-unsaved-changes-modal
      [open]="showUnsavedConfirm()"
      (openChange)="showUnsavedConfirm.set($event)"
      (continueEditing)="showUnsavedConfirm.set(false)"
      (discard)="confirmDiscard()"
    />
    <app-ticket-print-host />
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

  readonly saving = signal(false);
  readonly showUnsavedConfirm = signal(false);
  private readonly pendingClose = signal(false);
  readonly customerName = signal('');
  readonly customerId = signal('');
  readonly projectName = signal('');
  readonly projectId = signal('');
  readonly updateType = signal('');
  readonly updateTime = signal('');
  readonly status = signal('');
  readonly updateContent = signal('');
  readonly version = signal<number | undefined>(undefined);

  readonly customers = signal<CustomerRow[]>([]);
  readonly projects = signal<ProjectRow[]>([]);
  readonly updateTypes = signal<SysCodeRow[]>([]);
  readonly taskStatuses = signal<SysCodeRow[]>([]);
  readonly regions = signal<ClarityRegion[]>([]);
  readonly regionsLoading = signal(false);
  readonly regionPath = signal<RegionPath>({ provinceId: '', cityId: '', districtId: '' });

  private readonly original = signal<Record<string, string>>({});
  readonly savedItem = signal<ChangelogRow | null>(null);
  readonly source = computed(() => this.savedItem() ?? this.item() ?? null);
  readonly isNew = computed(() => !this.source());
  readonly isEditing = signal(true);
  readonly canEdit = computed(() => this.isNew() || true);

  readonly printHost = viewChild(TicketPrintHostComponent);

  readonly secondaryButtons = computed<DetailFooterButton[]>(() => [
    {
      label: '打印工单',
      style: 'outline',
      visible: () => !this.isEditing() && !this.isNew(),
      onClick: () => this.onPrintTicket(),
    },
  ]);

  readonly filteredCustomers = computed(() => {
    const list = this.customers();
    const path = this.regionPath();
    const selectedRegionCode = path.districtId || path.cityId || path.provinceId;
    if (!selectedRegionCode) return list;
    return list.filter((c) => {
      if (!c.regionCode) return true;
      return c.regionCode.startsWith(selectedRegionCode.substring(0, 2));
    });
  });

  readonly updateTypeLabel = computed(() => this.updateTypes().find((t) => t.codeValue === this.updateType())?.codeLabel ?? this.updateType());
  readonly statusLabel = computed(() => this.taskStatuses().find((s) => s.codeValue === this.status())?.codeLabel ?? this.status());

  private hasChanges = computed(() => {
    const o = this.original();
    return this.customerId() !== (o['customerId'] ?? '') ||
      this.customerName() !== (o['customerName'] ?? '') ||
      this.projectId() !== (o['projectId'] ?? '') ||
      this.projectName() !== (o['projectName'] ?? '') ||
      this.updateType() !== (o['updateType'] ?? '') ||
      this.status() !== (o['status'] ?? '') ||
      this.updateTime() !== (o['updateTime'] ?? '') ||
      this.updateContent() !== (o['updateContent'] ?? '');
  });

  constructor() {
    effect(() => {
      const row = this.source();
      this.isEditing.set(!row);
      if (row) {
        this.customerId.set(String(row.customerId || ''));
        this.customerName.set(row.customerName || '');
        this.projectId.set(String(row.projectId || ''));
        this.projectName.set(row.projectName || '');
        this.updateType.set(row.updateType);
        this.status.set(row.status);
        this.updateTime.set(this.formatDate(row.updateTime));
        this.updateContent.set(row.updateContent);
        this.version.set(row.version);
        this.original.set({
          customerId: String(row.customerId || ''),
          customerName: row.customerName || '',
          projectId: String(row.projectId || ''),
          projectName: row.projectName || '',
          updateType: row.updateType,
          status: row.status,
          updateTime: this.formatDate(row.updateTime),
          updateContent: row.updateContent,
        });
        if (row.customerId) {
          this.loadProjects(String(row.customerId));
        }
      } else {
        // 新建默认值：从字典查询匹配，无硬编码；字典加载完成后 effect 会重跑补齐
        const typeOpt =
          this.updateTypes().find((t) => t.codeLabel === '功能优化') ?? this.updateTypes()[0];
        const statusOpt =
          this.taskStatuses().find((s) => s.codeLabel === '挂起' || s.codeValue === '挂起') ??
          this.taskStatuses()[0];
        const today = this.today();
        this.customerId.set('');
        this.customerName.set('');
        this.projectId.set('');
        this.projectName.set('');
        this.updateType.set(typeOpt?.codeValue ?? '');
        this.status.set(statusOpt?.codeValue ?? '');
        this.updateTime.set(today);
        this.updateContent.set('');
        this.version.set(undefined);
        this.projects.set([]);
        this.regionPath.set({ provinceId: '', cityId: '', districtId: '' });
        this.original.set({
          customerId: '',
          customerName: '',
          projectId: '',
          projectName: '',
          updateType: typeOpt?.codeValue ?? '',
          status: statusOpt?.codeValue ?? '',
          updateTime: today,
          updateContent: '',
        });
      }
    });

    this.loadRefData();
  }

  private async loadRefData(): Promise<void> {
    this.regionsLoading.set(true);
    try {
      const [customers, types, statuses, regions] = await Promise.all([
        this.customersApi.fetchAll(1, 1000, { regionName: '', customerName: '', contactPerson: '' }),
        this.sysCodeApi.getByType('changelog_type'),
        this.sysCodeApi.getByType('task_status'),
        this.customersApi.fetchRegions(),
      ]);
      this.customers.set(customers.data);
      this.updateTypes.set(types);
      this.taskStatuses.set(statuses);
      this.regions.set(regions.map((r) => ({
        code: r.regionCode,
        name: r.regionName,
        parentCode: r.parentCode,
        regionLevel: r.regionLevel as 1 | 2 | 3,
      })));
      const row = this.item();
      if (row?.customerId && !this.regionPath().provinceId) {
        const current = customers.data.find((c) => String(c.id) === String(row.customerId));
        if (current?.regionCode) {
          this.regionPath.set(this.getRegionPath(current.regionCode));
        }
      }
    } catch {} finally {
      this.regionsLoading.set(false);
    }
  }

  private getRegionPath(regionCode: string): RegionPath {
    if (!regionCode) return { provinceId: '', cityId: '', districtId: '' };
    const current = this.regions().find((r) => r.code === regionCode);
    if (!current) return { provinceId: '', cityId: '', districtId: '' };
    if (current.regionLevel === 1) return { provinceId: current.code, cityId: '', districtId: '' };
    if (current.regionLevel === 2) return { provinceId: current.parentCode, cityId: current.code, districtId: '' };
    const city = this.regions().find((r) => r.code === current.parentCode);
    return { provinceId: city?.parentCode ?? '', cityId: city?.code ?? '', districtId: current.code };
  }

  onRegionChange(selection: RegionSelection): void {
    this.regionPath.set(selection);
    const available = this.filteredCustomers();
    if (this.customerId() && !available.some((c) => String(c.id) === this.customerId())) {
      this.customerId.set('');
      this.customerName.set('');
      this.projectId.set('');
      this.projectName.set('');
      this.projects.set([]);
    }
  }

  onCustomerChange(id: string | null): void {
    if (id) {
      const c = this.customers().find((c) => String(c.id) === id);
      this.customerId.set(id);
      this.customerName.set(c?.customerName || '');
      this.loadProjects(id);
      if (c?.regionCode) {
        this.regionPath.set(this.getRegionPath(c.regionCode));
      }
    } else {
      this.customerId.set('');
      this.customerName.set('');
      this.projects.set([]);
    }
    this.projectId.set('');
    this.projectName.set('');
  }

  onProjectChange(id: string | null): void {
    if (id) {
      const p = this.projects().find((p) => String(p.id) === id);
      this.projectId.set(id);
      this.projectName.set(p?.projectName || '');
    } else {
      this.projectId.set('');
      this.projectName.set('');
    }
  }

  private async loadProjects(customerId: string): Promise<void> {
    if (!customerId) {
      this.projects.set([]);
      return;
    }
    try {
      const res = await this.projectsApi.fetchAll(1, 1000, {
        customerName: '',
        projectName: '',
        deploymentType: '',
      });
      this.projects.set(
        res.data.filter((p) => String(p.customerId) === String(customerId))
      );
    } catch {}
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    return dateStr.replace(/\//g, '-').split(' ')[0].split('T')[0];
  }

  today(): string {
    const d = new Date();
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  toVal(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }

  onEdit(): void {
    if (this.canEdit()) this.isEditing.set(true);
  }

  onPrintTicket(): void {
    const row = this.source();
    if (row?.id) {
      void this.printHost()?.print(`C${row.id}`);
    }
  }

  onCancel(): void {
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

  onCloseRequest(): void {
    if (this.isEditing() && this.hasChanges()) {
      this.pendingClose.set(true);
      this.showUnsavedConfirm.set(true);
      return;
    }
    this.closed.emit();
  }

  confirmDiscard(): void {
    this.showUnsavedConfirm.set(false);
    if (this.pendingClose()) {
      this.pendingClose.set(false);
      this.closed.emit();
      return;
    }
    const row = this.source();
    if (row) {
      this.customerId.set(String(row.customerId || ''));
      this.customerName.set(row.customerName || '');
      this.projectId.set(String(row.projectId || ''));
      this.projectName.set(row.projectName || '');
      this.updateType.set(row.updateType);
      this.status.set(row.status);
      this.updateTime.set(this.formatDate(row.updateTime));
      this.updateContent.set(row.updateContent);
      this.version.set(row.version);
      if (row.customerId) {
        this.loadProjects(String(row.customerId));
      }
      this.isEditing.set(false);
    } else {
      this.isEditing.set(true);
      this.closed.emit();
    }
  }

  onSave(): void {
    if (!this.customerId().trim()) {
      this.notification.warning('请选择客户名称');
      return;
    }
    if (!this.projectId().trim()) {
      this.notification.warning('请选择项目名称');
      return;
    }
    if (!this.updateType()) {
      this.notification.warning('请选择更新类型');
      return;
    }
    if (!this.updateTime()) {
      this.notification.warning('请选择发布时间');
      return;
    }
    if (!this.updateContent().trim()) {
      this.notification.warning('更新内容不能为空');
      return;
    }

    this.saving.set(true);
    const data: Record<string, unknown> = {
      customerId: Number(this.customerId()),
      projectId: this.projectId() ? Number(this.projectId()) : null,
      updateType: this.updateType(),
      status: this.status(),
      updateTime: this.updateTime(),
      updateContent: this.updateContent().trim(),
    };

    const row = this.source();
    const promise = this.isNew()
      ? this.api.create(data as Partial<ChangelogRow>)
      : this.api.update(row!.id, {
          ...data,
          version: this.version(),
        } as Partial<ChangelogRow>);
    promise
      .then((result) => {
        this.notification.success(
          this.isNew() ? '更新日志创建成功' : '更新日志已更新'
        );
        this.saving.set(false);
        if (this.isNew()) {
          const created = result as ChangelogRow;
          this.version.set(created.version);
          this.savedItem.set(created);
        } else {
          const res = result as { version?: number };
          if (res?.version !== undefined) {
            this.version.set(res.version);
          }
          if (row) {
            const updatedRow: ChangelogRow = {
              ...row,
              customerId: String(data['customerId'] ?? ''),
              customerName: this.customerName(),
              projectId: String(data['projectId'] ?? ''),
              projectName: this.projectName(),
              updateType: String(data['updateType'] ?? ''),
              status: String(data['status'] ?? ''),
              updateTime: String(data['updateTime'] ?? ''),
              updateContent: String(data['updateContent'] ?? ''),
              version: this.version(),
            };
            this.savedItem.set(updatedRow);
          }
        }
        this.original.set({
          customerId: this.customerId(),
          customerName: this.customerName(),
          projectId: this.projectId(),
          projectName: this.projectName(),
          updateType: this.updateType(),
          status: this.status(),
          updateTime: this.updateTime(),
          updateContent: this.updateContent(),
        });
        this.isEditing.set(false);
        this.saved.emit();
      })
      .catch((e: unknown) => {
        handleAsyncError(e, this.notification);
        this.saving.set(false);
      });
  }
}
