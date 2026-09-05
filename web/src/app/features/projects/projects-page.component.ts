import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { ProjectsApiService, ProjectRow, ProjectSearchParams } from './projects-api.service';
import { ProjectsSearchFormComponent } from './projects-search-form.component';
import { ProjectDetailContentComponent } from './project-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';

@Component({
  selector: 'app-projects-page',
  standalone: true,
  imports: [BaseListPageComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-base-list-page
      [title]="'项目'"
      [columns]="columns"
      [fetchPage]="fetchPageFn"
      [deleteItem]="deleteFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailType"
      [detailForNew]="true"
      [initialSearchParams]="initialParams"
      [canAdd]="auth.hasPermission('project:create')"
      [canDelete]="auth.hasPermission('project:delete')"
      [canViewDetail]="auth.hasPermission('project:view_detail')"
      [canExport]="false"
    />
  `
})
export class ProjectsPageComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(ProjectsApiService);

  readonly SearchFormType = ProjectsSearchFormComponent;
  readonly DetailType = ProjectDetailContentComponent;

  readonly initialParams: ProjectSearchParams = {
    customerName: '',
    projectName: '',
    deploymentType: ''
  };

  readonly columns: DataGridColumn<ProjectRow>[] = [
    { id: 'customerName', label: '客户名称', field: 'customerName', width: '250px' },
    { id: 'projectName', label: '项目名称', field: 'projectName', width: '250px' },
    { id: 'deploymentType', label: '部署类型', field: 'deploymentType', width: '120px' },
    { id: 'description', label: '项目描述', field: 'description' }
  ];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: ProjectSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, params);

  readonly deleteFn = (id: string) => this.api.deleteById(id);
}
