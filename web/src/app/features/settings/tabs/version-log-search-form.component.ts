import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface VersionLogSearchParams {
  version: string;
  startTime: string;
  endTime: string;
  logContent: string;
}

@Component({
  selector: 'app-version-log-search-form',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="search-form">
      <div class="form-group">
        <label>版本号</label>
        <input [ngModel]="values().version" (ngModelChange)="updateField('version', $event)" />
      </div>
      <div class="form-group">
        <label>构建日期起始</label>
        <input type="date" [ngModel]="values().startTime" (ngModelChange)="updateField('startTime', $event)" />
      </div>
      <div class="form-group">
        <label>构建日期截止</label>
        <input type="date" [ngModel]="values().endTime" (ngModelChange)="updateField('endTime', $event)" />
      </div>
      <div class="form-group">
        <label>日志内容</label>
        <input [ngModel]="values().logContent" (ngModelChange)="updateField('logContent', $event)" />
      </div>
    </div>
  `,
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
    `,
  ],
})
export class VersionLogSearchFormComponent {
  readonly values = input.required<VersionLogSearchParams>();
  readonly onChange = input.required<(v: VersionLogSearchParams) => void>();

  updateField(field: keyof VersionLogSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
