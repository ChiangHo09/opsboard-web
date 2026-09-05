import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { MaintenanceApiService, MaintenanceRow, MaintenanceSearchParams } from './maintenance-api.service';
import { MaintenanceSearchFormComponent } from './maintenance-search-form.component';
import { MaintenanceDetailContentComponent } from './maintenance-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';

@Component({
  selector: 'app-maintenance-page',
  standalone: true,
  imports: [BaseListPageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-base-list-page
      [title]="'维护任务'"
      [columns]="columns"
      [fetchPage]="fetchPageFn"
      [deleteItem]="deleteFn"
      [exportData]="exportFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailType"
      [detailForNew]="true"
      [initialSearchParams]="initialParams"
      [canAdd]="auth.hasPermission('maintenance:create')"
      [canDelete]="auth.hasPermission('maintenance:delete')"
      [canViewDetail]="auth.hasPermission('maintenance:view_detail')"
      [canExport]="auth.hasPermission('maintenance:export')"
    />
  `
})
export class MaintenancePageComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(MaintenanceApiService);

  readonly SearchFormType = MaintenanceSearchFormComponent;
  readonly DetailType = MaintenanceDetailContentComponent;

  readonly initialParams: MaintenanceSearchParams = {
    target: '',
    type: '',
    status: '',
    startTime: '',
    endTime: ''
  };

  readonly columns: DataGridColumn<MaintenanceRow>[] = [
    { id: 'regionName', label: '地区', field: 'regionName', width: '220px' },
    { id: 'customerName', label: '客户名称', field: 'customerName', width: '250px' },
    { id: 'target', label: '目标对象', field: 'target', width: '150px' },
    { id: 'type', label: '类型', field: 'type', width: '100px' },
    { id: 'status', label: '状态', field: 'status', width: '100px' },
    { id: 'publicationTime', label: '发布时间', field: 'publicationTime', width: '100px' },
    { id: 'taskName', label: '详情', field: 'taskName' }
  ];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: MaintenanceSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, params);

  readonly deleteFn = (id: string) => this.api.deleteById(id);

  readonly exportFn = (params: MaintenanceSearchParams) => this.api.export(params);
}
