import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';
import { computed } from '@angular/core';
import { ClrFormsModule } from '@clr/angular/forms';
import { ChangelogSearchParams } from './changelog-api.service';
import { SysCodeApiService, SysCodeRow } from '../../features/settings/sys-code-api.service';
import { SEARCH_FORM_STYLES } from '../../shared/styles/search-form-styles';

@Component({
  selector: 'app-changelog-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, CustomSelectComponent, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [SEARCH_FORM_STYLES],
  template: `
    <div class="search-form">
      <clr-input-container>
        <label>客户名称</label>
        <input clrInput type="text" [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" />
      </clr-input-container>
      <div class="clr-form-control" style="display: flex; flex-direction: column;">
        <label class="clr-control-label">更新类型</label>
        <div class="clr-control-container">
          <app-custom-select
            [options]="updateTypeOptions()"
            valueKey="codeValue"
            labelKey="codeLabel"
            [value]="values().updateType"
            (valueChange)="updateField('updateType', $event)"
            placeholder="全部"
          ></app-custom-select>
        </div>
      </div>
      <div class="clr-form-control" style="display: flex; flex-direction: column;">
        <label class="clr-control-label">状态</label>
        <div class="clr-control-container">
          <app-custom-select
            [options]="statusOptions()"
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
      <clr-input-container>
        <label>更新内容</label>
        <input clrInput type="text" [ngModel]="values().updateContent" (ngModelChange)="updateField('updateContent', $event)" />
      </clr-input-container>
    </div>
  `
})
export class ChangelogSearchFormComponent implements OnInit {
  readonly values = input.required<ChangelogSearchParams>();
  readonly onChange = input.required<(v: ChangelogSearchParams) => void>();

  private readonly sysCodeApi = inject(SysCodeApiService);

  readonly updateTypes = signal<SysCodeRow[]>([]);
  readonly taskStatuses = signal<SysCodeRow[]>([]);

  readonly updateTypeOptions = computed(() => [
    { codeLabel: '全部', codeValue: '' },
    ...this.updateTypes()
  ]);

  readonly statusOptions = computed(() => [
    { codeLabel: '全部', codeValue: '' },
    ...this.taskStatuses()
  ]);

  async ngOnInit(): Promise<void> {
    // 失败时回退空选项（「全部」默认项仍可用），错误提示由 ApiClient 统一分流
    try {
      const [types, statuses] = await Promise.all([
        this.sysCodeApi.getByType('changelog_type'),
        this.sysCodeApi.getByType('task_status'),
      ]);
      this.updateTypes.set(types);
      this.taskStatuses.set(statuses);
    } catch {
      this.updateTypes.set([]);
      this.taskStatuses.set([]);
    }
  }

  updateField(field: keyof ChangelogSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
