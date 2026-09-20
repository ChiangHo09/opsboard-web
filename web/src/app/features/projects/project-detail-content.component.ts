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
import { RichTextEditorComponent } from '../../shared/components/rich-text-editor.component';
import { UnsavedChangesModalComponent } from '../../shared/components/unsaved-changes-modal.component';
import { DETAIL_FORM_STYLES } from '../../shared/styles/detail-form-styles';
import { NotificationService } from '../../core/notify/notification.service';
import { AuthService } from '../../core/auth/auth.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { ProjectsApiService, ProjectRow } from './projects-api.service';
import { CustomersApiService, CustomerRow } from '../customers/customers-api.service';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';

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
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    DETAIL_FORM_STYLES,
    `
      .form-grid {
        grid-template-rows: auto auto minmax(0, 1fr);
        flex: 1;
        min-height: 0;
      }
      @media (max-width: 600px) {
        .form-grid {
          grid-template-rows: auto auto auto minmax(0, 1fr);
        }
      }
      ::ng-deep .form-grid .clr-form-control,
      .custom-field {
        margin-top: var(--app-form-control-margin-top, 0px) !important;
        width: 100%;
      }
    `,
  ],
  template: `
    <form clrForm clrLayout="vertical" class="detail-content" (ngSubmit)="$event.preventDefault()">
      <div class="form-grid">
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

        <!-- 第 2 行：所属客户（可搜索下拉） + 部署类型（自定义下拉），各占 1/2 -->
        <app-searchable-combobox
          [items]="customers()"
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
  readonly isEditing = signal(false);
  readonly isNew = computed(() => !this.item());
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
      const row = this.item();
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
    Promise.all([
      this.customersApi.fetchAll(1, 1000, {
        regionName: '',
        customerName: '',
        contactPerson: '',
      }),
      this.sysCodeApi.getByType('project_deployment_type'),
    ])
      .then(([customers, types]) => {
        this.customers.set(customers.data);
        this.deploymentTypes.set(types);
        this.customersLoading.set(false);
        if (this.isNew() && !this.deploymentType() && types[0]) {
          const deploymentType = types[0].codeValue;
          this.deploymentType.set(deploymentType);
          this.original.update((value) => ({ ...value, deploymentType }));
        }
      })
      .catch((error: unknown) => {
        this.customersLoading.set(false);
        handleAsyncError(error, this.notification);
      });
  }

  toVal(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  onCustomerChange(id: string | null): void {
    const customer = this.customers().find((item) => item.id === id);
    this.customerId.set(id);
    this.customerName.set(customer?.customerName ?? '');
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
    const row = this.item();
    const request = this.isNew()
      ? this.api.create(payload).then(() => undefined)
      : this.api.update(row!.id, payload).then((result) => {
          if (result.version !== undefined) this.version.set(result.version);
        });
    request
      .then(() => {
        this.notification.success(this.isNew() ? '项目创建成功' : '项目信息已更新');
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
