import { Injectable, inject } from '@angular/core';
import { firstValueFrom, map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface UserRow {
  userId: string;
  username: string;
  nickname: string;
  role: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserPayload {
  username: string;
  nickname: string;
  role: string;
  password: string;
  confirmPassword: string;
}

interface PaginatedResponse<T> {
  total: number;
  data: T[];
}

interface BackendUserRow {
  userId?: string;
  user_id?: string;
  username?: string;
  nickname?: string;
  role?: string;
  version?: number;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
}

@Injectable({ providedIn: 'root' })
export class UserApiService {
  private readonly api = inject(ApiClient);

  getList(params: { page: number; size: number; uuid?: string; username?: string; nickname?: string }): Promise<{ data: UserRow[]; total: number }> {
    const query: Record<string, string> = {
      page: String(params.page),
      size: String(params.size),
    };
    if (params.uuid) query['uuid'] = params.uuid;
    if (params.username) query['username'] = params.username;
    if (params.nickname) query['nickname'] = params.nickname;

    return firstValueFrom(
      this.api
        .get<PaginatedResponse<BackendUserRow>>('/users/list', query)
        .pipe(
          map((res) => ({
            total: res.total,
            data: (res.data ?? []).map(adaptUser),
          }))
        )
    );
  }

  getById(id: string): Promise<UserRow> {
    return firstValueFrom(
      this.api
        .get<BackendUserRow>(`/users/${id}`)
        .pipe(map(adaptUser))
    );
  }

  create(data: CreateUserPayload): Promise<UserRow> {
    return firstValueFrom(
      this.api
        .post<BackendUserRow>('/users', data)
        .pipe(map(adaptUser))
    );
  }

  update(id: string, data: Partial<UserRow>): Promise<UserRow> {
    return firstValueFrom(
      this.api
        .put<BackendUserRow>(`/users/${id}`, data)
        .pipe(map(adaptUser))
    );
  }

  delete(id: string): Promise<void> {
    return firstValueFrom(
      this.api
        .delete(`/users/${id}`)
        .pipe(map(() => void 0))
    );
  }

  getMe(): Promise<UserRow> {
    return firstValueFrom(
      this.api
        .get<BackendUserRow>('/users/me')
        .pipe(map(adaptUser))
    );
  }

  updateMe(data: Partial<UserRow>): Promise<UserRow> {
    return firstValueFrom(
      this.api
        .put<BackendUserRow>('/users/me', data)
        .pipe(map(adaptUser))
    );
  }
}

function adaptUser(r: BackendUserRow): UserRow {
  return {
    userId: r.userId ?? r.user_id ?? '',
    username: r.username ?? '',
    nickname: r.nickname ?? '',
    role: r.role ?? '',
    version: r.version ?? 0,
    createdAt: r.createdAt ?? r.created_at ?? '',
    updatedAt: r.updatedAt ?? r.updated_at ?? '',
  };
}
