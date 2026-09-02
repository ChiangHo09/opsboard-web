import { HttpContextToken } from '@angular/common/http';
import { STORAGE_KEYS } from '../../shared/constants/storage-keys';
import { ErrorCode } from '../../shared/models/api';
import { LoggerService } from '../logging/logger.service';
import { NotificationService } from '../notify/notification.service';

/**
 * 请求级标记：跳过 token 刷新（登录/challenge/reauth/lock/refresh 等认证端点使用）
 */
export const SKIP_TOKEN_REFRESH = new HttpContextToken<boolean>(() => false);

/**
 * 请求级标记：跳过全局错误分流通知（由调用方自行处理错误展示，如登录页表单内提示）
 */
export const SKIP_ERROR_HANDLING = new HttpContextToken<boolean>(() => false);

/**
 * 自定义 API 错误类（对位 react-web/src/api/client.ts 的 ApiError）
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: number;
  readonly data: unknown;
  /** 已经过全局分流通知，避免重复提示 */
  handled = false;

  constructor(message: string, status: number, code: number, data: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

export function isUnauthorizedError(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === 401 || error.code === ErrorCode.Unauthorized)
  );
}

export function isSessionLocked(): boolean {
  return (
    typeof sessionStorage !== 'undefined' && sessionStorage.getItem(STORAGE_KEYS.sessionLocked) === '1'
  );
}

/**
 * 全局错误分流（对位 client.ts handleGlobalError）：
 * - 401 不在此处理（authInterceptor 负责刷新/登出）
 * - 409000 乐观锁冲突 → warning
 * - 20000~99999 业务错误 → warning
 * - 10000~19999 系统错误 → error（开发环境附日志）
 * - 其余 → error
 */
export function notifyApiError(
  error: ApiError,
  notification: NotificationService,
  logger: LoggerService
): void {
  if (error.status === 401 || error.code === ErrorCode.Unauthorized) {
    return;
  }

  if (error.code === 409000) {
    notification.warning(error.message || '该数据在您编辑期间已被他人修改，请刷新重试');
    return;
  }

  if (error.code >= 20000 && error.code < 100000) {
    notification.warning(error.message || '业务操作失败');
    return;
  }

  if (error.code >= 10000 && error.code < 20000) {
    logger.error('[API System Error]', error);
    notification.error(error.message || '服务器繁忙，请稍后再试');
    return;
  }

  notification.error(error.message || '发生未知错误');
}
