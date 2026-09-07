import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { ClrMainContainerModule } from '@clr/angular/layout/main-container';
import { ClrNavigationModule } from '@clr/angular/layout/nav';
import { ClrVerticalNavModule } from '@clr/angular/layout/vertical-nav';
import { ClrBreadcrumbsModule } from '@clr/angular/layout/breadcrumbs';
import { ClrIcon } from '@clr/angular/icon';
import { ClrDropdownModule } from '@clr/angular/popover/dropdown';
import { IdleTimeoutService } from '../auth/idle-timeout.service';
import { AuthService } from '../auth/auth.service';
import { PERMISSIONS, SETTINGS_RELATED_PERMISSIONS } from '../auth/permissions';

interface NavItem {
  label: string;
  path: string;
  icon: string;
  permission?: string;
}

const MAIN_NAV_ITEMS: NavItem[] = [
  { label: '概览', path: '/app/dashboard', icon: 'dashboard', permission: PERMISSIONS.MENU_DASHBOARD },
  { label: '更新日志', path: '/app/changelog', icon: 'history', permission: PERMISSIONS.MENU_CHANGELOG },
  { label: '维护任务', path: '/app/maintenance', icon: 'tasks', permission: PERMISSIONS.MENU_MAINTENANCE },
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

const SETTINGS_TAB_LABELS: Record<string, string> = {
  users: '用户管理',
  rbac: '权限管理',
  syscode: '代码表维护',
  logs: '日志',
  dev: '开发人员选项',
  version: '版本变更',
  about: '关于',
};

interface BreadcrumbLink {
  label: string;
  routerLink: string;
}

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ClrMainContainerModule,
    ClrNavigationModule,
    ClrVerticalNavModule,
    ClrBreadcrumbsModule,
    ClrIcon,
    ClrDropdownModule,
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
          <button
            type="button"
            class="nav-link nav-toggle-custom"
            [class.is-collapsed]="navCollapsed()"
            (click)="navCollapsed.set(!navCollapsed())"
            [attr.aria-label]="navCollapsed() ? '展开导航' : '收起导航'"
          >
            <cds-icon clrVerticalNavIcon shape="angle-double" class="toggle-icon" [class.rotated]="navCollapsed()"></cds-icon>
            <span class="nav-text">{{ navCollapsed() ? '展开' : '收起' }}</span>
          </button>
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
        </clr-vertical-nav>

        <div class="content-area">
          <clr-breadcrumbs [items]="breadcrumbItems()"></clr-breadcrumbs>
          <div class="content-body">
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
      .header-logo {
        width: 28px;
        height: 28px;
        vertical-align: middle;
        margin-right: var(--clr-spacing-2, 0.5rem);
      }
      .header-actions .dropdown-toggle {
        display: flex;
        align-items: center;
        gap: var(--clr-spacing-1, 0.25rem);
        color: var(--clr-header-font-color);
      }
      .user-name {
        max-width: 10rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dropdown-header-user {
        padding: var(--clr-spacing-1, 0.25rem)
          var(--clr-spacing-2, 0.5rem);
      }
      .user-nickname {
        font-weight: var(--clr-typography-font-weight-bold, 600);
      }
      .user-username {
        font-size: var(--clr-global-typography-font-size-2, 0.666667rem);
        color: var(--clr-color-on-neutral-500, #666666);
      }
      .dropdown-divider {
        border-top: 1px solid
          var(--clr-color-neutral-300, #dddddd);
        margin: var(--clr-spacing-1, 0.25rem) 0;
      }
      .content-area {
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .content-body {
        flex: 1;
        overflow: auto;
      }
    `,
  ],
})
export class AppShellComponent {
  private readonly idleTimeout = inject(IdleTimeoutService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly navCollapsed = signal(true);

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

  protected readonly breadcrumbItems = computed<BreadcrumbLink[]>(() => {
    const url = this.currentUrl();
    const [, , module] = url.split('?')[0].split('/');
    if (!module) {
      return [{ label: '首页', routerLink: '/app/dashboard' }];
    }
    const items: BreadcrumbLink[] = [{ label: '首页', routerLink: '/app/dashboard' }];
    const moduleItem = [...MAIN_NAV_ITEMS, ...BOTTOM_NAV_ITEMS].find(
      (i) => i.path === `/app/${module}`
    );
    items.push({
      label: moduleItem?.label ?? module,
      routerLink: `/app/${module}`,
    });
    if (module === 'settings') {
      const tab = url.split('?')[0].split('/')[3];
      const tabLabel = tab ? SETTINGS_TAB_LABELS[tab] : undefined;
      if (tabLabel) {
        items.push({ label: tabLabel, routerLink: `/app/settings/${tab}` });
      }
    }
    return items;
  });

  private readonly currentUrl = signal(this.router.url);

  constructor() {
    this.idleTimeout.start();

    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe((e) => this.currentUrl.set(e.urlAfterRedirects));
  }

  protected logout(): void {
    this.auth.logout();
  }

  protected onNavClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (target.closest('a, button')) {
      return;
    }
    this.navCollapsed.set(!this.navCollapsed());
  }
}
