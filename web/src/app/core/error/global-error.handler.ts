import { inject, Injectable } from '@angular/core';
import { ErrorHandler } from '@angular/core';
import { LoggerService } from '../logging/logger.service';
import { NotificationService } from '../notify/notification.service';

/**
 * 全局错误兜底（对位 react-web ErrorBoundary 的根级语义）：
 * 未捕获异常不白屏——记录日志 + 全局通知，由框架保持组件树可交互
 */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly logger = inject(LoggerService);
  private readonly notification = inject(NotificationService);

  handleError(error: unknown): void {
    this.logger.error('Unhandled application error', error);
    this.notification.error('发生未知错误，请稍后重试');
  }
}
