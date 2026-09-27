import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';

export interface ErrorLogSearchParams {
  source: string;
  level: string;
  keyword: string;
  startTime: string;
  endTime: string;
}

@Component({
  selector: 'app-error-log-search-form',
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
      <clr-select-container>
        <label>来源</label>
        <select clrSelect [ngModel]="values().source" (ngModelChange)="updateField('source', $event)">
          <option value="">全部</option>
          <option value="frontend">前端</option>
          <option value="backend">后端</option>
        </select>
      </clr-select-container>
      <clr-select-container>
        <label>级别</label>
        <select clrSelect [ngModel]="values().level" (ngModelChange)="updateField('level', $event)">
          <option value="">全部</option>
          <option value="error">错误</option>
          <option value="warning">警告</option>
        </select>
      </clr-select-container>
      <clr-input-container>
        <label>关键字</label>
        <input clrInput type="text" [ngModel]="values().keyword" (ngModelChange)="updateField('keyword', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>开始日期</label>
        <input clrInput type="date" [ngModel]="values().startTime" (ngModelChange)="updateField('startTime', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>结束日期</label>
        <input clrInput type="date" [ngModel]="values().endTime" (ngModelChange)="updateField('endTime', $event)" />
      </clr-input-container>
    </div>
  `
})
export class ErrorLogSearchFormComponent {
  readonly values = input.required<ErrorLogSearchParams>();
  readonly onChange = input.required<(v: ErrorLogSearchParams) => void>();

  updateField(field: keyof ErrorLogSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
