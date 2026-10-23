/**
 * SQL 查询语句历史工具（localStorage）
 * - key 按用户隔离：sql-tool:history:<userId>
 * - 最多 50 条、仅成功语句、去重（相同 SQL 更新时间置顶）、记录时间戳
 */

const MAX_HISTORY = 50;

export interface HistoryEntry {
  sql: string;
  executedAt: string;
}

const storageKey = (userId: string): string => `sql-tool:history:${userId}`;

function safeRead(userId: string): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (e): e is HistoryEntry =>
        typeof e === 'object' &&
        e !== null &&
        typeof (e as HistoryEntry).sql === 'string' &&
        typeof (e as HistoryEntry).executedAt === 'string'
    );
  } catch {
    return [];
  }
}

function safeWrite(userId: string, entries: HistoryEntry[]): void {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(entries));
  } catch {
    // localStorage 不可用（隐私模式/配额满）时静默忽略，不影响查询主流程
  }
}

/** 读取用户的历史记录（按时间倒序） */
export function load(userId: string): HistoryEntry[] {
  return safeRead(userId);
}

/** 新增一条成功语句：相同 SQL 更新时间置顶，超过上限裁剪最旧记录 */
export function add(userId: string, sql: string): HistoryEntry[] {
  const trimmed = sql.trim();
  if (!trimmed) return safeRead(userId);
  const rest = safeRead(userId).filter((e) => e.sql !== trimmed);
  const entry: HistoryEntry = { sql: trimmed, executedAt: new Date().toISOString() };
  const next = [entry, ...rest].slice(0, MAX_HISTORY);
  safeWrite(userId, next);
  return next;
}

/** 清空用户的历史记录 */
export function clear(userId: string): void {
  try {
    localStorage.removeItem(storageKey(userId));
  } catch {
    // 同上，静默忽略
  }
}
