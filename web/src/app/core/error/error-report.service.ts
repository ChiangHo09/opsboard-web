import { Injectable, inject } from '@angular/core';
import { ENVIRONMENT, environment } from '../../../environments/environment';
import { STORAGE_KEYS } from '../../shared/constants/storage-keys';

export type ErrorReportLevel = 'error' | 'warning';

export interface ErrorReportPayload {
  level: ErrorReportLevel;
  message: string;
  stack?: string;
  apiPath?: string;
  context?: string;
}

const DEDUPE_WINDOW_MS = 3000;
const MAX_REPORTED_MESSAGES = 500;

const reportedMessages = new Map<string, number>();

/**
 * 上报纯函数（ErrorReportService 与 resourceErrorListener 共用）：
 * 同 message 3 秒去重；去重 Map 超过 500 条整表清空，避免只增不减的慢泄漏
 */
export function sendErrorReport(
  payload: ErrorReportPayload,
  baseUrl: string = environment.apiUrl.replace(/\/+$/, '')
): void {
  const message = payload.message || '';
  const now = Date.now();
  const last = reportedMessages.get(message);
  if (last !== undefined && now - last < DEDUPE_WINDOW_MS) return;
  reportedMessages.set(message, now);
  if (reportedMessages.size > MAX_REPORTED_MESSAGES) {
    reportedMessages.clear();
  }

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token =
    typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(STORAGE_KEYS.accessToken)
      : null;
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  fetch(`${baseUrl}/error-logs/report`, {
    method: 'POST',
    headers,
    keepalive: true,
    body: JSON.stringify({
      source: 'frontend',
      level: payload.level,
      message,
      stack: payload.stack ?? '',
      url: location.href,
      apiPath: payload.apiPath ?? '',
      context: payload.context ?? '',
    }),
  }).catch(() => {});
}

@Injectable({ providedIn: 'root' })
export class ErrorReportService {
  private readonly baseUrl = inject(ENVIRONMENT).apiUrl.replace(/\/+$/, '');

  report(payload: ErrorReportPayload): void {
    sendErrorReport(payload, this.baseUrl);
  }
}
