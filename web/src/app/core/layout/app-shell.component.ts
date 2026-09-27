import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ClrMainContainerModule } from '@clr/angular/layout/main-container';
import { ClrNavigationModule } from '@clr/angular/layout/nav';
import { ClrVerticalNavModule } from '@clr/angular/layout/vertical-nav';
import { ClrIcon } from '@clr/angular/icon';
import { ClrDropdownModule } from '@clr/angular/popover/dropdown';
import { IdleTimeoutService } from '../auth/idle-timeout.service';
import { AuthService } from '../auth/auth.service';
import { PERMISSIONS, SETTINGS_RELATED_PERMISSIONS } from '../auth/permissions';
import { NavigationErrorService } from '../error/navigation-error.service';
import { ErrorFallbackComponent } from '../../shared/components/error-fallback.component';

export interface NavItem {
  label: string;
  path: string;
  icon: string;
  permission?: string;
}

export const MAIN_NAV_ITEMS: NavItem[] = [
  { label: '概览', path: '/app/dashboard', icon: 'vmw-app', permission: PERMISSIONS.MENU_DASHBOARD },
  { label: '更新日志', path: '/app/changelog', icon: 'history', permission: PERMISSIONS.MENU_CHANGELOG },
  { label: '维护任务', path: '/app/maintenance', icon: 'tasks', permission: PERMISSIONS.MENU_MAINTENANCE },
  { label: '待办事项', path: '/app/todos', icon: 'script-schedule', permission: PERMISSIONS.MENU_TODOS },
  { label: '工单', path: '/app/tickets', icon: 'clipboard', permission: PERMISSIONS.MENU_TICKETS },
  { label: '客户', path: '/app/customers', icon: 'users', permission: PERMISSIONS.MENU_CUSTOMERS },
  { label: '项目', path: '/app/projects', icon: 'bundle', permission: PERMISSIONS.MENU_PROJECTS },
  { label: '服务器', path: '/app/servers', icon: 'host', permission: PERMISSIONS.MENU_SERVERS },
];

const BOTTOM_NAV_ITEMS: NavItem[] = [
  { label: '统计信息', path: '/app/stats', icon: 'bar-chart', permission: PERMISSIONS.MENU_STATS },
  { label: '实验性功能', path: '/app/labs', icon: 'flask', permission: PERMISSIONS.MENU_LABS },
  { label: '设置', path: '/app/settings', icon: 'cog' },
];



