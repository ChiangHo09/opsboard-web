import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ClrIcon } from '@clr/angular';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { ProjectsApiService, ProjectRow, ProjectSearchParams } from './projects-api.service';
import { ProjectsSearchFormComponent } from './projects-search-form.component';
import { ProjectDetailContentComponent } from './project-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';

@Component({
  selector: 'app-projects-page',
  standalone: true,
  imports: [BaseListPageComponent, ClrIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-base-list-page
      [title]="'项目'"
      [columns]="columns"
      [fetchPage]="fetchPageFn"
      [deleteItem]="deleteFn"
      [SearchFormComponent]="SearchFormType"
      [DetailContentComponent]="DetailType"
      [fetchDetail]="fetchDetailFn"
      [detailForNew]="true"
      [initialSearchParams]="initialParams"
      [canAdd]="auth.hasPermission('project:create')"
      [canDelete]="auth.hasPermission('project:delete')"
      [canViewDetail]="auth.hasPermission('project:view_detail')"
      [canExport]="false"
      [actionColumnTemplate]="rowActionsTpl()"
    />

    <ng-template #actionsTpl let-row let-requestDelete="requestDelete">
      @if (auth.hasPermission('project:delete')) {
        <button class="btn btn-icon btn-danger" type="button" title="删除" (click)="requestDelete?.(row); $event.stopPropagation()">
          <cds-icon shape="trash" size="16"></cds-icon>
        </button>
      }
    </ng-template>

    <ng-template #deploymentTypeTpl let-row>
      <span class="tag" [class.tag-primary]="deploymentTypeClass(row.deploymentType) === 'primary'" [class.tag-info]="deploymentTypeClass(row.deploymentType) === 'info'" [class.tag-success]="deploymentTypeClass(row.deploymentType) === 'success'" [class.tag-warning]="deploymentTypeClass(row.deploymentType) === 'warning'">
        {{ deploymentTypeLabel(row.deploymentType) }}
      </span>
    </ng-template>
  `,
  styles: [`
    :host { display: block; }
    .btn-danger { color: var(--cds-alias-status-danger-shade); }
    .btn-icon { background: none; border: none; cursor: pointer; padding: 2px; min-width: auto; min-height: auto; }
    .tag { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: var(--app-p2-font-size); line-height: 18px; font-weight: var(--cds-alias-typography-font-weight-medium); }
    .tag-primary { background: var(--app-color-action-100, #e5f3f8); color: var(--app-color-action-900, #004b6b); }
    .tag-info { background: var(--app-color-info-50, #e5f3ff); color: var(--cds-alias-status-info-dark, #004b6b); }
    .tag-success { background: var(--app-color-success-50, #e3f8e5); color: var(--cds-alias-status-success-dark, #266900); }
    .tag-warning { background: var(--app-color-warning-50, #fff3cd); color: var(--cds-alias-status-warning-dark, #664d03); }
  `]
})
export class ProjectsPageComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(ProjectsApiService);
  private readonly sysCodeApi = inject(SysCodeApiService);
  readonly SearchFormType = ProjectsSearchFormComponent;
  readonly DetailType = ProjectDetailContentComponent;
  readonly deploymentTypes = signal<SysCodeRow[]>([]);
  readonly rowActionsTpl = viewChild<TemplateRef<{ $implicit: ProjectRow }>>('actionsTpl');
  readonly deploymentTypeTpl = viewChild<TemplateRef<{ $implicit: ProjectRow }>>('deploymentTypeTpl');

  readonly initialParams: ProjectSearchParams = { customerName: '', projectName: '', deploymentType: '' };

  readonly columns: DataGridColumn<ProjectRow>[] = [
    { id: 'customerName', label: '客户名称', field: 'customerName', width: '250px' },
    { id: 'projectName', label: '项目名称', field: 'projectName', width: '250px' },
    { id: 'deploymentType', label: '部署类型', field: 'deploymentType', width: '120px', template: this.deploymentTypeTpl() },
    { id: 'description', label: '项目描述', field: 'description' }
  ];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: ProjectSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, params);

  readonly deleteFn = (id: string) => this.api.deleteById(id);
  readonly fetchDetailFn = (id: string) => this.api.fetchById(id);

  constructor() {
    this.sysCodeApi.getByType('project_deployment_type').then((types) => this.deploymentTypes.set(types));
  }

  deploymentTypeLabel(value: string): string {
    const fallback: Record<string, string> = { network: '网络版', standalone: '单机版' };
    return (this.deploymentTypes().find((item) => item.codeValue === value)?.codeLabel ?? fallback[value] ?? value) || '未设置';
  }

  deploymentTypeClass(value: string): string {
    const type = value.toLowerCase();
    if (type.includes('private') || type === 'network') return 'primary';
    if (type.includes('public')) return 'success';
    if (type.includes('hybrid')) return 'warning';
    return 'info';
  }
}
