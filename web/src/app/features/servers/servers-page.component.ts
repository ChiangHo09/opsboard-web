import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { NotificationService } from '../../core/notify/notification.service';
import { AuthService } from '../../core/auth/auth.service';
import { BaseListPageComponent, DataGridColumn } from '../../shared/components/base-list-page.component';
import { ServersApiService, ServerRow, ServerSearchParams } from './servers-api.service';
import { ServersSearchFormComponent } from './servers-search-form.component';

@Component({
  selector: 'app-servers-page',
  standalone: true,
  imports: [BaseListPageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-base-list-page
      [title]="'服务器'"
      [columns]="columns"
      [fetchPage]="fetchPageFn"
      [deleteItem]="deleteFn"
      [exportData]="exportFn"
      [SearchFormComponent]="SearchFormType"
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
  private readonly notification = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly SearchFormType = ServersSearchFormComponent;

  readonly initialParams: ServerSearchParams = {
    customerName: '',
    serverName: '',
    ip: '',
    role: '',
    status: ''
  };

  readonly columns: DataGridColumn<ServerRow>[] = [
    { id: 'serverName', label: '服务器名称', field: 'serverName', width: '350px' },
    { id: 'status', label: '状态', field: 'status', width: '100px', template: undefined! },
    { id: 'customerName', label: '所属客户', field: 'customerName', width: '250px' },
    { id: 'ip', label: 'IP 地址', field: 'ip', width: '130px' },
    { id: 'role', label: '角色', field: 'role', width: '100px' },
    { id: 'note', label: '使用备注', field: 'note' }
  ];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: ServerSearchParams) =>
    this.serversApi.fetchAll(page, rowsPerPage, params);

  readonly deleteFn = (id: string) => this.serversApi.deleteById(id);

  readonly exportFn = (params: ServerSearchParams) => this.serversApi.export(params);
}
