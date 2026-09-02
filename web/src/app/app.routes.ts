import { Routes } from '@angular/router';
import { authGuard, permissionGuard } from './core/auth/auth.guard';

const placeholder = () =>
  import('./shared/components/placeholder-page.component').then((m) => m.PlaceholderPageComponent);

const placeholderRoute = (title: string) => ({
  loadComponent: placeholder,
  data: { title }
});

/**
 * 路由表（R-01~R-12，对位 MIGRATION_PLAN.md 3.2）
 * 页面组件由 t04~t08 实现，届时替换各 loadComponent 指向
 */
export const routes: Routes = [
  {
    path: 'login',
    ...placeholderRoute('登录')
  },
  {
    path: 'app',
    canActivate: [authGuard, permissionGuard],
    loadComponent: () =>
      import('./core/layout/app-shell.component').then((m) => m.AppShellComponent),
    children: [
      { path: 'dashboard', ...placeholderRoute('概览') },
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
