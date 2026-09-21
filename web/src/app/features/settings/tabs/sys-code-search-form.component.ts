import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';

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
  styles: [
    `
      .search-form { padding: 0; display: flex; flex-direction: column; gap: .5rem; }
      ::ng-deep .search-form clr-input-container,
      ::ng-deep .search-form clr-select-container {
        display: flex;
        flex-direction: column;
        width: 100%;
        max-width: 100%;
      }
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
      ::ng-deep .search-form .clr-select,
      ::ng-deep .search-form input[type="date"] {
        display: flex;
        width: 100% !important;
        max-width: 100% !important;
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
