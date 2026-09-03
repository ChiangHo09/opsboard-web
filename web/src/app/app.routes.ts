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
      { path: 'servers', ...placeholderRoute('服务器') },
      { path: 'customers', ...placeholderRoute('客户') },
      { path: 'projects', ...placeholderRoute('项目') },
      { path: 'tickets', ...placeholderRoute('工单') },
      { path: 'maintenance', ...placeholderRoute('维护任务') },
      { path: 'changelog', ...placeholderRoute('更新日志') },
      { path: 'settings/:tab?', ...placeholderRoute('设置') },
      { path: 'stats', ...placeholderRoute('统计信息') },
      { path: 'labs', ...placeholderRoute('实验性功能') },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  { path: '', redirectTo: 'app/dashboard', pathMatch: 'full' },
  { path: '**', ...placeholderRoute('页面不存在') }
];
