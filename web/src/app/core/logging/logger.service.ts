import { inject, Injectable } from '@angular/core';
import { ENVIRONMENT } from '../../../environments/environment';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * 统一日志服务：开发环境输出 console，生产环境静默（M3/M9 契约：生产不输出敏感信息）
 */
@Injectable({ providedIn: 'root' })
export class LoggerService {
  private readonly enabled = !inject(ENVIRONMENT).production;

  debug(message: string, ...details: unknown[]): void {
    if (this.enabled) {
      console.debug(`[DEBUG] ${message}`, ...details);
    }
  }

  info(message: string, ...details: unknown[]): void {
    if (this.enabled) {
      console.info(`[INFO] ${message}`, ...details);
    }
  }

  warn(message: string, ...details: unknown[]): void {
    if (this.enabled) {
      console.warn(`[WARN] ${message}`, ...details);
    }
  }

  error(message: string, ...details: unknown[]): void {
    if (this.enabled) {
      console.error(`[ERROR] ${message}`, ...details);
    }
  }
}
