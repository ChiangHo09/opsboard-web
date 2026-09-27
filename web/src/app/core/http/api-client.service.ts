import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, throwError } from 'rxjs';
import { ENVIRONMENT } from '../../../environments/environment';
import { ApiResponse, ErrorCode } from '../../shared/models/api';
import { ApiError, isUnauthorizedError, notifyApiError, SKIP_ERROR_HANDLING } from './api-error';
import { ErrorReportService } from '../error/error-report.service';
import { LoggerService } from '../logging/logger.service';
import { NotificationService } from '../notify/notification.service';

export interface ApiRequestOptions {
  body?: unknown;
  params?: Record<string, string>;
  /** 跳过全局错误分流通知（由调用方自行处理错误展示，如登录页表单内提示） */
  skipErrorHandling?: boolean;
  responseType?: 'json' | 'blob' | 'text';
}

/**
 * 统一 API 客户端（对位 react-web/src/api/client.ts 的 api<T>()）
 * - URL 组装：apiUrl + endpoint
 * - 解包 ApiResponse：code !== 0 → 抛 ApiError
 * - HTTP 层错误由 errorInterceptor 分流（handled 标记防重复）；业务层错误在此分流
 * - token 注入与 401 刷新由 authInterceptor 处理
 */
@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly logger = inject(LoggerService);
  private readonly notification = inject(NotificationService);
  private readonly errorReport = inject(ErrorReportService);
  private readonly baseUrl = inject(ENVIRONMENT).apiUrl.replace(/\/+$/, '');

  request<T>(method: string, endpoint: string, options: ApiRequestOptions = {}): Observable<T> {
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const context = new HttpContext();
    if (options.skipErrorHandling) {
      context.set(SKIP_ERROR_HANDLING, true);
    }
    const responseType = options.responseType ?? 'json';
    const url = `${this.baseUrl}${path}`;

    if (responseType === 'blob') {
      return this.http
        .request(method, url, {
          body: options.body,
          params: options.params,
          responseType: 'blob',
          context,
          headers: { Accept: '*/*' }
        })
        .pipe(
          map((res) => res as T),
          catchError((error: unknown) =>
            throwError(() => this.handle(error, options.skipErrorHandling ?? false, path))
          )
        );
    }

    if (responseType === 'text') {
      return this.http
        .request(method, url, {
          body: options.body,
          params: options.params,
          responseType: 'text',
          context,
          headers: { Accept: 'text/*' }
        })
        .pipe(
          map((res) => res as T),
          catchError((error: unknown) =>
            throwError(() => this.handle(error, options.skipErrorHandling ?? false, path))
          )
        );
    }

    return this.http
      .request<ApiResponse<T>>(method, url, {
        body: options.body,
        params: options.params,
        responseType: 'json',
        context,
        headers: { Accept: 'application/json' }
      })
      .pipe(
        map((res) => this.unwrap<T>(res)),
        catchError((error: unknown) =>
          throwError(() => this.handle(error, options.skipErrorHandling ?? false, path))
        )
      );
  }

  get<T>(endpoint: string, params?: Record<string, string>, responseType?: 'json' | 'blob' | 'text'): Observable<T> {
    return this.request<T>('GET', endpoint, { params, responseType });
  }

  post<T>(
    endpoint: string,
    body: unknown,
    options: Pick<ApiRequestOptions, 'skipErrorHandling'> = {}
  ): Observable<T> {
    return this.request<T>('POST', endpoint, { body, ...options });
  }

  put<T>(endpoint: string, body: unknown): Observable<T> {
    return this.request<T>('PUT', endpoint, { body });
  }

  delete<T>(endpoint: string): Observable<T> {
    return this.request<T>('DELETE', endpoint);
  }

  private unwrap<T>(res: ApiResponse<T> | null): T {
    if (res && 'code' in res) {
      if (res.code !== ErrorCode.Success) {
        throw new ApiError(res.message || '操作失败', 200, res.code, res.data);
      }
      return res.data;
    }
    return res as T;
  }

  private handle(error: unknown, skipErrorHandling: boolean, apiPath?: string): ApiError {
    const apiError = this.toApiError(error);
    const isBusinessError = apiError.status === 200 && apiError.code !== ErrorCode.Success;
    if (isBusinessError && !apiPath?.includes('/error-logs/report')) {
      const level =
        apiError.code === 409000 || (apiError.code >= 20000 && apiError.code < 100000)
          ? 'warning'
          : 'error';
      this.errorReport.report({
        level,
        message: apiError.message,
        apiPath,
        context: JSON.stringify({ code: apiError.code, message: apiError.message }),
      });
    }
    if (!apiError.handled && !skipErrorHandling && !isUnauthorizedError(apiError)) {
      notifyApiError(apiError, this.notification, this.logger);
      apiError.handled = true;
    }
    return apiError;
  }

  private toApiError(error: unknown): ApiError {
    if (error instanceof ApiError) {
      return error;
    }
    if (error instanceof HttpErrorResponse) {
      const body = (error.error ?? {}) as Record<string, unknown>;
      const message =
        (typeof body['message'] === 'string' && body['message']) || '请求失败';
      const code = typeof body['code'] === 'number' ? body['code'] : ErrorCode.ServerInternal;
      return new ApiError(message, error.status, code, body['data'] ?? null);
    }
    if (error instanceof Error) {
      return new ApiError(error.message, 0, ErrorCode.ServerInternal, null);
    }
    return new ApiError('发生未知错误', 0, ErrorCode.ServerInternal, null);
  }
}
