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
      .search-form { padding: 0.75rem; }
      .form-row { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
      .form-group { display: flex; flex-direction: column; min-width: 140px; flex: 1; }
      .form-group label { font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem; text-transform: uppercase; }
      .form-group input {
        padding: 0.375rem 0.5rem; font-size: 0.8125rem;
        border: 1px solid var(--clr-color-neutral-400, #9a9a9a); border-radius: 3px;
      }
      .btn-row { display: flex; gap: 0.5rem; justify-content: flex-end; }
      .btn-primary {
        padding: 0.375rem 1rem; font-size: 0.8125rem; color: #fff;
        background: var(--clr-color-action-600, #0072a3); border: none; border-radius: 3px; cursor: pointer;
      }
      .btn-primary:hover { background: var(--clr-color-action-700, #005f8b); }
      .btn-outline {
        padding: 0.375rem 1rem; font-size: 0.8125rem;
        border: 1px solid var(--clr-color-neutral-400, #9a9a9a); border-radius: 3px; cursor: pointer; background: #fff;
      }
    `
  ],
  template: `
    <div class="search-form">
      <div class="form-row">
        <div class="form-group">
          <label>地区</label>
          <input [ngModel]="values().regionName" (ngModelChange)="updateField('regionName', $event)" (keydown.enter)="onSearch()" />
        </div>
        <div class="form-group">
          <label>客户名称</label>
          <input [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" (keydown.enter)="onSearch()" />
        </div>
        <div class="form-group">
          <label>联系人</label>
          <input [ngModel]="values().contactPerson" (ngModelChange)="updateField('contactPerson', $event)" (keydown.enter)="onSearch()" />
        </div>
      </div>
      <div class="btn-row">
        <button type="button" class="btn-outline" (click)="onReset()">重置</button>
        <button type="button" class="btn-primary" (click)="onSearch()">搜索</button>
      </div>
    </div>
  `
})
export class CustomersSearchFormComponent {
  readonly values = input.required<CustomerSearchParams>();
  readonly onChange = input.required<(v: CustomerSearchParams) => void>();
  readonly onSearch = input.required<() => void>();
  readonly onReset = input.required<() => void>();

  updateField(field: keyof CustomerSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
