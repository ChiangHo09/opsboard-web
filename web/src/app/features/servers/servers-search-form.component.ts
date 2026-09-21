import { ChangeDetectionStrategy, Component, inject, input, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ServerSearchParams } from './servers-api.service';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';
import { CustomSelectComponent } from '../../shared/components/custom-select.component';

@Component({
  selector: 'app-servers-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrSelectModule, CustomSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="search-form">
      <clr-input-container><label>客户名称</label><input clrInput [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" /></clr-input-container>
      <clr-input-container><label>服务器名称</label><input clrInput [ngModel]="values().serverName" (ngModelChange)="updateField('serverName', $event)" /></clr-input-container>
      <clr-input-container><label>IP 地址</label><input clrInput [ngModel]="values().ip" (ngModelChange)="updateField('ip', $event)" /></clr-input-container>
      <div class="clr-form-control" style="display: flex; flex-direction: column;">
        <label class="clr-control-label">角色</label>
        <div class="clr-control-container">
          <app-custom-select
            [options]="roleOptions()"
            valueKey="codeValue"
            labelKey="codeLabel"
            [value]="values().role"
            (valueChange)="updateField('role', $event)"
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
    </div>
  `,
  styles: [`
    .search-form { display: flex; flex-direction: column; gap: .5rem; }
    ::ng-deep .search-form clr-input-container,
    ::ng-deep .search-form clr-select-container,
    ::ng-deep .search-form .clr-form-control {
      margin-top: 0 !important;
      width: 100%;
      max-width: 100%;
    }
    ::ng-deep .search-form .clr-control-container,
    ::ng-deep .search-form .clr-input-wrapper,
      ::ng-deep .search-form .clr-input-group,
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
      ::ng-deep .search-form input[type="date"] {
        position: relative;
      }
      ::ng-deep .search-form input[type="date"]::-webkit-calendar-picker-indicator {
        position: absolute;
        right: 0;
        cursor: pointer;
      }
  `]
})
export class ServersSearchFormComponent {
  readonly values = input.required<ServerSearchParams>();
  readonly onChange = input.required<(v: ServerSearchParams) => void>();
  readonly roles = signal<SysCodeRow[]>([]);
  readonly statuses = signal<SysCodeRow[]>([]);
  
  readonly roleOptions = computed(() => [{ codeValue: '', codeLabel: '全部' }, ...this.roles()]);
  readonly statusOptions = computed(() => [{ codeValue: '', codeLabel: '全部' }, ...this.statuses()]);
  
  private readonly sysCodeApi = inject(SysCodeApiService);

  constructor() {
    this.sysCodeApi.getByType('server_role').then((items) => this.roles.set(items));
    this.sysCodeApi.getByType('sys_status').then((items) => this.statuses.set(items));
  }

  updateField(field: keyof ServerSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
