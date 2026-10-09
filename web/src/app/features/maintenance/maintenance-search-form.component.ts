import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ClrFormsModule } from '@clr/angular/forms';
import { MaintenanceSearchParams } from './maintenance-api.service';
import { SysCodeApiService, SysCodeRow } from '../../features/settings/sys-code-api.service';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';
import { SEARCH_FORM_STYLES } from '../../shared/styles/search-form-styles';

@Component({
  selector: 'app-maintenance-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrSelectModule, ClrFormsModule, CustomSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [SEARCH_FORM_STYLES],
  template: `
    <div class="search-form">
      <clr-input-container>
        <label>目标对象</label>
        <input clrInput type="text" [ngModel]="values().target" (ngModelChange)="updateField('target', $event)" />
      </clr-input-container>
      <div class="clr-form-control" style="display: flex; flex-direction: column;">
        <label class="clr-control-label">类型</label>
        <div class="clr-control-container">
          <app-custom-select
            [options]="taskTypeOptions()"
            valueKey="codeValue"
            labelKey="codeLabel"
            [value]="values().type"
            (valueChange)="updateField('type', $event)"
            placeholder="全部"
          ></app-custom-select>
        </div>
      </div>
      <div class="clr-form-control" style="display: flex; flex-direction: column;">
        <label class="clr-control-label">状态</label>
        <div class="clr-control-container">
          <app-custom-select
            [options]="taskStatusOptions()"
            valueKey="codeValue"
            labelKey="codeLabel"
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
export class MaintenanceSearchFormComponent implements OnInit {
  readonly values = input.required<MaintenanceSearchParams>();
  readonly onChange = input.required<(v: MaintenanceSearchParams) => void>();

  private readonly sysCodeApi = inject(SysCodeApiService);

  readonly taskTypes = signal<SysCodeRow[]>([]);
  readonly taskStatuses = signal<SysCodeRow[]>([]);

  readonly taskTypeOptions = computed(() => [{ codeValue: '', codeLabel: '全部' }, ...this.taskTypes()]);
  readonly taskStatusOptions = computed(() => [{ codeValue: '', codeLabel: '全部' }, ...this.taskStatuses()]);

  async ngOnInit(): Promise<void> {
    // 失败时回退空选项（「全部」默认项仍可用），错误提示由 ApiClient 统一分流
    try {
      const [types, statuses] = await Promise.all([
        this.sysCodeApi.getByType('maintenance_type'),
        this.sysCodeApi.getByType('task_status'),
      ]);
      this.taskTypes.set(types);
      this.taskStatuses.set(statuses);
    } catch {
      this.taskTypes.set([]);
      this.taskStatuses.set([]);
    }
  }

  updateField(field: keyof MaintenanceSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
