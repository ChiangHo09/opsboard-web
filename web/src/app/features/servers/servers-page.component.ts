import { AfterViewInit, ChangeDetectionStrategy, Component, TemplateRef, ViewChild, viewChild, effect, inject } from '@angular/core';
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
      <span class="label" [class]="statusClass(row.status)">{{ statusLabel(row.status) }}</span>
    </ng-template>

    <ng-template #roleTpl let-row>
      <app-tooltip-cell [content]="roleLabel(row.role)" />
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
export class ServersPageComponent {
  readonly auth = inject(AuthService);
  private readonly serversApi = inject(ServersApiService);
  private readonly sysCodeApi = inject(SysCodeApiService);

  readonly rowStatusTpl = viewChild<TemplateRef<{ $implicit: ServerRow }>>('statusTpl');
  readonly rowRoleTpl = viewChild<TemplateRef<{ $implicit: ServerRow }>>('roleTpl');
  readonly rowNoteTpl = viewChild<TemplateRef<{ $implicit: ServerRow }>>('noteTpl');

  readonly SearchFormType = ServersSearchFormComponent;
  readonly DetailType = ServerDetailContentComponent;
  readonly initialParams: ServerSearchParams = { customerName: '', serverName: '', ip: '', role: '', status: '' };
  private statusMap = new Map<string, SysCodeRow>();
  private roleMap = new Map<string, SysCodeRow>();

  readonly columns: DataGridColumn<ServerRow>[] = [
    { id: 'serverName', label: '服务器名称', field: 'serverName', width: '20%' },
    { id: 'status', label: '状态', field: 'status', width: '8%' },
    { id: 'customerName', label: '所属客户', field: 'customerName', width: '20%' },
    { id: 'ip', label: 'IP 地址', field: 'ip', width: '12%' },
    { id: 'role', label: '角色', field: 'role', width: '8%' },
    { id: 'note', label: '使用备注', field: 'note' }
  ];

  constructor() {
    this.sysCodeApi.getByType('sys_status').then((items) => {
      this.statusMap = new Map(items.map((item) => [item.codeValue, item]));
    });
    this.sysCodeApi.getByType('server_role').then((items) => {
      this.roleMap = new Map(items.map((item) => [item.codeValue, item]));
    });

    effect(() => {
      const s = this.rowStatusTpl();
      const r = this.rowRoleTpl();
      const n = this.rowNoteTpl();
      
      if (s) {
        const col = this.columns.find(c => c.id === 'status');
        if (col) col.template = s;
      }
      if (r) {
        const col = this.columns.find(c => c.id === 'role');
        if (col) col.template = r;
      }
      if (n) {
        const col = this.columns.find(c => c.id === 'note');
        if (col) col.template = n;
      }
    });
  }

  statusLabel(value: string): string { return (this.statusMap.get(value)?.codeLabel ?? value) || '-'; }
  roleLabel(value: string): string { return (this.roleMap.get(value)?.codeLabel ?? value) || '-'; }
  statusClass(value: string): string {
    const listClass = this.statusMap.get(value)?.listClass;
    if (listClass) {
      return `label-${listClass}`;
    }
    return value === '0' || value === '启用' ? 'label-success' : (value === '1' || value === '停用' ? 'label-danger' : 'label-default');
  }
  readonly fetchPageFn = (page: number, rowsPerPage: number, params: ServerSearchParams) => this.serversApi.fetchAll(page, rowsPerPage, params);
  readonly deleteFn = (id: string) => this.serversApi.deleteById(id);
  readonly fetchDetailFn = (id: string) => this.serversApi.fetchById(id);
  readonly exportFn = (params: ServerSearchParams) => this.serversApi.export(params);
}
