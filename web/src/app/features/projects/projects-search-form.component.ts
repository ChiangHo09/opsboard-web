import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ProjectSearchParams } from './projects-api.service';

@Component({
  selector: 'app-projects-search-form',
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
        <label>项目名称</label>
        <input [ngModel]="values().projectName" (ngModelChange)="updateField('projectName', $event)" />
      </div>
      <div class="form-group">
        <label>部署类型</label>
        <select [ngModel]="values().deploymentType" (ngModelChange)="updateField('deploymentType', $event)">
          <option value="">全部</option>
          <option value="网络版">网络版</option>
          <option value="单机版">单机版</option>
        </select>
      </div>
    </div>
  `
})
export class ProjectsSearchFormComponent {
  readonly values = input.required<ProjectSearchParams>();
  readonly onChange = input.required<(v: ProjectSearchParams) => void>();

  updateField(field: keyof ProjectSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
