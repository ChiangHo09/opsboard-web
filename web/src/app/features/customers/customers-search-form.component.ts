import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CustomerSearchParams } from './customers-api.service';

@Component({
  selector: 'app-customers-search-form',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .search-form { padding: 0; }
      .form-group {
        display: flex; flex-direction: column;
        margin-bottom: 1rem;
      }
      .form-group label {
        font-size: 0.75rem; font-weight: 600;
        margin-bottom: 0.375rem;
        color: var(--clr-color-neutral-700, #565656);
      }
      .form-group input {
        padding: 0.5rem 0.75rem; font-size: 0.875rem;
        border: 1px solid var(--clr-color-neutral-400, #9a9a9a); border-radius: 4px;
        background: white;
      }
      .form-group input:focus {
        outline: none;
        border-color: var(--clr-color-action-600, #0072a3);
      }
    `
  ],
  template: `
    <div class="search-form">
      <div class="form-group">
        <label>地区</label>
        <input [ngModel]="values().regionName" (ngModelChange)="updateField('regionName', $event)" />
      </div>
      <div class="form-group">
        <label>客户名称</label>
        <input [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" />
      </div>
      <div class="form-group">
        <label>联系人</label>
        <input [ngModel]="values().contactPerson" (ngModelChange)="updateField('contactPerson', $event)" />
      </div>
    </div>
  `
})
export class CustomersSearchFormComponent {
  readonly values = input.required<CustomerSearchParams>();
  readonly onChange = input.required<(v: CustomerSearchParams) => void>();

  updateField(field: keyof CustomerSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
