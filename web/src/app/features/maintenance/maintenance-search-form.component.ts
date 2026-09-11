import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MaintenanceSearchParams } from './maintenance-api.service';
import { SysCodeApiService, SysCodeRow } from '../../features/settings/sys-code-api.service';

@Component({
  selector: 'app-maintenance-search-form',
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
        <label>目标对象</label>
        <input [ngModel]="values().target" (ngModelChange)="updateField('target', $event)" />
      </div>
      <div class="form-group">
        <label>类型</label>
        <select [ngModel]="values().type" (ngModelChange)="updateField('type', $event)">
          <option value="">全部</option>
          @for (t of taskTypes(); track t.codeValue) {
            <option [value]="t.codeValue">{{ t.codeLabel }}</option>
          }
        </select>
      </div>
      <div class="form-group">
        <label>状态</label>
        <select [ngModel]="values().status" (ngModelChange)="updateField('status', $event)">
          <option value="">全部</option>
          @for (s of taskStatuses(); track s.codeValue) {
            <option [value]="s.codeValue">{{ s.codeLabel }}</option>
          }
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
export class MaintenanceSearchFormComponent implements OnInit {
  readonly values = input.required<MaintenanceSearchParams>();
  readonly onChange = input.required<(v: MaintenanceSearchParams) => void>();

  private readonly sysCodeApi = inject(SysCodeApiService);

  readonly taskTypes = signal<SysCodeRow[]>([]);
  readonly taskStatuses = signal<SysCodeRow[]>([]);

  async ngOnInit(): Promise<void> {
    const [types, statuses] = await Promise.all([
      this.sysCodeApi.getByType('maintenance_type'),
      this.sysCodeApi.getByType('task_status'),
    ]);
    this.taskTypes.set(types);
    this.taskStatuses.set(statuses);
  }

  updateField(field: keyof MaintenanceSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
