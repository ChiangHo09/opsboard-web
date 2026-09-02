import {
  HttpErrorResponse,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest
} from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { LoggerService } from '../logging/logger.service';
import { NotificationService } from '../notify/notification.service';
import { ApiError, isSessionLocked, notifyApiError, SKIP_ERROR_HANDLING } from './api-error';
import { ErrorCode } from '../../shared/models/api';

/**
 * 错误分流拦截器：HTTP 层错误（4xx/5xx）统一转换为 ApiError 并做全局通知分流。
 * - 401 交由 authInterceptor 处理（刷新重放），此处跳过
 * - 锁屏态下静默（锁屏后的轮询类失败不弹通知，对位 client.ts 锁屏契约）
 * - 业务层错误（HTTP 200 + code != 0）由 ApiClient 分流，此处标记 handled 避免双份
 */
export const errorInterceptor: HttpInterceptorFn = (
  req: HttpRequest<unknown>,
  next: HttpHandlerFn
) => {
  const notification = inject(NotificationService);
  const logger = inject(LoggerService);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }

      const body = (error.error ?? {}) as Record<string, unknown>;
      const message =
        (typeof body['message'] === 'string' && body['message']) || error.statusText || '请求失败';
      const apiError = new ApiError(
        message,
        error.status,
        typeof body['code'] === 'number' ? body['code'] : ErrorCode.ServerInternal,
        body['data'] ?? null
      );

      const skip = req.context.get(SKIP_ERROR_HANDLING);
      if (!skip && error.status !== 401 && !isSessionLocked()) {
        notifyApiError(apiError, notification, logger);
        apiError.handled = true;
      }

      return throwError(() => apiError);
    })
  );
};
