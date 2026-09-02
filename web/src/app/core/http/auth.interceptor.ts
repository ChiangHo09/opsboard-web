import { HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { AuthService } from '../auth/auth.service';
import { ApiError, isSessionLocked, SKIP_TOKEN_REFRESH } from './api-error';

/**
 * 认证拦截器（对位 client.ts api() 的 token 注入 + 401 刷新重放）：
 * - 携带 token 的请求注入 Authorization: Bearer <accessToken>
 * - 401 → refreshOnce() 单飞刷新 → 重放原请求
 * - 认证端点（SKIP_TOKEN_REFRESH）与锁屏态不触发刷新，避免死循环
 */
export const authInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
) => {
  const authService = inject(AuthService);
  const skipRefresh = req.context.get(SKIP_TOKEN_REFRESH);

  let headers = req.headers.set('Accept', 'application/json');
  const token = authService.accessToken;
  if (token && !skipRefresh) {
    headers = headers.set('Authorization', `Bearer ${token}`);
  }
  const authReq = req.clone({ headers });

  return next(authReq).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof ApiError) ||
        error.status !== 401 ||
        skipRefresh ||
        isSessionLocked()
      ) {
        return throwError(() => error);
      }

      return authService.refreshOnce().pipe(
        switchMap((newToken) => {
          const retryReq = req.clone({
            headers: req.headers.set('Authorization', `Bearer ${newToken}`)
          });
          return next(retryReq) as Observable<never>;
        })
      );
    })
  );
};
