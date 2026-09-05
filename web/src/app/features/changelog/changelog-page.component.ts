import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { ChangelogApiService, ChangelogRow, ChangelogSearchParams } from './changelog-api.service';
import { ChangelogSearchFormComponent } from './changelog-search-form.component';
import { ChangelogDetailContentComponent } from './changelog-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';

@Component({
  selector: 'app-changelog-page',
  standalone: true,
  imports: [BaseListPageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-base-list-page
      [title]="'更新日志'"
      [columns]="columns"
      [fetchPage]="fetchPageFn"
      [deleteItem]="deleteFn"
      [exportData]="exportFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailType"
      [detailForNew]="true"
      [initialSearchParams]="initialParams"
      [canAdd]="auth.hasPermission('changelog:create')"
      [canDelete]="auth.hasPermission('changelog:delete')"
      [canViewDetail]="auth.hasPermission('changelog:view_detail')"
      [canExport]="auth.hasPermission('changelog:export')"
    />
  `
})
export class ChangelogPageComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(ChangelogApiService);

  readonly SearchFormType = ChangelogSearchFormComponent;
  readonly DetailType = ChangelogDetailContentComponent;

  readonly initialParams: ChangelogSearchParams = {
    customerName: '',
    updateType: '',
    status: '',
    startTime: '',
    endTime: '',
    updateContent: ''
  };

  readonly columns: DataGridColumn<ChangelogRow>[] = [
    { id: 'customerName', label: '客户名称', field: 'customerName', width: '250px' },
    { id: 'updateType', label: '更新类型', field: 'updateType', width: '120px' },
    { id: 'status', label: '状态', field: 'status', width: '90px' },
    { id: 'updateTime', label: '发布时间', field: 'updateTime', width: '120px' },
    { id: 'updateContent', label: '更新内容', field: 'updateContent' }
  ];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: ChangelogSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, params);

  readonly deleteFn = (id: string) => this.api.deleteById(id);

  readonly exportFn = (params: ChangelogSearchParams) => this.api.export(params);
}
