import { Injectable, signal } from '@angular/core';

export type NotificationSeverity = 'error' | 'warning' | 'info' | 'success';

export interface AppNotification {
  message: string;
  severity: NotificationSeverity;
  createdAt: number;
  duration: number | null;
}

/**
 * 全局通知状态（对位 react-web NotificationContext / client.ts 的 API_ERROR_EVENT）
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly _notifications = signal<AppNotification[]>([]);

  readonly notifications = this._notifications.asReadonly();

  notify(message: string, severity: NotificationSeverity = 'error', duration: number | null = 4000): void {
    const createdAt = Date.now();
    const notification: AppNotification = { message, severity, createdAt, duration };
    this._notifications.update((list) => [...list, notification]);

    if (duration !== null && duration > 0) {
      setTimeout(() => {
        this.dismiss(createdAt);
      }, duration);
    }
  }

  error(message: string, duration: number | null = 4000): void {
    this.notify(message, 'error', duration);
  }

  warning(message: string, duration: number | null = 4000): void {
    this.notify(message, 'warning', duration);
  }

  info(message: string, duration: number | null = 4000): void {
    this.notify(message, 'info', duration);
  }

  success(message: string, duration: number | null = 4000): void {
    this.notify(message, 'success', duration);
  }

  dismiss(createdAt: number): void {
    this._notifications.update((list) => list.filter((n) => n.createdAt !== createdAt));
  }
}
