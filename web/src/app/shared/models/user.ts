export interface User {
  userId: string;
  username: string;
  nickname: string;
  role: string;
  createdAt: string;
  updatedAt?: string;
  version?: number;
  avatar?: string;
  permissions?: string[];
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  permissions: string[];
}

export interface ChallengeResponse {
  token: string;
  payload: string;
}

export interface Credentials {
  username: string;
  password: string;
  ct?: string;
  cp?: string;
  cn?: number;
  ce?: string;
  [key: string]: string | number | undefined;
}
