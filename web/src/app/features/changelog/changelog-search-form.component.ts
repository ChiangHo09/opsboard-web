import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ClrFormsModule } from '@clr/angular/forms';
import { ChangelogSearchParams } from './changelog-api.service';
import { SysCodeApiService, SysCodeRow } from '../../features/settings/sys-code-api.service';

@Component({
  selector: 'app-changelog-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrSelectModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .search-form { padding: 0; display: flex; flex-direction: column; gap: .5rem; }
      ::ng-deep .search-form clr-input-container,
      ::ng-deep .search-form clr-select-container,
      ::ng-deep .search-form .clr-form-control {
        margin-top: 0 !important;
        width: 100%;
        max-width: 100%;
      }
      ::ng-deep .search-form .clr-control-container,
      ::ng-deep .search-form .clr-input-wrapper,
      ::ng-deep .search-form .clr-select-wrapper {
        width: 100% !important;
        max-width: 100% !important;
      }
      ::ng-deep .search-form .clr-input,
      ::ng-deep .search-form .clr-select {
        width: 100% !important;
        max-width: 100% !important;
      }
      ::ng-deep .search-form clr-input-container,
      ::ng-deep .search-form clr-select-container {
        display: flex;
        flex-direction: column;
      }
      ::ng-deep .search-form .clr-input,
      ::ng-deep .search-form .clr-select,
      ::ng-deep .search-form input[type='date'] {
        display: flex;
      }
    `
  ],
  template: `
    <div class="search-form">
      <clr-input-container>
        <label>客户名称</label>
        <input clrInput type="text" [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" />
      </clr-input-container>
      <clr-select-container>
        <label>更新类型</label>
        <select clrSelect [ngModel]="values().updateType" (ngModelChange)="updateField('updateType', $event)">
          <option value="">全部</option>
          @for (t of updateTypes(); track t.codeValue) {
            <option [value]="t.codeValue">{{ t.codeLabel }}</option>
          }
        </select>
      </clr-select-container>
      <clr-select-container>
        <label>状态</label>
        <select clrSelect [ngModel]="values().status" (ngModelChange)="updateField('status', $event)">
          <option value="">全部</option>
          @for (s of taskStatuses(); track s.codeValue) {
            <option [value]="s.codeValue">{{ s.codeLabel }}</option>
          }
        </select>
      </clr-select-container>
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

  async ngOnInit(): Promise<void> {
    const [types, statuses] = await Promise.all([
      this.sysCodeApi.getByType('changelog_type'),
      this.sysCodeApi.getByType('task_status'),
    ]);
    this.updateTypes.set(types);
    this.taskStatuses.set(statuses);
  }

  updateField(field: keyof ChangelogSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
