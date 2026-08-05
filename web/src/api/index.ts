/**
 * @file src/api/maintenanceApi.ts
 * @description 提供了与维护任务相关的 API 函数和类型定义。
 * @modification
 * - [Fix]: 修复 create 请求路径，移除多余的斜杠，确保与后端路由匹配。
 * - [2026-03-10] [Cleanup]: 规范化 JSDoc 头部路径与格式。
 */
'use client';

export { api as default, ApiError, API_ERROR_EVENT, handleGlobalError } from './client';
export type { ApiOptions, ApiErrorEventDetail } from './client';

export * from './changelogApi';
export * from './serversApi';
export * from './ticketsApi';

export * from './auth';
export * from './user';
export * from './maintenanceApi';
export * from './customersApi';
export * from './projectsApi';
export * from './auditLogApi';
export * from './versionLogApi';
export * from './dashboardApi';
export * from './sysCodeApi';
export * from './securityApi';

export type { GoNullString, GoNullTime, PaginatedResponse } from '@/types/common';
