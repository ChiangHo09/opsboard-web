import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ClrFormsModule } from '@clr/angular/forms';
import { TicketSearchParams } from './ticket-api.service';

@Component({
  selector: 'app-ticket-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrSelectModule, ClrFormsModule],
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
    `
  ],
  template: `
    <div class="search-form">
      <clr-input-container>
        <label>客户名称</label>
        <input clrInput type="text" [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" />
      </clr-input-container>
      <clr-select-container>
        <label>工单类型</label>
        <select clrSelect [ngModel]="values().ticketType" (ngModelChange)="updateField('ticketType', $event)">
          <option value="">全部</option>
          <option value="更新">更新</option>
          <option value="备份">备份</option>
          <option value="巡检">巡检</option>
        </select>
      </clr-select-container>
      <clr-select-container>
        <label>状态</label>
        <select clrSelect [ngModel]="values().status" (ngModelChange)="updateField('status', $event)">
          <option value="">全部</option>
          <option value="完成">完成</option>
          <option value="挂起">挂起</option>
        </select>
      </clr-select-container>
      <clr-input-container>
        <label>起始时间</label>
        <input clrInput type="date" [ngModel]="values().startTime" (ngModelChange)="updateField('startTime', $event)" />
      </clr-input-container>
      <clr-input-container>
        <label>截止时间</label>
        <input clrInput type="date" [ngModel]="values().endTime" (ngModelChange)="updateField('endTime', $event)" />
      </clr-input-container>
    </div>
  `
})
export class TicketSearchFormComponent {
  readonly values = input.required<TicketSearchParams>();
  readonly onChange = input.required<(v: TicketSearchParams) => void>();

  updateField(field: keyof TicketSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
