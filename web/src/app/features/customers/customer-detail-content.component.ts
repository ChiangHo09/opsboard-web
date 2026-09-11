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
import { ClrTextareaModule } from '@clr/angular/forms/textarea';
import { ClrFormsModule } from '@clr/angular/forms';
import { DetailHeaderComponent } from '../../shared/components/detail-header.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import {
  RegionCascaderComponent,
  RegionSelection,
  Region as ClarityRegion,
} from '../../shared/components/region-cascader.component';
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
    ClrTextareaModule,
    ClrFormsModule,
    DetailHeaderComponent,
    ConfirmDialogComponent,
    RegionCascaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .detail-content { display: flex; flex-direction: column; gap: 1rem; padding: 1rem; }
      .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
      @media (max-width: 600px) { .form-grid { grid-template-columns: 1fr; } }
      .full-width { grid-column: 1 / -1; }
      .field-readonly { display: flex; flex-direction: column; gap: 0.25rem; padding: 0.5rem 0; }
      .field-label { font-size: var(--app-p2-font-size); font-weight: var(--cds-alias-typography-font-weight-semibold); color: var(--cds-global-color-gray-600, #565656); }
      .field-value { font-size: var(--app-p0-font-size); }
      .region-field { grid-column: 1 / -1; }
      .error-text { color: var(--cds-alias-status-danger, #e62700); font-size: var(--app-p2-font-size); margin-top: 0.25rem; }
      .button-row { display: flex; justify-content: flex-end; gap: 0.5rem; padding-top: 1rem; border-top: 1px solid var(--cds-global-color-gray-200, #cccccc); }
    `,
  ],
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
          <div class="field-readonly"><span class="field-label">地区</span><span class="field-value">{{ regionName() || '-' }}</span></div>
          <div class="field-readonly"><span class="field-label">行政区域代码</span><span class="field-value">{{ regionCode() || '-' }}</span></div>
          <div class="field-readonly"><span class="field-label">联系人</span><span class="field-value">{{ contactPerson() || '-' }}</span></div>
          <div class="field-readonly"><span class="field-label">联系电话</span><span class="field-value">{{ contactPhone() || '-' }}</span></div>
          <div class="field-readonly full-width"><span class="field-label">备注</span><span class="field-value">{{ note() || '-' }}</span></div>
        </div>
      } @else {
        <div class="form-grid">
          <clr-input-container>
            <label>客户名称 *</label>
            <input clrInput type="text" [value]="customerName()" (input)="customerName.set(toVal($event))" placeholder="请输入客户名称" />
          </clr-input-container>

          <div class="region-field">
            <app-region-cascader
              [regions]="regions()"
              [provinceId]="regionPath().provinceId"
              [cityId]="regionPath().cityId"
              [districtId]="regionPath().districtId"
              [error]="regionError()"
              [disabled]="regionsLoading()"
              (regionChange)="onRegionChange($event)"
            ></app-region-cascader>
          </div>

          <clr-input-container>
            <label>联系人</label>
            <input clrInput type="text" [value]="contactPerson()" (input)="contactPerson.set(toVal($event))" placeholder="请输入联系人" />
          </clr-input-container>

          <clr-input-container>
            <label>联系电话</label>
            <input clrInput type="text" [value]="contactPhone()" (input)="contactPhone.set(toVal($event))" placeholder="请输入联系电话" />
          </clr-input-container>

          <clr-textarea-container class="full-width">
            <label>备注</label>
            <textarea clrTextarea [value]="note()" (input)="note.set(toVal($event))" placeholder="请输入备注" rows="3"></textarea>
          </clr-textarea-container>
        </div>

        @if (validationError()) {
          <div class="error-text">{{ validationError() }}</div>
        }

        <div class="button-row">
          <button type="button" class="btn btn-outline" (click)="onCancel()">取消</button>
          <button type="button" class="btn btn-primary" [disabled]="saving() || regionsLoading()" (click)="onSave()">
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
  readonly validationError = signal('');
  readonly regionError = signal('');
  readonly regions = signal<ClarityRegion[]>([]);

  readonly customerName = signal('');
  readonly regionName = signal('');
  readonly regionCode = signal('');
  readonly contactPerson = signal('');
  readonly contactPhone = signal('');
  readonly note = signal('');
  readonly version = signal<number | undefined>(undefined);
  readonly regionPath = signal<RegionPath>({ provinceId: '', cityId: '', districtId: '' });

  private readonly original = signal<Record<string, string>>({});
  private readonly originalVersion = signal<number | undefined>(undefined);

  readonly source = computed(() => this.detail() ?? this.item());
  readonly isNew = computed(() => !this.source());
  readonly canEdit = computed(() => this.isNew() || this.auth.hasPermission('customer:update'));
  readonly isEditing = signal(true);
  readonly headerTitle = computed(() => this.isNew() ? '新建客户' : (this.isEditing() ? '编辑客户' : '客户详情'));
  readonly headerReadOnly = computed(() => !this.isEditing() || !this.canEdit());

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
      this.isEditing.set(!row || this.auth.hasPermission('customer:update'));
      if (!this.regions().length) this.loadRegions();
    });
  }

  private resetForm(row: CustomerRow | null): void {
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
    this.validationError.set('');
    this.regionError.set('');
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
    this.regionError.set('');
  }

  onEdit(): void {
    if (this.canEdit()) this.isEditing.set(true);
  }

  toVal(event: Event): string { return (event.target as HTMLInputElement).value; }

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
    this.resetForm(this.source());
    this.isEditing.set(!this.source() || this.auth.hasPermission('customer:update'));
    if (this.source()) this.isEditing.set(false);
    else this.closed.emit();
  }

  onSave(): void {
    this.validationError.set('');
    if (!this.customerName().trim()) {
      this.validationError.set('客户名称不能为空');
      return;
    }
    if (!this.regionCode()) {
      this.regionError.set('请选择地区');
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
        if (!this.isNew() && result && typeof result === 'object' && 'version' in result) {
          this.version.set(result.version);
          this.originalVersion.set(result.version);
        }
        this.notification.success(this.isNew() ? '客户创建成功' : '客户信息已更新');
        this.saving.set(false);
        this.saved.emit();
      })
      .catch((error: unknown) => {
        handleAsyncError(error, this.notification);
        this.saving.set(false);
      });
  }
}
