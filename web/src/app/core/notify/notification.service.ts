import { Injectable, signal } from '@angular/core';

export type NotificationSeverity = 'error' | 'warning' | 'info' | 'success';

export interface AppNotification {
  message: string;
  severity: NotificationSeverity;
  createdAt: number;
}

/**
 * 全局通知状态（对位 react-web NotificationContext / client.ts 的 API_ERROR_EVENT）
 * t01 仅提供 signal 存储；UI 呈现（Toast 容器）由 t03 共享组件层补全
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly _notifications = signal<AppNotification[]>([]);

  readonly notifications = this._notifications.asReadonly();

  notify(message: string, severity: NotificationSeverity = 'error'): void {
    const notification: AppNotification = { message, severity, createdAt: Date.now() };
    this._notifications.update((list) => [...list, notification]);
  }

  error(message: string): void {
    this.notify(message, 'error');
  }

  warning(message: string): void {
    this.notify(message, 'warning');
  }

  info(message: string): void {
    this.notify(message, 'info');
  }

  success(message: string): void {
    this.notify(message, 'success');
  }

  dismiss(createdAt: number): void {
    this._notifications.update((list) => list.filter((n) => n.createdAt !== createdAt));
  }
}
