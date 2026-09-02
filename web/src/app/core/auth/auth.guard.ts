import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { ROUTE_PERMISSION_MAP } from './permissions';

/**
 * 登录守卫：未认证跳转 /login
 */
export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isAuthenticated() || authService.accessToken) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

/**
 * 权限守卫：按 ROUTE_PERMISSION_MAP 拦截（权限仅用于前端 UX，后端才是真正防线）
 */
export const permissionGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // /app/settings/:tab：父路径权限映射按 settings 根路由匹配
  const settingsPrefix = '/app/settings';
  const lookupKey = state.url.startsWith(settingsPrefix) ? settingsPrefix : state.url.split('?')[0];
  const required = ROUTE_PERMISSION_MAP[lookupKey];
  if (!required || authService.hasPermission(required)) {
    return true;
  }
  return router.createUrlTree(['/app/dashboard']);
};
