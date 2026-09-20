import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrFormsModule } from '@clr/angular/forms';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';
import { TodoSearchParams } from './todos-api.service';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';

@Component({
  selector: 'app-todo-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrFormsModule, CustomSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .search-form { padding: 0; }
      .form-control-block { margin-top: var(--app-spacing-3, 0.75rem); }
      .custom-select-label {
        font-size: var(--app-p2-font-size, 0.8125rem);
        color: var(--cds-alias-typography-color-neutral, #565656);
        margin-bottom: var(--app-spacing-1, 0.25rem);
        display: block;
      }
    `
  ],
  template: `
    <div class="search-form">
      <clr-input-container>
        <label>客户名称</label>
        <input clrInput type="text" placeholder="搜索客户名称..." [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" />
      </clr-input-container>

      <div class="form-control-block">
        <label class="custom-select-label">完成状态</label>
        <app-custom-select
          [options]="statusOptions()"
          valueKey="value"
          labelKey="label"
          [value]="values().status"
          (valueChange)="updateField('status', $event)"
          placeholder="全部状态"
        />
      </div>
    </div>
  `
})
export class TodoSearchFormComponent implements OnInit {
  readonly values = input.required<TodoSearchParams>();
  readonly onChange = input.required<(v: TodoSearchParams) => void>();

  private readonly sysCodeApi = inject(SysCodeApiService);

  /** 完成状态选项：动态加载 sys_code 字典 task_status（挂起/完成），禁止硬编码 */
  readonly taskStatuses = signal<SysCodeRow[]>([]);

  readonly statusOptions = computed(() => [
    { label: '全部状态', value: '' },
    ...this.taskStatuses().map((s) => ({ label: s.codeLabel, value: s.codeValue })),
  ]);

  async ngOnInit(): Promise<void> {
    this.taskStatuses.set(await this.sysCodeApi.getByType('task_status'));
  }

  updateField(field: keyof TodoSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
