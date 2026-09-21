import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';
import { CustomerSearchParams } from './customers-api.service';

@Component({
  selector: 'app-customers-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .search-form { padding: 0; display: flex; flex-direction: column; gap: .5rem; }
      ::ng-deep .search-form clr-input-container,
      ::ng-deep .search-form clr-select-container,
      ::ng-deep .search-form .clr-form-control {
        margin-top: 0 !important;
        width: 100%;
        max-width: 100%;
      }
      ::ng-deep .search-form .clr-control-container,
      ::ng-deep .search-form .clr-input-wrapper,
      ::ng-deep .search-form .clr-input-group,
      ::ng-deep .search-form .clr-select-wrapper {
        width: 100% !important;
        max-width: 100% !important;
      }
      ::ng-deep .search-form .clr-input,
      ::ng-deep .search-form .clr-select {
        width: 100% !important;
        max-width: 100% !important;
      }
      ::ng-deep .search-form clr-input-container,
      ::ng-deep .search-form clr-select-container {
        display: flex;
        flex-direction: column;
      }
      ::ng-deep .search-form .clr-input,
      ::ng-deep .search-form .clr-select,
      ::ng-deep .search-form input[type='date'] {
        display: flex;
      }
      ::ng-deep .search-form input[type="date"] {
        position: relative;
      }
      ::ng-deep .search-form input[type="date"]::-webkit-calendar-picker-indicator {
        position: absolute;
        right: 0;
        cursor: pointer;
      }
    `
  ],
  template: `
    <div class="search-form">
      <clr-input-container>
        <label>地区</label>
        <input clrInput type="text" [ngModel]="values().regionName" (ngModelChange)="updateField('regionName', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>客户名称</label>
        <input clrInput type="text" [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>联系人</label>
        <input clrInput type="text" [ngModel]="values().contactPerson" (ngModelChange)="updateField('contactPerson', $event)" />
      </clr-input-container>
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
