import { HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { AuthService } from '../auth/auth.service';
import { ApiError, isSessionLocked, isUnauthorizedError, SKIP_TOKEN_REFRESH } from './api-error';

/**
 * 认证拦截器（对位 client.ts api() 的 token 注入 + 401 刷新重放）：
 * - 携带 token 的请求注入 Authorization: Bearer <accessToken>
 * - token 即将过期（5 分钟内）时主动刷新，避免 401 重试开销
 * - 未授权 → refreshOnce() 单飞刷新 → 重放原请求
 * - 未授权识别兼容两种返回形态：HTTP 401，或 HTTP 200 + 业务码 code=10002（ErrorCode.Unauthorized）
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

  if (token && !skipRefresh && !isSessionLocked() && authService.isTokenExpiringSoon()) {
    return authService.refreshOnce().pipe(
      switchMap((newToken) => {
        const refreshedReq = req.clone({
          headers: req.headers.set('Authorization', `Bearer ${newToken}`)
        });
        return next(refreshedReq) as Observable<never>;
      })
    );
  }

  return next(authReq).pipe(
    catchError((error: unknown) => {
      if (
        !(error instanceof ApiError) ||
        (error.status !== 401 && !isUnauthorizedError(error)) ||
        skipRefresh ||
        isSessionLocked()
      ) {
        return throwError(() => error);
      }

      return authService.refreshOnce().pipe(
        switchMap((newToken) => {
          const retryReq = authReq.clone({
            headers: authReq.headers.set('Authorization', `Bearer ${newToken}`)
          });
          return next(retryReq) as Observable<never>;
        })
      );
    })
  );
};
