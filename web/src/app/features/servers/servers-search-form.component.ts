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
      .search-form { padding: 0.75rem; }
      .form-row { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
      .form-group { display: flex; flex-direction: column; min-width: 140px; flex: 1; }
      .form-group label { font-size: 0.75rem; font-weight: 600; margin-bottom: 0.25rem; text-transform: uppercase; }
      .form-group input, .form-group select {
        padding: 0.375rem 0.5rem; font-size: 0.8125rem;
        border: 1px solid var(--clr-color-neutral-400, #9a9a9a); border-radius: 3px;
      }
      .btn-row { display: flex; gap: 0.5rem; justify-content: flex-end; }
      .btn-primary {
        padding: 0.375rem 1rem; font-size: 0.8125rem; color: #fff;
        background: var(--clr-color-action-600, #0072a3); border: none; border-radius: 3px; cursor: pointer;
      }
      .btn-primary:hover { background: var(--clr-color-action-700, #005f8b); }
      .btn-outline {
        padding: 0.375rem 1rem; font-size: 0.8125rem;
        border: 1px solid var(--clr-color-neutral-400, #9a9a9a); border-radius: 3px; cursor: pointer; background: #fff;
      }
    `
  ],
  template: `
    <div class="search-form">
      <div class="form-row">
        <div class="form-group">
          <label>客户名称</label>
          <input [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" (keydown.enter)="onSearch()" />
        </div>
        <div class="form-group">
          <label>服务器名称</label>
          <input [ngModel]="values().serverName" (ngModelChange)="updateField('serverName', $event)" (keydown.enter)="onSearch()" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>IP 地址</label>
          <input [ngModel]="values().ip" (ngModelChange)="updateField('ip', $event)" (keydown.enter)="onSearch()" />
        </div>
        <div class="form-group">
          <label>角色</label>
          <input [ngModel]="values().role" (ngModelChange)="updateField('role', $event)" (keydown.enter)="onSearch()" />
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
      <div class="btn-row">
        <button type="button" class="btn-outline" (click)="onReset()">重置</button>
        <button type="button" class="btn-primary" (click)="onSearch()">搜索</button>
      </div>
    </div>
  `
})
export class ServersSearchFormComponent {
  readonly values = input.required<ServerSearchParams>();
  readonly onChange = input.required<(v: ServerSearchParams) => void>();
  readonly onSearch = input.required<() => void>();
  readonly onReset = input.required<() => void>();

  updateField(field: keyof ServerSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
