/**
 * @file src/types/api.ts
 * @description 定义 API 响应结构和错误码枚举。
 * @modification
 *   - [New]: 创建文件，定义 ApiResponse, ErrorCode 等类型。
 */

// 统一 API 响应结构
export interface ApiResponse<T = unknown> {
    code: number;
    message: string;
    data: T;
}

// 错误码枚举 (与后端 internal/codes/codes.go 保持一致)
export enum ErrorCode {
    // 通用错误 (10000 - 19999)
    Success = 0,
    ServerInternal = 10000,
    InvalidParams = 10001,
    Unauthorized = 10002,
    NotFound = 10003,
    Forbidden = 10004,
    AlreadyExists = 10005,

    // 业务模块错误 (20000 - 29999: 用户模块)
    UserNotFound = 20001,
    UserDisabled = 20002,
}

// 错误详情类型
export type ErrorDetail = Record<string, unknown> | string | null;
