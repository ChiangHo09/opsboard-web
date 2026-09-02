import { Injectable, inject } from '@angular/core';
import { AuthService, INACTIVITY_TIMEOUT } from './auth.service';

const ACTIVITY_EVENTS = ['mousedown', 'keydown', 'scroll', 'touchstart', 'mousemove'] as const;
const CHECK_INTERVAL_MS = 5000;

/**
 * 会话不活动超时（对位 AuthContext 的活动监听 + interval 检查）：
 * - mousedown/keydown/scroll/touchstart/mousemove 刷新最后活动时间
 * - 每 5s 检查；切回可见/聚焦时立即检查（对位 Bug 2 修复）
 * - 超时触发 triggerSessionTimeout（安全锁定）
 */
@Injectable({ providedIn: 'root' })
export class IdleTimeoutService {
  private readonly auth = inject(AuthService);
  private lastActivityTime = Date.now();
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private running = false;

  start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    this.lastActivityTime = Date.now();

    const handleActivity = () => {
      this.lastActivityTime = Date.now();
    };
    const checkTimeout = () => {
      if (Date.now() - this.lastActivityTime >= INACTIVITY_TIMEOUT) {
        this.auth.triggerSessionTimeout();
        this.stop();
      }
    };
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' || document.hasFocus()) {
        checkTimeout();
      }
    };

    ACTIVITY_EVENTS.forEach((event) => window.addEventListener(event, handleActivity));
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);
    this.intervalId = setInterval(checkTimeout, CHECK_INTERVAL_MS);

    this.cleanup = () => {
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, handleActivity));
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      if (this.intervalId !== null) {
        clearInterval(this.intervalId);
        this.intervalId = null;
      }
    };
  }

  stop(): void {
    this.cleanup?.();
    this.cleanup = null;
    this.running = false;
  }

  private cleanup: (() => void) | null = null;
}
