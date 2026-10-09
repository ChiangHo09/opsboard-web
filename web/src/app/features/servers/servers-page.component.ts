import { AfterViewInit, ChangeDetectionStrategy, Component, TemplateRef, ViewChild, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { BaseListPageComponent, DataGridColumn } from '../../shared/components/base-list-page.component';
import { TooltipCellComponent } from '../../shared/components/tooltip-cell.component';
import { ServersApiService, ServerRow, ServerSearchParams } from './servers-api.service';
import { ServersSearchFormComponent } from './servers-search-form.component';
import { ServerDetailContentComponent } from './server-detail-content.component';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';
import { RowActionsComponent } from '../../shared/components/row-actions.component';
import { RowActionButtonComponent } from '../../shared/components/row-action-button.component';

@Component({
  selector: 'app-servers-page',
  standalone: true,
  imports: [BaseListPageComponent, TooltipCellComponent, RowActionsComponent, RowActionButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #actionsTpl let-row let-requestDelete="requestDelete">
      <app-row-actions>
        @if (auth.hasPermission('server:delete')) {
          <app-row-action-btn
            icon="trash"
            title="删除"
            ariaLabel="删除服务器"
            colorClass="row-action-btn--danger"
            (btnClick)="requestDelete?.(row)"
          ></app-row-action-btn>
        }
      </app-row-actions>
    </ng-template>

    <ng-template #statusTpl let-row>
      <span class="label" [class]="statusClass(row)">{{ statusLabel(row) }}</span>
    </ng-template>

    <ng-template #roleTpl let-row>
      <app-tooltip-cell [content]="roleLabel(row)" />
    </ng-template>

    <ng-template #noteTpl let-row>
      <app-tooltip-cell [content]="row.note || '-'" />
    </ng-template>

    <app-base-list-page
      [title]="'服务器'"
      [columns]="columns"
      [actionColumnTemplate]="actionsTpl"
      [fetchPage]="fetchPageFn"
      [deleteItem]="deleteFn"
      [exportData]="exportFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailType"
      [fetchDetail]="fetchDetailFn"
      [detailForNew]="true"
      [initialSearchParams]="initialParams"
      [canAdd]="auth.hasPermission('server:create')"
      [canDelete]="auth.hasPermission('server:delete')"
      [canExport]="auth.hasPermission('server:export')"
      [canViewDetail]="auth.hasPermission('server:view_detail')"
    />
  `
})
export class ServersPageComponent implements AfterViewInit {
  readonly auth = inject(AuthService);
  private readonly serversApi = inject(ServersApiService);
  private readonly sysCodeApi = inject(SysCodeApiService);

  @ViewChild('statusTpl', { static: true }) statusTpl!: TemplateRef<{ $implicit: ServerRow }>;
  @ViewChild('roleTpl', { static: true }) roleTpl!: TemplateRef<{ $implicit: ServerRow }>;
  @ViewChild('noteTpl', { static: true }) noteTpl!: TemplateRef<{ $implicit: ServerRow }>;

  readonly SearchFormType = ServersSearchFormComponent;
  readonly DetailType = ServerDetailContentComponent;
  readonly initialParams: ServerSearchParams = { customerName: '', serverName: '', ip: '', role: '', status: '', keyword: '' };
  private statusMap = new Map<string, SysCodeRow>();
  private roleMap = new Map<string, SysCodeRow>();

  columns: DataGridColumn<ServerRow>[] = [];

  constructor() {
    // 失败时保留空字典（标签回退原始值），错误提示由 ApiClient 统一分流
    this.sysCodeApi
      .getByType('sys_status')
      .then((items) => {
        this.statusMap = new Map(items.map((item) => [item.codeValue, item]));
      })
      .catch(() => undefined);
    this.sysCodeApi
      .getByType('server_role')
      .then((items) => {
        this.roleMap = new Map(items.map((item) => [item.codeValue, item]));
      })
      .catch(() => undefined);
  }

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'serverName', label: '服务器名称', field: 'serverName', width: '20%' },
      { id: 'status', label: '状态', width: '8%', template: this.statusTpl },
      { id: 'customerName', label: '所属客户', field: 'customerName', width: '20%' },
      { id: 'ip', label: 'IP 地址', field: 'ip', width: '12%' },
      { id: 'role', label: '角色', width: '8%', template: this.roleTpl },
      { id: 'note', label: '使用备注', template: this.noteTpl }
    ];
  }

  statusLabel(row: ServerRow): string {
    if (row.statusName) return row.statusName;
    const code = this.statusMap.get(row.status)?.codeLabel;
    if (code) return code;
    return row.status === '1' || row.status === '启用' ? '启用' : (row.status === '0' || row.status === '停用' ? '停用' : (row.status || '-'));
  }

  roleLabel(row: ServerRow): string {
    if (row.roleName) return row.roleName;
    return (this.roleMap.get(row.role)?.codeLabel ?? row.role) || '-';
  }

  statusClass(row: ServerRow): string {
    const listClass = this.statusMap.get(row.status)?.listClass;
    if (listClass) {
      return `label-${listClass}`;
    }
    return row.status === '1' || row.status === '启用' ? 'label-success' : 'label-danger';
  }

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: ServerSearchParams) => this.serversApi.fetchAll(page, rowsPerPage, params);
  readonly deleteFn = (id: string) => this.serversApi.deleteById(id);
  readonly fetchDetailFn = (id: string) => this.serversApi.fetchById(id);
  readonly exportFn = (params: ServerSearchParams) => this.serversApi.export(params);
}
