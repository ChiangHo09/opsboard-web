import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';
import { ClrFormsModule } from '@clr/angular/forms';
import { TicketSearchParams } from './ticket-api.service';

@Component({
  selector: 'app-ticket-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, CustomSelectComponent, ClrFormsModule],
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
      ::ng-deep .search-form .clr-input-group,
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
        <label>客户名称</label>
        <input clrInput type="text" [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" />
      </clr-input-container>
      <div class="clr-form-control" style="display: flex; flex-direction: column;">
        <label class="clr-control-label">工单类型</label>
        <div class="clr-control-container">
          <app-custom-select
            [options]="ticketTypeOptions"
            valueKey="value"
            labelKey="label"
            [value]="values().ticketType"
            (valueChange)="updateField('ticketType', $event)"
            placeholder="全部"
          ></app-custom-select>
        </div>
      </div>
      <div class="clr-form-control" style="display: flex; flex-direction: column;">
        <label class="clr-control-label">状态</label>
        <div class="clr-control-container">
          <app-custom-select
            [options]="statusOptions"
            valueKey="value"
            labelKey="label"
            [value]="values().status"
            (valueChange)="updateField('status', $event)"
            placeholder="全部"
          ></app-custom-select>
        </div>
      </div>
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

  readonly ticketTypeOptions = [
    { value: '', label: '全部' },
    { value: '更新', label: '更新' },
    { value: '备份', label: '备份' },
    { value: '巡检', label: '巡检' },
  ];

  readonly statusOptions = [
    { value: '', label: '全部' },
    { value: '完成', label: '完成' },
    { value: '挂起', label: '挂起' },
  ];
  readonly values = input.required<TicketSearchParams>();
  readonly onChange = input.required<(v: TicketSearchParams) => void>();

  updateField(field: keyof TicketSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
