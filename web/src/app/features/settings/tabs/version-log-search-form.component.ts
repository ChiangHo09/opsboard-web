import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';

export interface VersionLogSearchParams {
  version: string;
  startTime: string;
  endTime: string;
  logContent: string;
}

@Component({
  selector: 'app-version-log-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="search-form">
      <clr-input-container>
        <label>版本号</label>
        <input clrInput type="text" [ngModel]="values().version" (ngModelChange)="updateField('version', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>构建日期起始</label>
        <input clrInput type="date" [ngModel]="values().startTime" (ngModelChange)="updateField('startTime', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>构建日期截止</label>
        <input clrInput type="date" [ngModel]="values().endTime" (ngModelChange)="updateField('endTime', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>日志内容</label>
        <input clrInput type="text" [ngModel]="values().logContent" (ngModelChange)="updateField('logContent', $event)" />
      </clr-input-container>
    </div>
  `,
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
