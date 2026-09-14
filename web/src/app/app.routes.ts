import { Routes } from '@angular/router';
import { authGuard, permissionGuard } from './core/auth/auth.guard';

const placeholder = () =>
  import('./shared/components/placeholder-page.component').then((m) => m.PlaceholderPageComponent);

const placeholderRoute = (title: string) => ({
  loadComponent: placeholder,
  data: { title }
});

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login-page.component').then((m) => m.LoginPageComponent)
  },
  {
    path: 'app',
    canActivate: [authGuard, permissionGuard],
    loadComponent: () =>
      import('./core/layout/app-shell.component').then((m) => m.AppShellComponent),
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard-page.component').then(
            (m) => m.DashboardPageComponent
          )
      },
      {
        path: 'servers',
        loadComponent: () =>
          import('./features/servers/servers-page.component').then(
            (m) => m.ServersPageComponent
          )
      },
      {
        path: 'customers',
        loadComponent: () =>
          import('./features/customers/customers-page.component').then(
            (m) => m.CustomersPageComponent
          )
      },
      {
        path: 'projects',
        loadComponent: () =>
          import('./features/projects/projects-page.component').then(
            (m) => m.ProjectsPageComponent
          )
      },
      {
        path: 'tickets',
        loadComponent: () =>
          import('./features/tickets/ticket-page.component').then((m) => m.TicketPageComponent)
      },
      {
        path: 'maintenance',
        loadComponent: () =>
          import('./features/maintenance/maintenance-page.component').then(
            (m) => m.MaintenancePageComponent
          )
      },
      {
        path: 'todos',
        loadComponent: () =>
          import('./features/todos/todos-page.component').then(
            (m) => m.TodosPageComponent
          )
      },
      {
        path: 'changelog',
        loadComponent: () =>
          import('./features/changelog/changelog-page.component').then(
            (m) => m.ChangelogPageComponent
          )
      },
      // Angular Router 不支持 ':tab?' 可选参数语法（defaultUrlMatcher 会把 'tab?' 当参数名），
      // 用标准兄弟路由表达「带/不带 tab」两种形态。
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/settings-page.component').then(
            (m) => m.SettingsPageComponent
          )
      },
      {
        path: 'settings/:tab',
        loadComponent: () =>
          import('./features/settings/settings-page.component').then(
            (m) => m.SettingsPageComponent
          )
      },
      {
        path: 'stats',
        loadComponent: () =>
          import('./features/stats/stats-page.component').then((m) => m.StatsPageComponent)
      },
      {
        path: 'labs',
        loadComponent: () =>
          import('./features/labs/labs-page.component').then((m) => m.LabsPageComponent)
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  { path: '', redirectTo: 'app/dashboard', pathMatch: 'full' },
  { path: '**', ...placeholderRoute('页面不存在') }
];
