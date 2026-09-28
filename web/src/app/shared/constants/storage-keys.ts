/** 会话存储键（M7 契约：会话相关状态放 sessionStorage，多标签页互不串号） */
export const STORAGE_KEYS = {
  accessToken: 'accessToken',
  refreshToken: 'refreshToken',
  permissions: 'permissions',
  sessionLocked: 'sessionLocked',
  lastActivityTime: 'lastActivityTime' // 放 localStorage，用于跨标签页活动同步
} as const;
