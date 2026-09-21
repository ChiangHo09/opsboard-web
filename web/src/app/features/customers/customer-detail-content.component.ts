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

import { RegionCascaderComponent } from '../../shared/components/region-cascader.component';
import { type RegionSelection, type Region as ClarityRegion } from '../../shared/components/region-cascader.component';
import { RichTextEditorComponent } from '../../shared/components/rich-text-editor.component';
import { SearchableComboboxComponent } from '../../shared/components/searchable-combobox.component';
import { UnsavedChangesModalComponent } from '../../shared/components/unsaved-changes-modal.component';
import { DETAIL_FORM_STYLES } from '../../shared/styles/detail-form-styles';
import { NotificationService } from '../../core/notify/notification.service';
import { AuthService } from '../../core/auth/auth.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { CustomersApiService, CustomerRow } from './customers-api.service';

interface RegionPath {
  provinceId: string;
  cityId: string;
  districtId: string;
}

@Component({
  selector: 'app-customer-detail-content',
  standalone: true,
  imports: [
    FormsModule,
    ClrInputModule,
    ClrFormsModule,
    ClrModalModule,
    RegionCascaderComponent,
    RichTextEditorComponent,
    SearchableComboboxComponent,
    UnsavedChangesModalComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [DETAIL_FORM_STYLES, `
    .form-grid {
      grid-template-rows: auto auto minmax(0, 1fr);
      flex: 1;
      min-height: 0;
    }
    .form-grid.readonly {
      grid-template-rows: auto minmax(0, 1fr);
    }
    @media (max-width: 600px) {
      .form-grid {
        grid-template-rows: auto auto minmax(0, 1fr);
      }
      .form-grid.readonly {
        grid-template-rows: auto minmax(0, 1fr);
      }
    }
    .region-field { grid-column: 1 / -1; }
    .cascader-collapse-wrapper {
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
    .customer-info-row {
      grid-column: 1 / -1;
      display: grid;
      grid-template-columns: 2fr 1fr 1fr;
      gap: var(--app-form-grid-gap, 0.75rem);
    }
    @media (max-width: 600px) {
      .customer-info-row {
        grid-template-columns: 1fr;
      }
    }
    ::ng-deep .customer-info-row clr-input-container,
    ::ng-deep .customer-info-row .clr-form-control {
      margin-top: var(--app-form-control-margin-top, 0px) !important;
      width: 100%;
    }
  `],
  template: `
    <form clrForm clrLayout="vertical" class="detail-content" (ngSubmit)="$event.preventDefault()">
      <div class="form-grid" [class.readonly]="!isEditing()">
        <div class="region-field cascader-collapse-wrapper" [class.hidden]="!isEditing()">
          <div class="cascader-inner-content">
            <app-region-cascader
              [regions]="regions()"
              [provinceId]="regionPath().provinceId"
              [cityId]="regionPath().cityId"
              [districtId]="regionPath().districtId"
              [disabled]="regionsLoading() || !isEditing()"
              (regionChange)="onRegionChange($event)"
            ></app-region-cascader>
          </div>
        </div>

        <div class="customer-info-row">
          <app-searchable-combobox
            [items]="allCustomers()"
            [value]="customerIdValue()"
            (valueChange)="onCustomerChange($event)"
            labelKey="customerName"
            valueKey="id"
            label="客户名称"
            [required]="true"
            [disabled]="!isEditing()"
            placeholder="搜索客户..."
            [iconShape]="'user'"
          />

          <clr-input-container>
            <label>联系人</label>
            <input clrInput type="text" [disabled]="!isEditing()" [value]="contactPerson()" (input)="contactPerson.set(toVal($event))" placeholder="请输入联系人" />
          </clr-input-container>

          <clr-input-container>
            <label>联系电话</label>
            <input clrInput type="text" [disabled]="!isEditing()" [value]="contactPhone()" (input)="contactPhone.set(toVal($event))" placeholder="请输入联系电话" />
          </clr-input-container>
        </div>

        <div class="clr-form-control custom-field full-width rtf-container">
          <label class="clr-control-label">备注</label>
          <div class="clr-control-container">
            <app-rich-text-editor
              mode="fill"
              [content]="note()"
              (contentChange)="note.set($event)"
              [readOnly]="!isEditing()"
              [hideToolbar]="!isEditing()"
              [minHeight]="0"
              placeholder="请输入备注"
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
export class CustomerDetailContentComponent {
  readonly item = input.required<CustomerRow | null>();
  readonly detail = input<CustomerRow | null>(null);
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly api = inject(CustomersApiService);
  private readonly auth = inject(AuthService);
  private readonly notification = inject(NotificationService);

  readonly saving = signal(false);
  readonly regionsLoading = signal(false);
  readonly showUnsavedConfirm = signal(false);
  private readonly pendingClose = signal(false);
  readonly regions = signal<ClarityRegion[]>([]);

  readonly customerId = signal<number>(0);
  readonly customerIdValue = computed(() => this.customerId() ? String(this.customerId()) : null);
  readonly customerName = signal('');
  readonly allCustomers = signal<CustomerRow[]>([]);
  readonly regionName = signal('');
  readonly regionCode = signal('');
  readonly contactPerson = signal('');
  readonly contactPhone = signal('');
  readonly note = signal('');
  readonly version = signal<number | undefined>(undefined);
  readonly regionPath = signal<RegionPath>({ provinceId: '', cityId: '', districtId: '' });

  private readonly original = signal<Record<string, string>>({});
  private readonly originalVersion = signal<number | undefined>(undefined);

  readonly savedItem = signal<CustomerRow | null>(null);
  readonly source = computed(() => this.savedItem() ?? this.detail() ?? this.item());
  readonly isNew = computed(() => !this.source());
  readonly canEdit = computed(() => this.isNew() || this.auth.hasPermission('customer:update'));
  readonly isEditing = signal(true);

  private hasChanges = computed(() => {
    const o = this.original();
    return this.customerName() !== (o['customerName'] ?? '') ||
      this.regionName() !== (o['regionName'] ?? '') ||
      this.regionCode() !== (o['regionCode'] ?? '') ||
      this.contactPerson() !== (o['contactPerson'] ?? '') ||
      this.contactPhone() !== (o['contactPhone'] ?? '') ||
      this.note() !== (o['note'] ?? '');
  });

  constructor() {
    effect(() => {
      const row = this.source();
      this.resetForm(row);
      this.isEditing.set(!row);
      if (!this.regions().length) this.loadRegions();
      if (!this.allCustomers().length) this.loadCustomers();
    });
  }

  private loadCustomers(): void {
    this.api.fetchAll(1, 3000, { regionName: '', customerName: '', contactPerson: '' })
      .then((res) => this.allCustomers.set(res.data))
      .catch((error: unknown) => handleAsyncError(error, this.notification, '客户列表加载失败'));
  }

  onCustomerChange(id: string | null): void {
    if (!id) {
      this.customerId.set(0);
      this.customerName.set('');
      return;
    }
    const numId = Number(id);
    this.customerId.set(numId);
    const found = this.allCustomers().find((c) => Number(c.id) === numId);
    this.customerName.set(found?.customerName ?? '');
    if (found?.regionCode) {
      this.regionCode.set(found.regionCode);
      this.regionName.set(found.regionName ?? '');
      this.regionPath.set(this.getRegionPath(found.regionCode));
    }
  }

  private resetForm(row: CustomerRow | null): void {
    this.customerId.set(row?.id ? Number(row.id) : 0);
    this.customerName.set(row?.customerName ?? '');
    this.regionName.set(row?.regionName ?? '');
    this.regionCode.set(row?.regionCode ?? '');
    this.contactPerson.set(row?.contactPerson ?? '');
    this.contactPhone.set(row?.contactPhone ?? '');
    this.note.set(row?.note ?? '');
    this.version.set(row?.version);
    this.originalVersion.set(row?.version);
    this.regionPath.set(this.getRegionPath(row?.regionCode ?? ''));
    this.original.set({
      customerName: row?.customerName ?? '',
      regionName: row?.regionName ?? '',
      regionCode: row?.regionCode ?? '',
      contactPerson: row?.contactPerson ?? '',
      contactPhone: row?.contactPhone ?? '',
      note: row?.note ?? '',
    });
  }

  private loadRegions(): void {
    this.regionsLoading.set(true);
    this.api.fetchRegions()
      .then((regions) => this.regions.set(regions.map((region) => ({
        code: region.regionCode,
        name: region.regionName,
        parentCode: region.parentCode,
        regionLevel: region.regionLevel as 1 | 2 | 3,
      }))))
      .catch((error: unknown) => handleAsyncError(error, this.notification, '区域加载失败'))
      .finally(() => this.regionsLoading.set(false));
  }

  private getRegionPath(regionCode: string): RegionPath {
    const current = this.regions().find((region) => region.code === regionCode);
    if (!current) return { provinceId: '', cityId: '', districtId: '' };
    if (current.regionLevel === 1) return { provinceId: current.code, cityId: '', districtId: '' };
    if (current.regionLevel === 2) return { provinceId: current.parentCode, cityId: current.code, districtId: '' };
    const city = this.regions().find((region) => region.code === current.parentCode);
    return { provinceId: city?.parentCode ?? '', cityId: city?.code ?? '', districtId: current.code };
  }

  onRegionChange(selection: RegionSelection): void {
    this.regionPath.set(selection);
    const selectedCode = selection.districtId || selection.cityId || selection.provinceId;
    const selectedRegion = this.regions().find((region) => region.code === selectedCode);
    this.regionCode.set(selectedCode);
    this.regionName.set(selectedRegion?.name ?? '');
  }

  onEdit(): void {
    if (this.canEdit()) this.isEditing.set(true);
  }

  toVal(event: Event): string { return (event.target as HTMLInputElement).value; }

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
    if (!this.customerName().trim()) {
      this.notification.warning('客户名称不能为空');
      return;
    }
    if (!this.regionCode()) {
      this.notification.warning('请选择地区');
      return;
    }

    this.saving.set(true);
    const data: Partial<CustomerRow> = {
      customerName: this.customerName().trim(),
      regionName: this.regionName().trim(),
      regionCode: this.regionCode(),
      contactPerson: this.contactPerson().trim(),
      contactPhone: this.contactPhone().trim(),
      note: this.note().trim(),
      version: this.version(),
    };

    const row = this.source();
    const promise = this.isNew()
      ? this.api.create(data)
      : this.api.update(row!.id, { ...data, id: row!.id });
    promise
      .then((result) => {
        if (this.isNew() && result && typeof result === 'object' && 'id' in result) {
          const created = result as CustomerRow;
          this.version.set(created.version);
          this.originalVersion.set(created.version);
          this.savedItem.set(created);
        } else if (!this.isNew() && result && typeof result === 'object' && 'version' in result) {
          this.version.set(result.version);
          this.originalVersion.set(result.version);
          if (row) {
            this.savedItem.set({
              ...row,
              customerName: this.customerName().trim(),
              regionName: this.regionName().trim(),
              regionCode: this.regionCode(),
              contactPerson: this.contactPerson().trim(),
              contactPhone: this.contactPhone().trim(),
              note: this.note().trim(),
              version: this.version(),
            });
          }
        }
        this.original.set({
          customerName: this.customerName().trim(),
          regionName: this.regionName().trim(),
          regionCode: this.regionCode(),
          contactPerson: this.contactPerson().trim(),
          contactPhone: this.contactPhone().trim(),
          note: this.note().trim(),
        });
        this.notification.success(this.isNew() ? '客户创建成功' : '客户信息已更新');
        this.saving.set(false);
        this.isEditing.set(false);
        this.saved.emit();
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
        this.saving.set(false);
      });
  }
}
