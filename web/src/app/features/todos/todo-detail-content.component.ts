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
import { ClrModalModule } from '@clr/angular/modal';

import { RegionCascaderComponent, type RegionSelection } from '../../shared/components/region-cascader.component';
import type { Region as ClarityRegion } from '../../shared/components/region-cascader.component';
import { SearchableComboboxComponent } from '../../shared/components/searchable-combobox.component';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';
import { RichTextEditorComponent } from '../../shared/components/rich-text-editor.component';
import { UnsavedChangesModalComponent } from '../../shared/components/unsaved-changes-modal.component';
import { DETAIL_FORM_STYLES } from '../../shared/styles/detail-form-styles';
import { NotificationService } from '../../core/notify/notification.service';
import { AuthService } from '../../core/auth/auth.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { TodosApiService, TodoRow } from './todos-api.service';
import { CustomersApiService, CustomerRow } from '../customers/customers-api.service';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';

interface RegionPath {
  provinceId: string;
  cityId: string;
  districtId: string;
}

@Component({
  selector: 'app-todo-detail-content',
  standalone: true,
  imports: [
    FormsModule,
    ClrInputModule,
    ClrFormsModule,
    ClrModalModule,
    RegionCascaderComponent,
    SearchableComboboxComponent,
    CustomSelectComponent,
    RichTextEditorComponent,
    UnsavedChangesModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    DETAIL_FORM_STYLES,
    `
      @use 'styles/responsive' as r;

      :host {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        height: 100%;
      }

      .detail-content {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        height: 100%;
        padding: var(--app-form-section-gap, 1rem);
      }

      .form-grid {
        display: grid;
        grid-template-rows: auto auto auto minmax(0, 1fr);
        gap: var(--app-form-grid-gap, 0.75rem);
        flex: 1;
        min-height: 0;
        height: 100%;
      }
      .form-grid.readonly {
        grid-template-rows: auto auto minmax(0, 1fr);
      }

      /* 级联选择器在切换只读/编辑模式时的过渡动画（对齐 maintenance 涉及对象实现） */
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

      .customer-full-row {
        grid-column: 1 / -1;
        width: 100%;
      }

      .time-status-row {
        grid-column: 1 / -1;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: var(--app-form-grid-gap, 0.75rem);
        align-items: end;
      }

      @include r.detail-narrow {
        .time-status-row {
          grid-template-columns: 1fr;
        }
      }

      .select-field-block {
        display: flex;
        flex-direction: column;
        width: 100%;
      }

      .select-field-label {
        font-size: var(--app-p2-font-size, 0.8125rem);
        color: var(--cds-alias-typography-color-neutral, #565656);
        margin-bottom: var(--app-spacing-1, 0.25rem);
      }

      .rtf-editor-row {
        grid-column: 1 / -1;
        display: flex;
        flex-direction: column;
        min-height: 0;
        flex: 1;
        height: 100%;
      }

      .rtf-editor-row .clr-control-container {
        flex: 1;
        display: flex;
        flex-direction: column;
        min-height: 0;
        height: 100%;
        margin-top: 0.25rem;
      }

      ::ng-deep .time-status-row clr-input-container,
      ::ng-deep .time-status-row .clr-form-control {
        margin-top: 0 !important;
        width: 100%;
      }
    `
  ],
  template: `
    <form clrForm clrLayout="vertical" class="detail-content" (ngSubmit)="$event.preventDefault()">
      <div class="form-grid" [class.readonly]="!isEditing()">
        <!-- 第一行：级联选择器（编辑模式显示，只读模式折叠隐藏，对齐 maintenance 涉及对象实现） -->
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

        <!-- 第二行：客户（整行） -->
        <div class="customer-full-row">
          <app-searchable-combobox
            [items]="filteredCustomers()"
            [value]="customerId() ? String(customerId()) : null"
            (valueChange)="onCustomerChange($event)"
            labelKey="customerName"
            valueKey="id"
            label="客户 *"
            [required]="true"
            [disabled]="!isEditing()"
            [placeholder]="!isEditing() ? '' : '搜索并选择客户...'"
            [iconShape]="'user'"
          />
        </div>

        <!-- 第三行：创建时间、完成状态（均分宽度） -->
        <div class="time-status-row">
          <clr-input-container>
            <label>创建时间</label>
            <input
              clrInput
              type="date"
              [disabled]="!isEditing()"
              [value]="createdAt()"
              (input)="createdAt.set(toVal($event))"
            />
          </clr-input-container>

          <div class="select-field-block">
            <label class="select-field-label">完成状态 *</label>
            <app-custom-select
              [options]="taskStatuses()"
              valueKey="codeValue"
              labelKey="codeLabel"
              [value]="status()"
              (valueChange)="status.set($event)"
              [disabled]="!isEditing()"
              placeholder="请选择状态"
            />
          </div>
        </div>

        <!-- 第四行：待办内容（富文本编辑器，利用垂直剩余空间撑满） -->
        <div class="clr-form-control custom-field rtf-editor-row">
          <label class="clr-control-label">待办内容 <span class="required">*</span></label>
          <div class="clr-control-container">
            <app-rich-text-editor
              mode="fill"
              [content]="content()"
              (contentChange)="content.set($event)"
              [readOnly]="!isEditing()"
              [hideToolbar]="!isEditing()"
              [minHeight]="0"
              placeholder="请输入待办内容..."
            />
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
  `
})
export class TodoDetailContentComponent {
  readonly item = input.required<TodoRow | null>();
  readonly detail = input<TodoRow | null>(null);
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly api = inject(TodosApiService);
  private readonly customersApi = inject(CustomersApiService);
  private readonly sysCodeApi = inject(SysCodeApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  readonly saving = signal(false);
  readonly regionsLoading = signal(false);
  readonly customersLoading = signal(false);
  readonly showUnsavedConfirm = signal(false);
  private readonly pendingClose = signal(false);

  readonly regions = signal<ClarityRegion[]>([]);
  readonly allCustomers = signal<CustomerRow[]>([]);

  readonly customerId = signal<number>(0);
  readonly customerName = signal('');
  readonly status = signal('挂起');
  readonly content = signal('');
  readonly createdAt = signal('');
  readonly version = signal<number | undefined>(undefined);
  readonly regionPath = signal<RegionPath>({ provinceId: '', cityId: '', districtId: '' });

  private readonly original = signal<Record<string, unknown>>({});

  readonly savedItem = signal<TodoRow | null>(null);
  readonly source = computed(() => this.savedItem() ?? this.detail() ?? this.item());
  readonly isNew = computed(() => !this.source());
  readonly canEdit = computed(() => this.isNew() || this.auth.hasPermission('todo:update'));
  readonly isEditing = signal(true);

  /** 完成状态选项：动态加载 sys_code 字典 task_status（挂起/完成），禁止硬编码 */
  readonly taskStatuses = signal<SysCodeRow[]>([]);

  readonly filteredCustomers = computed(() => {
    const list = this.allCustomers();
    const path = this.regionPath();
    const selectedRegionCode = path.districtId || path.cityId || path.provinceId;
    if (!selectedRegionCode) return list;
    return list.filter((c) => {
      if (!c.regionCode) return true;
      return c.regionCode.startsWith(selectedRegionCode.substring(0, 2));
    });
  });

  private readonly hasChanges = computed(() => {
    const o = this.original();
    return this.customerId() !== (o['customerId'] ?? 0) ||
      this.status() !== (o['status'] ?? '挂起') ||
      this.content() !== (o['content'] ?? '') ||
      this.createdAt() !== (o['createdAt'] ?? '');
  });

  constructor() {
    effect(() => {
      const row = this.source();
      this.resetForm(row);
      this.isEditing.set(!row);
      if (!this.regions().length) this.loadRegions();
      if (!this.allCustomers().length) this.loadCustomers();
      if (!this.taskStatuses().length) this.loadTaskStatuses();
    });
  }

  private loadTaskStatuses(): void {
    this.sysCodeApi.getByType('task_status')
      .then((items) => this.taskStatuses.set(items))
      .catch((error: unknown) => handleAsyncError(error, this.notification, '状态字典加载失败'));
  }

  private resetForm(row: TodoRow | null): void {
    const cId = row?.customerId ?? 0;
    const cName = row?.customerName ?? '';
    const st = row?.status ?? '挂起';
    const cnt = row?.content ?? '';
    // 创建时间仅日期粒度（yyyy-MM-dd）；新建时默认今天
    const cat = row?.createdAt ? this.formatDate(row.createdAt) : this.todayStr();
    const ver = row?.version;

    this.customerId.set(cId);
    this.customerName.set(cName);
    this.status.set(st);
    this.content.set(cnt);
    this.createdAt.set(cat);
    this.version.set(ver);

    this.regionPath.set(this.getRegionPath(row?.regionCode ?? ''));

    this.original.set({
      customerId: cId,
      customerName: cName,
      status: st,
      content: cnt,
      createdAt: cat,
    });
  }

  /** 提取日期部分 yyyy-MM-dd（对齐 maintenance 详情页 formatDate 实现） */
  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    return dateStr.replace(/\//g, '-').split(' ')[0].split('T')[0];
  }

  private todayStr(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  toVal(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }

  private loadRegions(): void {
    this.regionsLoading.set(true);
    this.customersApi.fetchRegions()
      .then((regions) => this.regions.set(regions.map((region) => ({
        code: region.regionCode,
        name: region.regionName,
        parentCode: region.parentCode,
        regionLevel: region.regionLevel as 1 | 2 | 3,
      }))))
      .catch((error: unknown) => handleAsyncError(error, this.notification, '地区加载失败'))
      .finally(() => this.regionsLoading.set(false));
  }

  private loadCustomers(): void {
    this.customersLoading.set(true);
    this.customersApi.fetchAll(1, 1000, { customerName: '', regionName: '', contactPerson: '' })
      .then((res) => {
        this.allCustomers.set(res.data);
        if (this.source()?.customerId && !this.regionPath().provinceId) {
          const currentCustomer = res.data.find(c => Number(c.id) === this.source()?.customerId);
          if (currentCustomer?.regionCode) {
            this.regionPath.set(this.getRegionPath(currentCustomer.regionCode));
          }
        }
      })
      .catch((error: unknown) => handleAsyncError(error, this.notification, '客户列表加载失败'))
      .finally(() => this.customersLoading.set(false));
  }

  private getRegionPath(regionCode: string): RegionPath {
    if (!regionCode) return { provinceId: '', cityId: '', districtId: '' };
    const current = this.regions().find((region) => region.code === regionCode);
    if (!current) return { provinceId: '', cityId: '', districtId: '' };
    if (current.regionLevel === 1) return { provinceId: current.code, cityId: '', districtId: '' };
    if (current.regionLevel === 2) return { provinceId: current.parentCode, cityId: current.code, districtId: '' };
    const city = this.regions().find((region) => region.code === current.parentCode);
    return { provinceId: city?.parentCode ?? '', cityId: city?.code ?? '', districtId: current.code };
  }

  onRegionChange(selection: RegionSelection): void {
    this.regionPath.set(selection);
    const available = this.filteredCustomers();
    if (this.customerId() && !available.some(c => Number(c.id) === this.customerId())) {
      this.customerId.set(0);
      this.customerName.set('');
    }
  }

  onCustomerChange(value: string | string[] | null): void {
    if (!value || Array.isArray(value)) {
      this.customerId.set(0);
      this.customerName.set('');
      return;
    }
    const numId = Number(value);
    this.customerId.set(numId);
    const found = this.allCustomers().find(c => Number(c.id) === numId);
    this.customerName.set(found?.customerName ?? '');
    if (found?.regionCode && (!this.regionPath().provinceId || !this.regionPath().cityId)) {
      this.regionPath.set(this.getRegionPath(found.regionCode));
    }
  }

  onEdit(): void {
    if (this.canEdit()) this.isEditing.set(true);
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
    this.resetForm(this.source());
    this.isEditing.set(!this.source());
    if (this.source()) this.isEditing.set(false);
    else this.closed.emit();
  }

  onSave(): void {
    if (!this.customerId()) {
      this.notification.warning('请选择关联客户');
      return;
    }
    if (!this.content().trim()) {
      this.notification.warning('待办内容不能为空');
      return;
    }

    this.saving.set(true);
    const row = this.source();
    if (row) {
      this.api.update(row.id, {
        customerId: this.customerId(),
        content: this.content(),
        status: this.status(),
        createdAt: this.createdAt(),
        version: this.version()
      })
        .then((res) => {
          if (res.version !== undefined) this.version.set(res.version);
          this.savedItem.set({
            ...row,
            customerId: this.customerId(),
            customerName: this.customerName(),
            content: this.content(),
            status: this.status(),
            createdAt: this.createdAt(),
            version: this.version(),
          });
          this.original.set({
            customerId: this.customerId(),
            customerName: this.customerName(),
            status: this.status(),
            content: this.content(),
            createdAt: this.createdAt(),
          });
          this.notification.success('待办事项保存成功');
          this.isEditing.set(false);
          this.saved.emit();
        })
        .catch((error: unknown) => handleAsyncError(error, this.notification, '保存失败'))
        .finally(() => this.saving.set(false));
    } else {
      this.api.create({
        customerId: this.customerId(),
        content: this.content(),
        status: this.status(),
        createdAt: this.createdAt()
      })
        .then((row) => {
          this.notification.success('待办事项创建成功');
          this.version.set(row.version);
          this.savedItem.set(row);
          this.original.set({
            customerId: row.customerId,
            customerName: row.customerName,
            status: row.status,
            content: row.content,
            createdAt: this.formatDate(row.createdAt),
          });
          this.isEditing.set(false);
          this.saved.emit();
        })
        .catch((error: unknown) => handleAsyncError(error, this.notification, '创建失败'))
        .finally(() => this.saving.set(false));
    }
  }

  String(val: unknown): string {
    return String(val ?? '');
  }
}
