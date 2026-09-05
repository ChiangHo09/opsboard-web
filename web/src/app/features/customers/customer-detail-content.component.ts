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
import { DetailHeaderComponent } from '../../shared/components/detail-header.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { NotificationService } from '../../core/notify/notification.service';
import { handleAsyncError } from '../../shared/utils/error-handler';
import { CustomersApiService, CustomerRow } from './customers-api.service';

@Component({
  selector: 'app-customer-detail-content',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrFormsModule, DetailHeaderComponent, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .detail-content {
      display: flex;
      flex-direction: column;
      gap: 1rem;
      padding: 1rem;
    }
    .form-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.75rem;
    }
    @media (max-width: 600px) {
      .form-grid { grid-template-columns: 1fr; }
    }
    .full-width { grid-column: 1 / -1; }
    .field-readonly {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      padding: 0.5rem 0;
    }
    .field-label {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--clr-color-neutral-600, #565656);
      text-transform: uppercase;
    }
    .field-value { font-size: 0.875rem; }
    .error-text {
      color: var(--clr-color-danger-600, #e62700);
      font-size: 0.75rem;
      margin-top: 0.25rem;
    }
    .button-row {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      padding-top: 1rem;
      border-top: 1px solid var(--clr-color-neutral-200, #cccccc);
    }
  `],
  template: `
    <div class="detail-content">
      <app-detail-header
        [title]="headerTitle()"
        [isSaving]="saving()"
        (closeClick)="onCancel()"
        (saveClick)="onSave()"
      ></app-detail-header>

      <div class="form-grid">
        <clr-input-container>
          <label>客户名称 *</label>
          <input clrInput type="text" [value]="customerName()" (input)="customerName.set(toInputValue($event))" placeholder="请输入客户名称" />
        </clr-input-container>

        <clr-input-container>
          <label>地区 *</label>
          <input clrInput type="text" [value]="regionName()" (input)="regionName.set(toInputValue($event))" placeholder="请输入地区" />
        </clr-input-container>

        <clr-input-container>
          <label>联系人</label>
          <input clrInput type="text" [value]="contactPerson()" (input)="contactPerson.set(toInputValue($event))" placeholder="请输入联系人" />
        </clr-input-container>

        <clr-input-container>
          <label>联系电话</label>
          <input clrInput type="text" [value]="contactPhone()" (input)="contactPhone.set(toInputValue($event))" placeholder="请输入联系电话" />
        </clr-input-container>

        <clr-input-container class="full-width">
          <label>备注</label>
          <input clrInput type="text" [value]="note()" (input)="note.set(toInputValue($event))" placeholder="请输入备注" />
        </clr-input-container>
      </div>

      @if (validationError()) {
        <div class="error-text">{{ validationError() }}</div>
      }

      <div class="button-row">
        <button type="button" class="btn btn-outline" (click)="onCancel()">取消</button>
        <button type="button" class="btn btn-primary" [disabled]="saving()" (click)="onSave()">
          {{ saving() ? '保存中...' : (isNew() ? '创建' : '保存') }}
        </button>
      </div>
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
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly api = inject(CustomersApiService);
  private readonly notification = inject(NotificationService);

  readonly saving = signal(false);
  readonly showUnsavedConfirm = signal(false);
  readonly validationError = signal('');

  readonly customerName = signal('');
  readonly regionName = signal('');
  readonly regionCode = signal('');
  readonly contactPerson = signal('');
  readonly contactPhone = signal('');
  readonly note = signal('');

  private readonly original = signal<Record<string, string>>({});

  readonly isNew = computed(() => !this.item());

  readonly headerTitle = computed(() => this.isNew() ? '新建客户' : '编辑客户');

  private hasChanges = computed(() => {
    const orig = this.original();
    return (
      this.customerName() !== (orig['customerName'] ?? '') ||
      this.regionName() !== (orig['regionName'] ?? '') ||
      this.contactPerson() !== (orig['contactPerson'] ?? '') ||
      this.contactPhone() !== (orig['contactPhone'] ?? '') ||
      this.note() !== (orig['note'] ?? '')
    );
  });

  constructor() {
    effect(() => {
      const row = this.item();
      if (row) {
        this.customerName.set(row.customerName);
        this.regionName.set(row.regionName);
        this.regionCode.set(row.regionCode);
        this.contactPerson.set(row.contactPerson);
        this.contactPhone.set(row.contactPhone);
        this.note.set(row.note);
        this.original.set({
          customerName: row.customerName,
          regionName: row.regionName,
          contactPerson: row.contactPerson,
          contactPhone: row.contactPhone,
          note: row.note,
        });
      } else {
        this.customerName.set('');
        this.regionName.set('');
        this.regionCode.set('');
        this.contactPerson.set('');
        this.contactPhone.set('');
        this.note.set('');
        this.original.set({});
      }
      this.validationError.set('');
    });
  }

  toInputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  onCancel(): void {
    if (this.hasChanges()) {
      this.showUnsavedConfirm.set(true);
    } else {
      this.closed.emit();
    }
  }

  confirmDiscard(): void {
    this.showUnsavedConfirm.set(false);
    this.closed.emit();
  }

  onSave(): void {
    this.validationError.set('');
    if (!this.customerName().trim()) {
      this.validationError.set('客户名称不能为空');
      return;
    }
    if (!this.regionName().trim()) {
      this.validationError.set('地区不能为空');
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
    };

    const row = this.item();
    const promise = this.isNew()
      ? this.api.create(data)
      : this.api.update(row!.id, { ...data, id: row!.id });

    promise
      .then(() => {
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
