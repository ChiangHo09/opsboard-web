import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';
import { SEARCH_FORM_STYLES } from '../../../shared/styles/search-form-styles';

export interface SysCodeSearchParams {
  type: string;
  name: string;
  label: string;
  value: string;
}

@Component({
  selector: 'app-sys-code-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [SEARCH_FORM_STYLES],
  template: `
    <div class="search-form">
      <clr-input-container>
        <label>归属模块</label>
        <input clrInput type="text" [ngModel]="values().type" (ngModelChange)="updateField('type', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>模块别名</label>
        <input clrInput type="text" [ngModel]="values().name" (ngModelChange)="updateField('name', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>显示标签</label>
        <input clrInput type="text" [ngModel]="values().label" (ngModelChange)="updateField('label', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>存储键值</label>
        <input clrInput type="text" [ngModel]="values().value" (ngModelChange)="updateField('value', $event)" />
      </clr-input-container>
    </div>
  `
})
export class SysCodeSearchFormComponent {
  readonly values = input.required<SysCodeSearchParams>();
  readonly onChange = input.required<(v: SysCodeSearchParams) => void>();

  updateField(field: keyof SysCodeSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
