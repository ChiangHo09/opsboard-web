/**
 * @file src/types/common.ts
 * @description 定义了全应用通用的基础数据类型，包含对 Go 特有类型（如 NullString/NullTime）的适配。
 * @modification
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */

export type GoNullString = {
    String: string;
    Valid: boolean;
} | null;

export type GoNullTime = {
    Time: string;
    Valid: boolean;
} | null;

export interface PaginatedResponse<T> {
    total: number;
    data: T[];
}
