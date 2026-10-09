import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';
import { computed } from '@angular/core';
import { ClrFormsModule } from '@clr/angular/forms';
import { TodoSearchParams } from './todos-api.service';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';
import { SEARCH_FORM_STYLES } from '../../shared/styles/search-form-styles';

@Component({
  selector: 'app-todo-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, CustomSelectComponent, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [SEARCH_FORM_STYLES],
  template: `
    <div class="search-form">
      <clr-input-container>
        <label>客户名称</label>
        <input clrInput type="text" placeholder="搜索客户名称..." [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" />
      </clr-input-container>

      <div class="clr-form-control" style="display: flex; flex-direction: column;">
        <label class="clr-control-label">完成状态</label>
        <div class="clr-control-container">
          <app-custom-select
            [options]="statusOptions()"
            valueKey="codeValue"
            labelKey="codeLabel"
            [value]="values().status"
            (valueChange)="updateField('status', $event)"
            placeholder="全部状态"
          ></app-custom-select>
        </div>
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
    { codeLabel: '全部状态', codeValue: '' },
    ...this.taskStatuses()
  ]);

  async ngOnInit(): Promise<void> {
    // 失败时回退空选项（「全部状态」默认项仍可用），错误提示由 ApiClient 统一分流
    try {
      this.taskStatuses.set(await this.sysCodeApi.getByType('task_status'));
    } catch {
      this.taskStatuses.set([]);
    }
  }

  updateField(field: keyof TodoSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
