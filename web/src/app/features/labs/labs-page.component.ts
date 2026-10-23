import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { ClrTabsModule } from '@clr/angular/layout/tabs';
import { ClrIcon } from '@clr/angular';
import { AuthService } from '../../core/auth/auth.service';
import { PERMISSIONS } from '../../core/auth/permissions';
import {
  TAB_ACTIONS_CONTEXT,
  TabActionsContext
} from '../../shared/components/tab-actions.directive';
import { PageHeaderActionsComponent } from '../../shared/components/page-header-actions.component';
import { SqlToolTabComponent } from './sql-tool/sql-tool-tab.component';

interface TabDef {
  key: string;
  label: string;
  permission: string;
}

/**
 * 实验性功能页（t08）：clr-tabs 结构，SQL 查询工具为唯一 tab。
 * 完全沿用 settings-page 的 tabs 范式：visitedTabs + 权限过滤 + TAB_ACTIONS_CONTEXT。
 */
@Component({
  selector: 'app-labs-page',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    ClrTabsModule,
    ClrIcon,
    PageHeaderActionsComponent,
    SqlToolTabComponent
  ],
  providers: [{ provide: TAB_ACTIONS_CONTEXT, useExisting: LabsPageComponent }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="labs-page app-page-wrapper">
      <div class="page-header">
        <h2 class="page-title">实验性功能 (Labs)</h2>
        <app-page-header-actions>
          @if (activeActionsTemplate(); as tpl) {
            <ng-container *ngTemplateOutlet="tpl"></ng-container>
          }
        </app-page-header-actions>
      </div>
      @if (visibleTabs().length > 0) {
        <clr-tabs>
          @for (tab of visibleTabs(); track tab.key) {
            <clr-tab>
              <button clrTabLink (click)="onTabChange(tab.key)">
                {{ tab.label }}
              </button>
              <ng-template [clrIfActive]="activeKey() === tab.key">
                <clr-tab-content>
                  @if (visitedTabs().has(tab.key)) {
                    @switch (tab.key) {
                      @case ('sql') {
                        <app-sql-tool-tab />
                      }
                    }
                  }
                </clr-tab-content>
              </ng-template>
            </clr-tab>
          }
        </clr-tabs>
      } @else {
        <div class="no-access">
          <cds-icon shape="lock" size="24"></cds-icon>
          <p>您没有访问实验性功能（SQL 查询工具）的权限</p>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .labs-page {
        display: flex;
        flex-direction: column;
      }
      .page-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--app-spacing-2, 0.5rem);
      }
      .page-title {
        margin: 0;
        font-size: var(--app-h4-font-size);
        font-weight: var(--cds-alias-typography-font-weight-semibold, 600);
      }
      .no-access {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        flex: 1;
        gap: var(--app-spacing-3, 0.75rem);
        color: var(--cds-global-color-gray-600, #565656);
      }
      .no-access p {
        margin: 0;
      }
    `
  ]
})
export class LabsPageComponent implements TabActionsContext {
  private readonly auth = inject(AuthService);

  /** 当前激活 tab 注册到页面页头右侧的操作按钮模板 */
  readonly activeActionsTemplate = signal<TemplateRef<unknown> | null>(null);

  registerActionsTemplate(tpl: TemplateRef<unknown>): void {
    this.activeActionsTemplate.set(tpl);
  }

  unregisterActionsTemplate(tpl: TemplateRef<unknown>): void {
    if (this.activeActionsTemplate() === tpl) {
      this.activeActionsTemplate.set(null);
    }
  }

  protected readonly visitedTabs = signal<Set<string>>(new Set<string>());

  /** 当前激活的 tab key，驱动 *clrIfActive 渲染 */
  protected readonly activeKey = signal<string>('');

  protected readonly allTabs: TabDef[] = [
    { key: 'sql', label: 'SQL 查询工具', permission: PERMISSIONS.SQL_QUERY }
  ];

  protected readonly visibleTabs = computed(() =>
    this.allTabs.filter((t) => this.auth.hasPermission(t.permission))
  );

  constructor() {
    // activeKey 默认落到第一个可见 tab；无可见 tab 时保持空（由模板显示无权访问空状态）
    effect(() => {
      const tabs = this.visibleTabs();
      if (tabs.length > 0 && !tabs.some((t) => t.key === this.activeKey())) {
        this.activeKey.set(tabs[0].key);
        this.visitedTabs.update((s) => new Set(s).add(tabs[0].key));
      }
    });
  }

  onTabChange(key: string): void {
    this.activeKey.set(key);
    this.visitedTabs.update((s) => new Set(s).add(key));
  }
}
