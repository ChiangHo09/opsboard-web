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
        path: 'changelog',
        loadComponent: () =>
          import('./features/changelog/changelog-page.component').then(
            (m) => m.ChangelogPageComponent
          )
      },
      { path: 'settings/:tab?', ...placeholderRoute('设置') },
      { path: 'stats', ...placeholderRoute('统计信息') },
      { path: 'labs', ...placeholderRoute('实验性功能') },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  { path: '', redirectTo: 'app/dashboard', pathMatch: 'full' },
  { path: '**', ...placeholderRoute('页面不存在') }
];
