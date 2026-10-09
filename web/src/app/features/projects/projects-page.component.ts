import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  ViewChild,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { ProjectsApiService, ProjectRow, ProjectSearchParams } from './projects-api.service';
import { ProjectsSearchFormComponent } from './projects-search-form.component';
import { ProjectDetailContentComponent } from './project-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { RowActionsComponent } from '../../shared/components/row-actions.component';
import { RowActionButtonComponent } from '../../shared/components/row-action-button.component';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';

@Component({
  selector: 'app-projects-page',
  standalone: true,
  imports: [BaseListPageComponent, RowActionsComponent, RowActionButtonComponent],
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
      <app-row-actions>
        @if (auth.hasPermission('project:delete')) {
          <app-row-action-btn
            icon="trash"
            title="删除"
            ariaLabel="删除项目"
            colorClass="row-action-btn--danger"
            (btnClick)="requestDelete?.(row)"
          ></app-row-action-btn>
        }
      </app-row-actions>
    </ng-template>

    <ng-template #deploymentTypeTpl let-row>
      <span class="label" [class]="deploymentTypeClass(row.deploymentType)">
        {{ deploymentTypeLabel(row) }}
      </span>
    </ng-template>
  `,
  styles: [`
    :host { display: block; }
  `]
})
export class ProjectsPageComponent implements AfterViewInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ProjectsApiService);
  private readonly sysCodeApi = inject(SysCodeApiService);
  readonly SearchFormType = ProjectsSearchFormComponent;
  readonly DetailType = ProjectDetailContentComponent;
  readonly deploymentTypes = signal<SysCodeRow[]>([]);
  readonly rowActionsTpl = viewChild<TemplateRef<{ $implicit: ProjectRow }>>('actionsTpl');
  @ViewChild('deploymentTypeTpl', { static: true }) deploymentTypeTpl!: TemplateRef<{ $implicit: ProjectRow }>;

  readonly initialParams: ProjectSearchParams = { customerName: '', projectName: '', deploymentType: '', keyword: '' };

  columns: DataGridColumn<ProjectRow>[] = [];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: ProjectSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, params);

  readonly deleteFn = (id: string) => this.api.deleteById(id);
  readonly fetchDetailFn = (id: string) => this.api.fetchById(id);

  constructor() {
    // 失败时保留空字典（标签回退原始值），错误提示由 ApiClient 统一分流
    this.sysCodeApi
      .getByType('project_deployment_type')
      .then((types) => this.deploymentTypes.set(types))
      .catch(() => this.deploymentTypes.set([]));
  }

  ngAfterViewInit(): void {
    this.columns = [
      { id: 'customerName', label: '客户名称', field: 'customerName', width: '25%' },
      { id: 'projectName', label: '项目名称', field: 'projectName', width: '25%' },
      { id: 'deploymentType', label: '部署类型', field: 'deploymentType', width: '14%', template: this.deploymentTypeTpl },
      { id: 'description', label: '项目描述', field: 'description' }
    ];
  }

  deploymentTypeLabel(row: ProjectRow): string {
    if (row.deploymentTypeName) return row.deploymentTypeName;
    const found = this.deploymentTypes().find((item) => item.codeValue === row.deploymentType);
    return found?.codeLabel || row.deploymentType || '未设置';
  }

  deploymentTypeClass(value: string): string {
    const type = (value || '').toLowerCase();
    if (type.includes('private') || type === 'network') return 'label-purple';
    if (type.includes('public')) return 'label-success';
    if (type.includes('hybrid')) return 'label-warning';
    return 'label-info';
  }
}
