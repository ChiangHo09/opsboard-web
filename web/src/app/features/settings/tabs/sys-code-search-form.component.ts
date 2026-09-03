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
      .search-form { padding: 0.75rem; }
      .form-row { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
      .form-group { display: flex; flex-direction: column; min-width: 140px; flex: 1; }
      .form-group label { font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem; text-transform: uppercase; }
      .form-group input {
        padding: 0.375rem 0.5rem; font-size: 0.8125rem;
        border: 1px solid var(--clr-color-neutral-400, #9a9a9a); border-radius: 3px;
      }
    `
  ],
  template: `
    <div class="search-form">
      <div class="form-row">
        <div class="form-group">
          <label>归属模块</label>
          <input [ngModel]="values().type" (ngModelChange)="updateField('type', $event)" (keydown.enter)="onSearch()" />
        </div>
        <div class="form-group">
          <label>模块别名</label>
          <input [ngModel]="values().name" (ngModelChange)="updateField('name', $event)" (keydown.enter)="onSearch()" />
        </div>
        <div class="form-group">
          <label>显示标签</label>
          <input [ngModel]="values().label" (ngModelChange)="updateField('label', $event)" (keydown.enter)="onSearch()" />
        </div>
        <div class="form-group">
          <label>存储键值</label>
          <input [ngModel]="values().value" (ngModelChange)="updateField('value', $event)" (keydown.enter)="onSearch()" />
        </div>
      </div>
    </div>
  `
})
export class SysCodeSearchFormComponent {
  readonly values = input.required<SysCodeSearchParams>();
  readonly onChange = input.required<(v: SysCodeSearchParams) => void>();
  readonly onSearch = input.required<() => void>();
  readonly onReset = input.required<() => void>();

  updateField(field: keyof SysCodeSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
