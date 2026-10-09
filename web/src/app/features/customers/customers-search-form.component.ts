import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';
import { CustomerSearchParams } from './customers-api.service';
import { SEARCH_FORM_STYLES } from '../../shared/styles/search-form-styles';

@Component({
  selector: 'app-customers-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [SEARCH_FORM_STYLES],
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
