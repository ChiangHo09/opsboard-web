export interface ApiResponse<T = unknown> {
  code: number;
  message: string;
  data: T;
}

export enum ErrorCode {
  Success = 0,
  ServerInternal = 10000,
  InvalidParams = 10001,
  Unauthorized = 10002,
  NotFound = 10003,
  Forbidden = 10004,
  AlreadyExists = 10005,
  UserNotFound = 20001,
  UserDisabled = 20002
}

export type ErrorDetail = Record<string, unknown> | string | null;

export interface PaginatedResponse<T> {
  total: number;
  data: T[];
}
