import { Injectable, signal } from '@angular/core';

export type NotificationSeverity = 'error' | 'warning' | 'info' | 'success';

export interface AppNotification {
  /** 自增唯一键：createdAt 兼键会同毫秒冲突（DIM-P-04），track/移除一律以 id 为准 */
  id: number;
  message: string;
  severity: NotificationSeverity;
  createdAt: number;
  duration: number | null;
}

/** 进程级自增序号（通知为单例服务态，无需注入） */
let nextNotificationId = 1;

/**
 * 全局通知状态（对位 react-web NotificationContext / client.ts 的 API_ERROR_EVENT）
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly _notifications = signal<AppNotification[]>([]);

  readonly notifications = this._notifications.asReadonly();

  notify(message: string, severity: NotificationSeverity = 'error', duration: number | null = 4000): void {
    const id = nextNotificationId++;
    const notification: AppNotification = { id, message, severity, createdAt: Date.now(), duration };
    this._notifications.update((list) => [...list, notification]);

    if (duration !== null && duration > 0) {
      setTimeout(() => {
        this.dismiss(id);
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

  dismiss(id: number): void {
    this._notifications.update((list) => list.filter((n) => n.id !== id));
  }
}
