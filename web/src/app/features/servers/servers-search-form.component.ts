import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ServerSearchParams } from './servers-api.service';

@Component({
  selector: 'app-servers-search-form',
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
        color: var(--clr-color-neutral-700, #565656);
      }
      .form-group input, .form-group select {
        padding: 0.5rem 0.75rem; font-size: 0.875rem;
        border: 1px solid var(--clr-color-neutral-400, #9a9a9a); border-radius: 4px;
        background: white;
      }
      .form-group input:focus, .form-group select:focus {
        outline: none;
        border-color: var(--clr-color-action-600, #0072a3);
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
        <label>服务器名称</label>
        <input [ngModel]="values().serverName" (ngModelChange)="updateField('serverName', $event)" />
      </div>
      <div class="form-group">
        <label>IP 地址</label>
        <input [ngModel]="values().ip" (ngModelChange)="updateField('ip', $event)" />
      </div>
      <div class="form-group">
        <label>角色</label>
        <input [ngModel]="values().role" (ngModelChange)="updateField('role', $event)" />
      </div>
      <div class="form-group">
        <label>状态</label>
        <select [ngModel]="values().status" (ngModelChange)="updateField('status', $event)">
          <option value="">全部</option>
          <option value="0">启用</option>
          <option value="1">停用</option>
        </select>
      </div>
    </div>
  `
})
export class ServersSearchFormComponent {
  readonly values = input.required<ServerSearchParams>();
  readonly onChange = input.required<(v: ServerSearchParams) => void>();

  updateField(field: keyof ServerSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
