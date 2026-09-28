import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  TemplateRef,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { NgTemplateOutlet } from '@angular/common';
import { ClrTabsModule } from '@clr/angular/layout/tabs';
import { AuthService } from '../../core/auth/auth.service';
import { PERMISSIONS } from '../../core/auth/permissions';
import { VersionLogApiService } from './version-log-api.service';
import {
  TAB_ACTIONS_CONTEXT,
  TabActionsContext,
} from '../../shared/components/tab-actions.directive';
import { PageHeaderActionsComponent } from '../../shared/components/page-header-actions.component';
import { UserTabComponent } from './tabs/user-tab.component';
import { PermissionTabComponent } from './tabs/permission-tab.component';
import { SysCodeTabComponent } from './tabs/sys-code-tab.component';
import { AuditLogTabComponent } from './tabs/audit-log-tab.component';
import { ErrorLogTabComponent } from './tabs/error-log-tab.component';
import { VersionLogTabComponent } from './tabs/version-log-tab.component';
import { AboutTabComponent } from './tabs/about-tab.component';
import { DeveloperOptionsTabComponent } from './tabs/developer-options-tab.component';

interface TabDef {
  key: string;
  label: string;
  permission: string;
}

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    ClrTabsModule,
    PageHeaderActionsComponent,
    UserTabComponent,
    PermissionTabComponent,
    SysCodeTabComponent,
    AuditLogTabComponent,
    ErrorLogTabComponent,
    VersionLogTabComponent,
    AboutTabComponent,
    DeveloperOptionsTabComponent,
  ],
  providers: [
    { provide: TAB_ACTIONS_CONTEXT, useExisting: SettingsPageComponent },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="settings-page app-page-wrapper">
      <div class="page-header">
        <h2 class="page-title">设置</h2>
        <app-page-header-actions>
          @if (activeActionsTemplate(); as tpl) {
            <ng-container *ngTemplateOutlet="tpl"></ng-container>
          }
        </app-page-header-actions>
      </div>
      <clr-tabs>
        @for (tab of visibleTabs(); track tab.key) {
          <clr-tab>
            <button clrTabLink (click)="onTabChange(tab.key)">
              {{ tab.label }}
              @if (tab.key === 'errors') {
                <span class="badge badge-info">BETA</span>
              }
            </button>
            <ng-template [clrIfActive]="activeKey() === tab.key">
              <clr-tab-content>
                @if (visitedTabs().has(tab.key)) {
                  @switch (tab.key) {
                    @case ('users') { <app-user-tab /> }
                    @case ('rbac') { <app-permission-tab /> }
                    @case ('syscode') { <app-sys-code-tab /> }
                    @case ('logs') { <app-audit-log-tab /> }
                    @case ('errors') { <app-error-log-tab /> }
                    @case ('dev') { <app-developer-options-tab /> }
                    @case ('version') { <app-version-log-tab /> }
                    @case ('about') {
                      <app-about-tab [latestVersion]="latestVersion()" [latestBuildDate]="latestBuildDate()" />
                    }
                  }
                }
              </clr-tab-content>
            </ng-template>
          </clr-tab>
        }
      </clr-tabs>
    </section>
  `,
  styles: [
    `
      .settings-page {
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
    `,
  ],
})
export class SettingsPageComponent implements TabActionsContext {
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly versionLogApi = inject(VersionLogApiService);

  readonly latestVersion = signal('');
  readonly latestBuildDate = signal('');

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
    { key: 'users', label: '用户管理', permission: PERMISSIONS.SETTINGS_USER },
    { key: 'rbac', label: '权限管理', permission: PERMISSIONS.SETTINGS_RBAC },
    { key: 'syscode', label: '代码表维护', permission: PERMISSIONS.SETTINGS_SYSCODE },
    { key: 'logs', label: '系统日志', permission: PERMISSIONS.SETTINGS_LOGS },
    { key: 'errors', label: '错误日志', permission: PERMISSIONS.SETTINGS_ERRORS },
    { key: 'dev', label: '开发人员选项', permission: PERMISSIONS.SETTINGS_DEV },
    { key: 'version', label: '版本变更', permission: PERMISSIONS.SETTINGS_VERSION },
    { key: 'about', label: '关于', permission: PERMISSIONS.SETTINGS_ABOUT },
  ];

  protected readonly visibleTabs = computed(() =>
    this.allTabs.filter((t) => this.auth.hasPermission(t.permission))
  );

  private readonly tabParam = toSignal(
    this.route.paramMap.pipe(map((p) => p.get('tab') ?? '')),
    { initialValue: '' }
  );

  constructor() {
    // activeKey 跟随路由 :tab 参数；无参数或非法值时回退第一个可见 tab
    effect(() => {
      const key = this.resolveActiveKey(this.tabParam());
      this.activeKey.set(key);
      this.visitedTabs.update((s) => new Set(s).add(key));
    });

    // AboutTab 契约：构建信息取版本日志最新一条（非构建时间戳）。
    // 仅有版本变更权限时才预取，避免无权限用户触发 403 全局错误提示。
    if (this.auth.hasPermission(PERMISSIONS.SETTINGS_VERSION)) {
      this.versionLogApi
        .getList({ page: 1, pageSize: 1 })
        .then((result) => {
          const latest = result.data[0];
          if (latest) {
            this.latestVersion.set(latest.version);
            this.latestBuildDate.set(latest.buildDate);
          }
        })
        .catch(() => {
          // 版本日志不可用时不阻塞设置页
        });
    }
  }

  private resolveActiveKey(param: string): string {
    const tabs = this.visibleTabs();
    if (param && tabs.some((t) => t.key === param)) return param;
    return tabs[0]?.key ?? this.allTabs[0]?.key ?? 'users';
  }

  onTabChange(key: string): void {
    this.activeKey.set(key);
    this.visitedTabs.update((s) => new Set(s).add(key));
  }
}
