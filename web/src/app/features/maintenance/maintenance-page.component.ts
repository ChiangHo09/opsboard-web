import {
  ChangeDetectionStrategy,
  Component,
  inject,
  viewChild,
  TemplateRef,
  effect,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { DataGridColumn } from '../../shared/components/base-list-page.component';
import { AuthService } from '../../core/auth/auth.service';
import { MaintenanceApiService, MaintenanceRow, MaintenanceSearchParams } from './maintenance-api.service';
import { MaintenanceSearchFormComponent } from './maintenance-search-form.component';
import { MaintenanceDetailContentComponent } from './maintenance-detail-content.component';
import { BaseListPageComponent } from '../../shared/components/base-list-page.component';
import { RowActionsComponent } from '../../shared/components/row-actions.component';
import { RowActionButtonComponent } from '../../shared/components/row-action-button.component';
import { JumpFilterBarComponent } from '../../shared/components/jump-filter-bar.component';

@Component({
  selector: 'app-maintenance-page',
  standalone: true,
  imports: [BaseListPageComponent, DatePipe, RowActionsComponent, RowActionButtonComponent, JumpFilterBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #jumpFilterTpl>
      <app-jump-filter-bar
        [jumpId]="jumpId()"
        messagePrefix="当前正在查看特定工单关联的记录"
        jumpIdLabel="记录 ID"
        (clearAll)="onClearJumpId()"
      />
    </ng-template>
    <app-base-list-page
      [title]="'维护任务'"
      [columns]="columns"
      [fetchPage]="fetchPageFn"
      [fetchDetail]="fetchDetailFn"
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
      [actionColumnTemplate]="rowActionsTpl()"
      [filterBar]="jumpFilterTpl"
    />

    <ng-template #actionsTpl let-row let-requestDelete="requestDelete">
      <app-row-actions>
        @if (auth.hasPermission('maintenance:complete')) {
          <app-row-action-btn
            [icon]="row.status === '完成' ? 'minus-circle' : 'success-standard'"
            [title]="row.status === '完成' ? '取消完成' : '标记为完成'"
            [colorClass]="row.status === '完成' ? 'row-action-btn--warning' : 'row-action-btn--success'"
            (btnClick)="toggleStatus(row)"
          ></app-row-action-btn>
        }
        @if (auth.hasPermission('maintenance:delete')) {
          <app-row-action-btn
            icon="trash"
            title="删除"
            ariaLabel="删除维护任务"
            colorClass="row-action-btn--danger"
            (btnClick)="requestDelete?.(row)"
          ></app-row-action-btn>
        }
      </app-row-actions>
    </ng-template>

    <ng-template #statusTpl let-row>
      @if (row.status === '完成') {
        <span class="tag tag-success">完成</span>
      } @else if (row.status === '挂起') {
        <span class="tag tag-warning">挂起</span>
      } @else {
        <span class="tag">{{ row.status || '未知' }}</span>
      }
    </ng-template>

    <ng-template #typeTpl let-row>
      <span class="tag tag-info">{{ row.type }}</span>
    </ng-template>

    <ng-template #timeTpl let-row>
      {{ row.publicationTime | date:'yyyy/MM/dd' }}
    </ng-template>
  `,
  styles: [`
    :host { display: block; }
    .tag {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: var(--app-p2-font-size);
      line-height: 18px;
      font-weight: var(--cds-alias-typography-font-weight-medium);
    }
    .tag-success {
      background-color: var(--app-color-success-50, #e3f8e5);
      color: var(--cds-alias-status-success-dark, #266900);
    }
    .tag-warning {
      background-color: var(--app-color-warning-50, #fff3cd);
      color: var(--cds-alias-status-warning-dark, #664d03);
    }
    .tag-info {
      background-color: var(--app-color-action-50, #e3eaf0);
      color: var(--app-color-action-900, #00394e);
    }
  `],
})
export class MaintenancePageComponent {
  readonly auth = inject(AuthService);
  private readonly api = inject(MaintenanceApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly SearchFormType = MaintenanceSearchFormComponent;
  readonly DetailType = MaintenanceDetailContentComponent;

  /** 「跳转到源」过滤：按记录 ID 精确过滤列表 */
  readonly jumpId = signal<string>('');

  /** 待触发的新建弹窗 */
  readonly pendingNew = signal(false);

  readonly rowActionsTpl = viewChild<TemplateRef<{ $implicit: MaintenanceRow }>>('actionsTpl');
  readonly rowStatusTpl = viewChild<TemplateRef<{ $implicit: MaintenanceRow }>>('statusTpl');
  readonly rowTypeTpl = viewChild<TemplateRef<{ $implicit: MaintenanceRow }>>('typeTpl');
  readonly rowTimeTpl = viewChild<TemplateRef<{ $implicit: MaintenanceRow }>>('timeTpl');
  readonly listPage = viewChild(BaseListPageComponent);

  readonly initialParams: MaintenanceSearchParams = {
    target: '',
    type: '',
    status: '',
    startTime: '',
    endTime: ''
  };

  readonly columns: DataGridColumn<MaintenanceRow>[] = [
    { id: 'regionName', label: '地区', field: 'regionName', width: '18%' },
    { id: 'customerName', label: '客户名称', field: 'customerName', width: '18%' },
    { id: 'target', label: '目标对象', field: 'target', width: '12%' },
    { id: 'type', label: '类型', width: '8%' },
    { id: 'status', label: '状态', width: '8%' },
    { id: 'publicationTime', label: '发布时间', width: '10%' },
    { id: 'taskName', label: '详情', field: 'taskName' }
  ];

  readonly fetchPageFn = (page: number, rowsPerPage: number, params: MaintenanceSearchParams) =>
    this.api.fetchAll(page, rowsPerPage, { ...params, id: this.jumpId() || undefined });

  readonly fetchDetailFn = (id: string) => this.api.fetchById(id);

  readonly deleteFn = (id: string) => this.api.deleteById(id);

  readonly exportFn = (params: MaintenanceSearchParams) =>
    this.api.export({ ...params, id: this.jumpId() || undefined });

  onClearJumpId(): void {
    this.jumpId.set('');
    // 静默更新地址栏，移除 query 参数，杜绝路由导航与滚动重置
    const url = window.location.pathname;
    window.history.replaceState(null, '', url);
    this.listPage()?.loadData();
  }

  constructor() {
    this.route.queryParams.subscribe((params) => {
      const j = params['jumpId'];
      if (j) {
        this.jumpId.set(j);
      }
      if (params['new'] === '1') {
        this.pendingNew.set(true);
        const url = window.location.pathname;
        window.history.replaceState(null, '', url);
      }
    });

    effect(() => {
      const pending = this.pendingNew();
      const lp = this.listPage();
      if (pending && lp) {
        setTimeout(() => {
          lp.onAddClick();
          this.pendingNew.set(false);
        }, 0);
      }
    });

    effect(() => {
      const s = this.rowStatusTpl();
      const t = this.rowTypeTpl();
      const p = this.rowTimeTpl();
      if (s) {
        const col = this.columns.find(c => c.id === 'status');
        if (col) col.template = s;
      }
      if (t) {
        const col = this.columns.find(c => c.id === 'type');
        if (col) col.template = t;
      }
      if (p) {
        const col = this.columns.find(c => c.id === 'publicationTime');
        if (col) col.template = p;
      }
    });
  }

  async toggleStatus(row: MaintenanceRow): Promise<void> {
    try {
      if (row.status === '完成') {
        await this.api.markAsPending(row.id);
      } else {
        await this.api.markAsCompleted(row.id);
      }
    } catch {
      /* error handled by notification in BaseListPage if needed */
    }
  }
}
