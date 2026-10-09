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
import { ClrFormsModule } from '@clr/angular/forms';
import { SearchableComboboxComponent } from '../../shared/components/searchable-combobox.component';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';
import { RegionCascaderComponent, type RegionSelection } from '../../shared/components/region-cascader.component';
import type { Region as ClarityRegion } from '../../shared/components/region-cascader.component';
import { RichTextEditorComponent } from '../../shared/components/rich-text-editor.component';
import { UnsavedChangesModalComponent } from '../../shared/components/unsaved-changes-modal.component';
import { DETAIL_FORM_STYLES } from '../../shared/styles/detail-form-styles';
import { NotificationService } from '../../core/notify/notification.service';
import { AuthService } from '../../core/auth/auth.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { ProjectsApiService, ProjectRow } from './projects-api.service';
import { CustomersApiService, CustomerRow } from '../customers/customers-api.service';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';

interface RegionPath {
  provinceId: string;
  cityId: string;
  districtId: string;
}

@Component({
  selector: 'app-project-detail-content',
  standalone: true,
  imports: [
    FormsModule,
    ClrInputModule,
    ClrFormsModule,
    SearchableComboboxComponent,
    CustomSelectComponent,
    RichTextEditorComponent,
    UnsavedChangesModalComponent,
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
        margin-top: var(--app-form-control-margin-top, 0px) !important;
        width: 100%;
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
        <!-- 第 1 行：项目名称（满宽） -->
        <div class="full-width">
          <clr-input-container>
            <label>项目名称{{ isEditing() ? ' *' : '' }}</label>
            <input
              clrInput
              type="text"
              placeholder="请输入项目名称"
              [disabled]="!isEditing()"
              [value]="projectName()"
              (input)="projectName.set(toVal($event))"
            />
          </clr-input-container>
        </div>

        <!-- 第 2 行：省市区级联选择器（编辑模式显示，只读模式折叠隐藏） -->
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

        <!-- 第 3 行：所属客户（可搜索下拉） + 部署类型（自定义下拉），各占 1/2 -->
        <app-searchable-combobox
          [items]="filteredCustomers()"
          [value]="customerId()"
          (valueChange)="onCustomerChange($event)"
          labelKey="customerName"
          valueKey="id"
          [label]="'所属客户' + (isEditing() ? ' *' : '')"
          [required]="isEditing()"
          [disabled]="!isEditing()"
          placeholder="搜索客户..."
        ></app-searchable-combobox>

        <div class="clr-form-control custom-field">
          <label class="clr-control-label">部署类型{{ isEditing() ? ' *' : '' }}</label>
          <div class="clr-control-container">
            <app-custom-select
              [options]="deploymentTypes()"
              valueKey="codeValue"
              labelKey="codeLabel"
              [value]="deploymentType()"
              (valueChange)="deploymentType.set($event)"
              [disabled]="!isEditing()"
              placeholder="请选择"
            ></app-custom-select>
          </div>
        </div>

        <!-- 第 3 行：项目描述（富文本编辑器，fill 模式自适应撑满剩余高度） -->
        <div class="clr-form-control custom-field full-width rtf-container">
          <label class="clr-control-label">项目描述</label>
          <div class="clr-control-container">
            <app-rich-text-editor
              mode="fill"
              [content]="description()"
              (contentChange)="description.set($event)"
              [readOnly]="!isEditing()"
              [hideToolbar]="!isEditing()"
              [minHeight]="0"
              placeholder="请输入项目描述"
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
  private readonly pendingClose = signal(false);
  readonly projectName = signal('');
  readonly customerName = signal('');
  readonly customerId = signal<string | null>(null);
  readonly deploymentType = signal('');
  readonly description = signal('');
  readonly version = signal<number | undefined>(undefined);
  readonly customers = signal<CustomerRow[]>([]);
  readonly deploymentTypes = signal<SysCodeRow[]>([]);
  readonly customersLoading = signal(true);
  readonly regions = signal<ClarityRegion[]>([]);
  readonly regionsLoading = signal(false);
  readonly regionPath = signal<RegionPath>({ provinceId: '', cityId: '', districtId: '' });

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
  readonly savedItem = signal<ProjectRow | null>(null);
  readonly source = computed(() => this.savedItem() ?? this.item());
  readonly isEditing = signal(false);
  readonly isNew = computed(() => !this.source());
  readonly canEdit = computed(() => this.auth.hasPermission('project:update'));
  readonly deploymentTypeLabel = computed(
    () =>
      this.deploymentTypes().find((type) => type.codeValue === this.deploymentType())?.codeLabel ??
      this.deploymentType()
  );
  private readonly original = signal({
    projectName: '',
    customerId: '',
    customerName: '',
    deploymentType: '',
    description: '',
    version: undefined as number | undefined,
  });
  private readonly hasChanges = computed(() => {
    const orig = this.original();
    const norm = (v: unknown) => String(v ?? '');
    const normHtml = (v: unknown) => {
      const s = norm(v);
      return (s === '<p></p>' || s === '<p><br></p>') ? '' : s;
    };

    return norm(this.projectName()) !== norm(orig.projectName) ||
           norm(this.customerId()) !== norm(orig.customerId) ||
           norm(this.deploymentType()) !== norm(orig.deploymentType) ||
           normHtml(this.description()) !== normHtml(orig.description);
  });

  constructor() {
    effect(() => {
      const row = this.source();
      this.isEditing.set(!row);
      this.projectName.set(row?.projectName ?? '');
      this.customerName.set(row?.customerName ?? '');
      this.customerId.set(row?.customerId ?? null);
      this.deploymentType.set(row?.deploymentType ?? '');
      this.description.set(row?.description ?? '');
      this.version.set(row?.version);
      const customerId = row?.customerId ?? '';
      this.original.set({
        projectName: row?.projectName ?? '',
        customerId: customerId,
        customerName: row?.customerName ?? '',
        deploymentType: row?.deploymentType ?? '',
        description: row?.description ?? '',
        version: row?.version,
      });
    });
    this.regionsLoading.set(true);
    Promise.all([
      this.customersApi.fetchAll(1, 1000, {
        regionName: '',
        customerName: '',
        contactPerson: '',
      }),
      this.sysCodeApi.getByType('project_deployment_type'),
      this.customersApi.fetchRegions(),
    ])
      .then(([customers, types, regionList]) => {
        this.customers.set(customers.data);
        this.deploymentTypes.set(types);
        this.customersLoading.set(false);
        this.regions.set(regionList.map((r) => ({
          code: r.regionCode,
          name: r.regionName,
          parentCode: r.parentCode,
          regionLevel: r.regionLevel as 1 | 2 | 3,
        })));
        this.regionsLoading.set(false);
        const row = this.item();
        if (row?.customerId && !this.regionPath().provinceId) {
          const current = customers.data.find((c) => String(c.id) === String(row.customerId));
          if (current?.regionCode) {
            this.regionPath.set(this.getRegionPath(current.regionCode));
          }
        }
        if (this.isNew() && !this.deploymentType() && types[0]) {
          const deploymentType = types[0].codeValue;
          this.deploymentType.set(deploymentType);
          this.original.update((value) => ({ ...value, deploymentType }));
        }
      })
      .catch((error: unknown) => {
        this.customersLoading.set(false);
        this.regionsLoading.set(false);
        handleAsyncError(error, this.notification);
      });
  }

  toVal(event: Event): string {
    return (event.target as HTMLInputElement).value;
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
      this.customerId.set(null);
      this.customerName.set('');
    }
  }

  onCustomerChange(id: string | null): void {
    const customer = this.customers().find((item) => item.id === id);
    this.customerId.set(id);
    this.customerName.set(customer?.customerName ?? '');
    if (customer?.regionCode) {
      this.regionPath.set(this.getRegionPath(customer.regionCode));
    }
  }

  onEdit(): void {
    if (this.canEdit()) this.isEditing.set(true);
  }

  onCancel(): void {
    this.pendingClose.set(false);
    if (!this.isEditing()) { this.closed.emit(); return; }
    if (this.hasChanges()) { this.showUnsavedConfirm.set(true); return; }
    if (this.isNew()) { this.closed.emit(); return; }
    this.isEditing.set(false);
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
    const original = this.original();
    this.projectName.set(original.projectName);
    this.customerId.set(original.customerId || null);
    this.customerName.set(original.customerName);
    this.deploymentType.set(original.deploymentType);
    this.description.set(original.description);
    this.version.set(original.version);
    this.showUnsavedConfirm.set(false);
    this.isEditing.set(false);
  }

  onSave(): void {
    if (!this.projectName().trim()) {
      this.notification.warning('项目名称不能为空');
      return;
    }
    if (!this.customerId()) {
      this.notification.warning('请选择所属客户');
      return;
    }
    if (!this.deploymentType()) {
      this.notification.warning('请选择部署类型');
      return;
    }
    this.saving.set(true);
    const payload: Partial<ProjectRow> = {
      projectName: this.projectName().trim(),
      customerId: this.customerId()!,
      deploymentType: this.deploymentType(),
      description: this.description().trim(),
      version: this.version(),
    };
    const row = this.source();
    const request = this.isNew()
      ? this.api.create(payload)
      : this.api.update(row!.id, payload).then((result) => {
          if (result.version !== undefined) this.version.set(result.version);
        });
    request
      .then((result) => {
        this.notification.success(this.isNew() ? '项目创建成功' : '项目信息已更新');
        this.saving.set(false);
        if (this.isNew() && result) {
          const created = result as ProjectRow;
          this.version.set(created.version);
          this.savedItem.set(created);
        } else if (row) {
          this.savedItem.set({
            ...row,
            projectName: this.projectName().trim(),
            customerId: this.customerId()!,
            customerName: this.customerName(),
            deploymentType: this.deploymentType(),
            description: this.description().trim(),
            version: this.version(),
          });
        }
        this.original.set({
          projectName: this.projectName().trim(),
          customerId: this.customerId() ?? '',
          customerName: this.customerName(),
          deploymentType: this.deploymentType(),
          description: this.description().trim(),
          version: this.version(),
        });
        this.isEditing.set(false);
        this.saved.emit();
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
        this.saving.set(false);
      });
  }
}
