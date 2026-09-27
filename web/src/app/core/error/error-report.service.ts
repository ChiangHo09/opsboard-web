import { Injectable, inject } from '@angular/core';
import { ENVIRONMENT, environment } from '../../../environments/environment';
import { STORAGE_KEYS } from '../../shared/constants/storage-keys';
import { LoggerService } from '../logging/logger.service';

export type ErrorReportLevel = 'error' | 'warning';

export interface ErrorReportPayload {
  level: ErrorReportLevel;
  message: string;
  stack?: string;
  apiPath?: string;
  context?: string;
}

type WarnFn = (message: string) => void;

const DEDUPE_WINDOW_MS = 3000;
const MAX_REPORTED_MESSAGES = 500;
const PENDING_QUEUE_KEY = 'error-report-queue';
const MAX_PENDING_QUEUE = 20;

const reportedMessages = new Map<string, number>();
const pendingQueue: ErrorReportPayload[] = [];

interface SendOptions {
  baseUrl?: string;
  warn?: WarnFn;
}

function noopWarn(): void {}

/**
 * 上报纯函数（ErrorReportService 与 resourceErrorListener 共用）：
 * 同 message 3 秒去重；去重 Map 超过 500 条整表清空，避免只增不减的慢泄漏；
 * fetch 失败时入待重发队列（内存 + sessionStorage，上限 20 条丢最旧），
 * 下次成功上报时先冲刷队列补发；上报失败以 warn 本地日志留证，不递归进入错误语义。
 */
export function sendErrorReport(payload: ErrorReportPayload, options?: SendOptions): void;
export function sendErrorReport(payload: ErrorReportPayload, baseUrl?: string): void;
export function sendErrorReport(
  payload: ErrorReportPayload,
  arg2?: string | SendOptions
): void {
  const options: SendOptions = typeof arg2 === 'string' ? { baseUrl: arg2 } : (arg2 ?? {});
  const baseUrl = options.baseUrl ?? environment.apiUrl.replace(/\/+$/, '');
  const warn = options.warn ?? noopWarn;

  const message = payload.message || '';
  const now = Date.now();
  const last = reportedMessages.get(message);
  if (last !== undefined && now - last < DEDUPE_WINDOW_MS) return;
  reportedMessages.set(message, now);
  if (reportedMessages.size > MAX_REPORTED_MESSAGES) {
    reportedMessages.clear();
  }

  const url = `${baseUrl}/error-logs/report`;
  const headers = buildHeaders();
  const body = buildBody(payload, message);

  fetch(url, {
    method: 'POST',
    headers,
    keepalive: true,
    body,
  })
    .then(() => {
      flushPendingQueue(url, headers, warn);
    })
    .catch((reason: unknown) => {
      enqueuePending(payload);
      warn(`错误上报失败，已暂存待重发（队列 ${pendingQueue.length}/${MAX_PENDING_QUEUE}）：${describeReason(reason)}`);
    });
}

function buildHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token =
    typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(STORAGE_KEYS.accessToken)
      : null;
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function buildBody(payload: ErrorReportPayload, message: string): string {
  return JSON.stringify({
    source: 'frontend',
    level: payload.level,
    message,
    stack: payload.stack ?? '',
    url: location.href,
    apiPath: payload.apiPath ?? '',
    context: payload.context ?? '',
  });
}

function describeReason(reason: unknown): string {
  if (reason instanceof Error) return reason.message || reason.name;
  return String(reason);
}

function restoreQueue(): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    const raw = sessionStorage.getItem(PENDING_QUEUE_KEY);
    if (!raw) return;
    const items = JSON.parse(raw) as unknown;
    if (!Array.isArray(items)) return;
    for (const item of items) {
      if (item && typeof item === 'object' && typeof (item as ErrorReportPayload).message === 'string') {
        pendingQueue.push(item as ErrorReportPayload);
        if (pendingQueue.length >= MAX_PENDING_QUEUE) break;
      }
    }
  } catch {
    // 暂存损坏时静默丢弃，不阻断上报主流程
  }
}

function persistQueue(): void {
  if (typeof sessionStorage === 'undefined') return;
  try {
    if (pendingQueue.length === 0) {
      sessionStorage.removeItem(PENDING_QUEUE_KEY);
    } else {
      sessionStorage.setItem(PENDING_QUEUE_KEY, JSON.stringify(pendingQueue));
    }
  } catch {
    // sessionStorage 满/不可用时静默，内存队列仍在
  }
}

function enqueuePending(payload: ErrorReportPayload): void {
  pendingQueue.push(payload);
  while (pendingQueue.length > MAX_PENDING_QUEUE) {
    pendingQueue.shift();
  }
  persistQueue();
}

function flushPendingQueue(
  url: string,
  headers: Record<string, string>,
  warn: WarnFn
): void {
  if (typeof sessionStorage !== 'undefined' && pendingQueue.length === 0) {
    restoreQueue();
  }
  if (pendingQueue.length === 0) return;

  const items = pendingQueue.splice(0, pendingQueue.length);
  persistQueue();

  for (const item of items) {
    const message = item.message || '';
    fetch(url, {
      method: 'POST',
      headers,
      keepalive: true,
      body: JSON.stringify({
        source: 'frontend',
        level: item.level,
        message,
        stack: item.stack ?? '',
        url: location.href,
        apiPath: item.apiPath ?? '',
        context: item.context ?? '',
      }),
    }).catch((reason: unknown) => {
      warn(`错误上报补发失败（已丢弃）：${describeReason(reason)}`);
    });
  }
}

@Injectable({ providedIn: 'root' })
export class ErrorReportService {
  private readonly baseUrl = inject(ENVIRONMENT).apiUrl.replace(/\/+$/, '');
  private readonly logger = inject(LoggerService);

  report(payload: ErrorReportPayload): void {
    sendErrorReport(payload, {
      baseUrl: this.baseUrl,
      warn: (msg) => this.logger.warn(msg),
    });
  }
}
