import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface SysCodeSearchParams {
  type: string;
  name: string;
  label: string;
  value: string;
}

@Component({
  selector: 'app-sys-code-search-form',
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
        color: var(--cds-global-color-gray-700, #565656);
      }
      .form-group input {
        padding: 0.5rem 0.75rem; font-size: 0.875rem;
        border: 1px solid var(--cds-global-color-gray-400, #9a9a9a); border-radius: 4px;
        background: white;
      }
      .form-group input:focus {
        outline: none;
        border-color: var(--app-color-action-600, #0072a3);
      }
    `
  ],
  template: `
    <div class="search-form">
      <div class="form-group">
        <label>归属模块</label>
        <input [ngModel]="values().type" (ngModelChange)="updateField('type', $event)" />
      </div>
      <div class="form-group">
        <label>模块别名</label>
        <input [ngModel]="values().name" (ngModelChange)="updateField('name', $event)" />
      </div>
      <div class="form-group">
        <label>显示标签</label>
        <input [ngModel]="values().label" (ngModelChange)="updateField('label', $event)" />
      </div>
      <div class="form-group">
        <label>存储键值</label>
        <input [ngModel]="values().value" (ngModelChange)="updateField('value', $event)" />
      </div>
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
