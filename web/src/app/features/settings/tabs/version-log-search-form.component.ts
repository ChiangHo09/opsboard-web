import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';

export interface VersionLogSearchParams {
  version: string;
  startTime: string;
  endTime: string;
  logContent: string;
}

@Component({
  selector: 'app-version-log-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="search-form">
      <div class="form-row">
        <clr-input-container>
          <label>版本号</label>
          <input
            clrInput
            [ngModel]="values().version"
            (ngModelChange)="updateField('version', $event)"
            (keydown.enter)="onSearch()"
          />
        </clr-input-container>
        <clr-input-container>
          <label>构建日期起始</label>
          <input
            clrInput
            type="date"
            [ngModel]="values().startTime"
            (ngModelChange)="updateField('startTime', $event)"
          />
        </clr-input-container>
        <clr-input-container>
          <label>构建日期截止</label>
          <input
            clrInput
            type="date"
            [ngModel]="values().endTime"
            (ngModelChange)="updateField('endTime', $event)"
          />
        </clr-input-container>
      </div>
      <div class="form-row">
        <clr-input-container class="content-field">
          <label>日志内容</label>
          <input
            clrInput
            [ngModel]="values().logContent"
            (ngModelChange)="updateField('logContent', $event)"
            (keydown.enter)="onSearch()"
          />
        </clr-input-container>
      </div>
    </div>
  `,
  styles: [
    `
      .search-form {
        padding: 0.75rem;
      }
      .form-row {
        display: flex;
        gap: 0.5rem 1rem;
        flex-wrap: wrap;
      }
      .form-row clr-input-container {
        flex: 1;
        min-width: 180px;
      }
      .content-field {
        width: 100%;
      }
    `,
  ],
})
export class VersionLogSearchFormComponent {
  readonly values = input.required<VersionLogSearchParams>();
  readonly onChange = input.required<(v: VersionLogSearchParams) => void>();
  readonly onSearch = input.required<() => void>();
  readonly onReset = input.required<() => void>();

  updateField(field: keyof VersionLogSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
