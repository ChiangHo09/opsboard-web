import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChangelogSearchParams } from './changelog-api.service';

@Component({
  selector: 'app-changelog-search-form',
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
          <label>更新类型</label>
          <input [ngModel]="values().updateType" (ngModelChange)="updateField('updateType', $event)" (keydown.enter)="onSearch()" />
        </div>
        <div class="form-group">
          <label>状态</label>
          <select [ngModel]="values().status" (ngModelChange)="updateField('status', $event)">
            <option value="">全部</option>
            <option value="完成">完成</option>
            <option value="挂起">挂起</option>
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>起始时间</label>
          <input type="date" [ngModel]="values().startTime" (ngModelChange)="updateField('startTime', $event)" />
        </div>
        <div class="form-group">
          <label>截止时间</label>
          <input type="date" [ngModel]="values().endTime" (ngModelChange)="updateField('endTime', $event)" />
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>更新内容</label>
          <input [ngModel]="values().updateContent" (ngModelChange)="updateField('updateContent', $event)" (keydown.enter)="onSearch()" />
        </div>
      </div>
      <div class="btn-row">
        <button type="button" class="btn-outline" (click)="onReset()">重置</button>
        <button type="button" class="btn-primary" (click)="onSearch()">搜索</button>
      </div>
    </div>
  `
})
export class ChangelogSearchFormComponent {
  readonly values = input.required<ChangelogSearchParams>();
  readonly onChange = input.required<(v: ChangelogSearchParams) => void>();
  readonly onSearch = input.required<() => void>();
  readonly onReset = input.required<() => void>();

  updateField(field: keyof ChangelogSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