@Component({
  selector: 'app-shell',
  imports: [
    FormsModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ClrMainContainerModule,
    ClrNavigationModule,
    ClrVerticalNavModule,
    ClrIcon,
    ClrDropdownModule,
    ErrorFallbackComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <clr-main-container>
      <clr-header class="header-6">
        <div class="branding">
          <a class="nav-link" routerLink="/app/dashboard">
            <img src="logo-header.svg" alt="logo" class="header-logo" />
            <span class="title">运维信息表</span>
          </a>
        </div>
        <form class="search" (submit)="$event.preventDefault()">
          <label>
            <input
              type="text"
              placeholder="在此处搜索..."
              [(ngModel)]="searchQuery"
              [ngModelOptions]="{ standalone: true }"
            />
          </label>
        </form>
        <div class="header-actions">
          <clr-dropdown class="dropdown">
            <button type="button" class="dropdown-toggle" clrDropdownTrigger>
              <cds-icon shape="user"></cds-icon>
              <span class="user-name">{{ userNickname() }}</span>
            </button>
            <clr-dropdown-menu *clrIfOpen [clrPosition]="'bottom-right'">
              <div class="dropdown-header-user">
                <div class="user-nickname">{{ userNickname() }}</div>
                <div class="user-username">{{ userName() }}</div>
              </div>
              <div class="dropdown-divider"></div>
              <button type="button" clrDropdownItem (click)="logout()">
                <cds-icon shape="logout"></cds-icon>
                退出登录
              </button>
            </clr-dropdown-menu>
          </clr-dropdown>
        </div>
      </clr-header>

      <div class="content-container">
        <clr-vertical-nav
          [class.is-collapsed]="navCollapsed()"
          [style.width.px]="navCollapsed() ? 48 : 240"
          [style.max-width.px]="navCollapsed() ? 48 : 240"
          (click)="onNavClick($event)"
        >
          @for (item of visibleMainNavItems(); track item.path) {
            <a
              clrVerticalNavLink
              [routerLink]="item.path"
              routerLinkActive="active"
            >
              <cds-icon clrVerticalNavIcon [shape]="item.icon"></cds-icon>
              {{ item.label }}
            </a>
          }
          @for (item of visibleBottomNavItems(); track item.path; let i = $index) {
            <a
              clrVerticalNavLink
              [routerLink]="item.path"
              routerLinkActive="active"
              [class]="'nav-link-bottom' + (i === 0 ? ' nav-link-first-bottom' : '')"
            >
              <cds-icon clrVerticalNavIcon [shape]="item.icon"></cds-icon>
              {{ item.label }}
            </a>
          }
          <button
            type="button"
            class="nav-link nav-toggle-custom"
            [class.is-collapsed]="navCollapsed()"
            (click)="navCollapsed.set(!navCollapsed())"
            [attr.aria-label]="navCollapsed() ? '展开导航' : '收起导航'"
          >
            <cds-icon clrVerticalNavIcon shape="angle-double" class="toggle-icon" [class.rotated]="navCollapsed()"></cds-icon>
          </button>
        </clr-vertical-nav>

        <div class="content-area">
          <div class="content-body" [class.has-nav-error]="navError.navigationError()">
            @if (navError.navigationError()) {
              <app-error-fallback variant="local" [hasRetry]="true" (retry)="onNavRetry()" />
            }
            <router-outlet />
          </div>
        </div>
      </div>
    </clr-main-container>
  `,
  styles: [
    `
      :host {
        display: block;
        height: 100vh;
      }
      .search {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: 1;
        max-width: 400px;
      }
      .search label {
        margin-bottom: 0;
        width: 100%;
      }
      .search input {
        height: var(--cds-global-space-11);
        width: 100%;
      }
      .header-logo {
        width: 28px;
        height: 28px;
        vertical-align: middle;
        margin-right: var(--app-spacing-2, 0.5rem);
      }
      .header-actions .dropdown-toggle {
        display: flex;
        align-items: center;
        gap: var(--app-spacing-1, 0.25rem);
        color: var(--clr-header-font-color);
      }
      .user-name {
        max-width: 10rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dropdown-header-user {
        padding: var(--app-spacing-1, 0.25rem)
          var(--app-spacing-2, 0.5rem);
      }
      .user-nickname {
        font-weight: var(--cds-alias-typography-font-weight-bold, 600);
      }
      .user-username {
        font-size: var(--app-small-font-size, 0.666667rem);
        color: var(--app-color-on-neutral-500, #666666);
      }
      .dropdown-divider {
        border-top: 1px solid
          var(--cds-global-color-gray-300, #dddddd);
        margin: var(--app-spacing-1, 0.25rem) 0;
      }
      .content-area {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
        padding: var(--app-content-padding) !important;
      }
      .content-body {
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
      }
      ::ng-deep .content-body > *:not(router-outlet) {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-height: 0;
      }
      ::ng-deep .content-body.has-nav-error > *:not(router-outlet):not(app-error-fallback) {
        display: none !important;
      }
    `,
  ],
})
export class AppShellComponent {
  private readonly idleTimeout = inject(IdleTimeoutService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly navError = inject(NavigationErrorService);
  protected readonly navCollapsed = signal(true);
  protected readonly searchQuery = signal('');

  protected readonly userNickname = computed(
    () => this.auth.user()?.nickname || '未知用户'
  );
  protected readonly userName = computed(() => this.auth.user()?.username || '');

  protected readonly visibleMainNavItems = computed(() =>
    MAIN_NAV_ITEMS.filter((item) =>
      item.permission ? this.auth.hasPermission(item.permission) : true
    )
  );

  protected readonly visibleBottomNavItems = computed(() =>
    BOTTOM_NAV_ITEMS.filter((item) => {
      if (item.permission) return this.auth.hasPermission(item.permission);
      return SETTINGS_RELATED_PERMISSIONS.some((p) => this.auth.hasPermission(p));
    })
  );

  constructor() {
    this.idleTimeout.start();
  }

  protected logout(): void {
    this.auth.logout();
  }

  protected onNavRetry(): void {
    this.navError.retry();
  }

  protected onNavClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (target.closest('a, button')) {
      return;
    }
    this.navCollapsed.set(!this.navCollapsed());
  }
}
