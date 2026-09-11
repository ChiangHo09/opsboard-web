import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TicketSearchParams } from './ticket-api.service';

@Component({
  selector: 'app-ticket-search-form',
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
        font-size: var(--app-p2-font-size); font-weight: var(--cds-alias-typography-font-weight-semibold);
        margin-bottom: 0.375rem;
        color: var(--cds-global-color-gray-700, #565656);
      }
      .form-group input, .form-group select {
        padding: 0.5rem 0.75rem; font-size: var(--app-p0-font-size);
        border: 1px solid var(--cds-global-color-gray-400, #9a9a9a); border-radius: 4px;
        background: white;
      }
      .form-group input:focus, .form-group select:focus {
        outline: none;
        border-color: var(--app-color-action-600, #0072a3);
      }
    `
  ],
  template: `
    <div class="search-form">
      <div class="form-group">
        <label>客户名称</label>
        <input [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" />
      </div>
      <div class="form-group">
        <label>工单类型</label>
        <select [ngModel]="values().ticketType" (ngModelChange)="updateField('ticketType', $event)">
          <option value="">全部</option>
          <option value="更新">更新</option>
          <option value="备份">备份</option>
          <option value="巡检">巡检</option>
        </select>
      </div>
      <div class="form-group">
        <label>状态</label>
        <select [ngModel]="values().status" (ngModelChange)="updateField('status', $event)">
          <option value="">全部</option>
          <option value="完成">完成</option>
          <option value="挂起">挂起</option>
        </select>
      </div>
      <div class="form-group">
        <label>起始时间</label>
        <input type="date" [ngModel]="values().startTime" (ngModelChange)="updateField('startTime', $event)" />
      </div>
      <div class="form-group">
        <label>截止时间</label>
        <input type="date" [ngModel]="values().endTime" (ngModelChange)="updateField('endTime', $event)" />
      </div>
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
