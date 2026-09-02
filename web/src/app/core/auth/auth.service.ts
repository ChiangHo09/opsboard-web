import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of, share, throwError } from 'rxjs';
import { catchError, finalize, map } from 'rxjs/operators';
import { ENVIRONMENT } from '../../../environments/environment';
import { ApiResponse } from '../../shared/models/api';
import { STORAGE_KEYS } from '../../shared/constants/storage-keys';
import { Credentials, LoginResponse, User } from '../../shared/models/user';
import { LoggerService } from '../logging/logger.service';
import { SKIP_ERROR_HANDLING, SKIP_TOKEN_REFRESH } from '../http/api-error';

/** 会话不活动超时（毫秒）：60 分钟 */
export const INACTIVITY_TIMEOUT = 60 * 60 * 1000;

/**
 * 全局认证状态（对位 react-web/src/contexts/AuthContext.tsx）
 * hasPermission 只保留 *:* 通配符逻辑（安全契约：服务端已移除 system:manage 语义，前端不复活）
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly logger = inject(LoggerService);
  private readonly baseUrl = inject(ENVIRONMENT).apiUrl.replace(/\/+$/, '');

  private readonly _user = signal<User | null>(null);
  private readonly _permissions = signal<string[]>([]);
  private readonly _isSessionLocked = signal<boolean>(false);
  private readonly _isLoading = signal<boolean>(true);

  private refresh$: Observable<string> | null = null;

  readonly user = this._user.asReadonly();
  readonly permissions = this._permissions.asReadonly();
  readonly isSessionLocked = this._isSessionLocked.asReadonly();
  readonly isLoading = this._isLoading.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);

  get accessToken(): string | null {
    return typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(STORAGE_KEYS.accessToken)
      : null;
  }

  get refreshToken(): string | null {
    return typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(STORAGE_KEYS.refreshToken)
      : null;
  }

  hasPermission(permission: string): boolean {
    const list = this._permissions();
    return list.includes(permission) || list.includes('*:*');
  }

  login(credentials: Credentials): Observable<LoginResponse> {
    return this.http
      .post<ApiResponse<LoginResponse>>(`${this.baseUrl}/auth/login`, credentials, {
        context: new HttpContext().set(SKIP_TOKEN_REFRESH, true).set(SKIP_ERROR_HANDLING, true)
      })
      .pipe(
        map((res) => {
          const data = res.data;
          if (!data?.accessToken || !data?.refreshToken) {
            throw new Error('登录响应无效，未收到令牌。');
          }
          sessionStorage.setItem(STORAGE_KEYS.accessToken, data.accessToken);
          sessionStorage.setItem(STORAGE_KEYS.refreshToken, data.refreshToken);
          if (data.permissions) {
            sessionStorage.setItem(STORAGE_KEYS.permissions, JSON.stringify(data.permissions));
          }
          this._permissions.set(data.permissions ?? []);
          this._isSessionLocked.set(false);
          sessionStorage.removeItem(STORAGE_KEYS.sessionLocked);
          return data;
        })
      );
  }

  /** 登录成功后 / 应用初始化时拉取当前用户（对位 AuthContext fetchUser） */
  loadCurrentUser(): Observable<User> {
    return this.http.get<ApiResponse<User>>(`${this.baseUrl}/users/me`).pipe(
      map((res) => {
        const user = res.data;
        this._user.set(user);
        if (user.permissions) {
          this._permissions.set(user.permissions);
          sessionStorage.setItem(STORAGE_KEYS.permissions, JSON.stringify(user.permissions));
        }
        return user;
      })
    );
  }

  /**
   * 刷新 accessToken：并发单飞（对位 client.ts refreshTokenPromise 模式）。
   * 失败时清空会话并硬跳转 /login（保持 client.ts 的 location.assign 语义，彻底重置应用状态）。
   */
  refreshOnce(): Observable<string> {
    this.refresh$ ??= this.doRefresh().pipe(
      finalize(() => (this.refresh$ = null)),
      share()
    );
    return this.refresh$;
  }

  logout(): void {
    sessionStorage.removeItem(STORAGE_KEYS.sessionLocked);
    this.clearSession();
    this._isSessionLocked.set(false);
    void this.router.navigate(['/login']);
  }

  /**
   * 触发会话锁定（对位 AuthContext triggerSessionTimeout）：
   * 写入持久化锁定标记（防 F5 绕过）+ 通知服务端递增 session_version 吊销 refreshToken。
   */
  triggerSessionTimeout(): void {
    try {
      sessionStorage.setItem(STORAGE_KEYS.sessionLocked, '1');
    } catch (e) {
      this.logger.error('Failed to set session locked flag', e);
    }
    this._isSessionLocked.set(true);

    const refreshToken = this.refreshToken;
    if (refreshToken) {
      this.http
        .post<ApiResponse<void>>(
          `${this.baseUrl}/auth/lock`,
          { refreshToken },
          {
            context: new HttpContext().set(SKIP_TOKEN_REFRESH, true).set(SKIP_ERROR_HANDLING, true)
          }
        )
        .pipe(
          catchError(() => {
            // 幂等操作：即使通知失败，服务端 access token 过期仍是最终安全边界
            return [];
          })
        )
        .subscribe();
    }
  }

  /** 应用初始化恢复：锁定态 + 权限缓存 + 当前用户（对位 AuthContext 挂载逻辑） */
  initialize(): Observable<User | null> {
    const token = this.accessToken;
    if (!token) {
      try {
        sessionStorage.removeItem(STORAGE_KEYS.sessionLocked);
      } catch (e) {
        this.logger.error('Failed to clear session locked flag', e);
      }
      this._isLoading.set(false);
      this._user.set(null);
      this._permissions.set([]);
      return of(null);
    }

    try {
      if (sessionStorage.getItem(STORAGE_KEYS.sessionLocked)) {
        this._isSessionLocked.set(true);
      }
    } catch (e) {
      this.logger.error('Failed to read session locked flag', e);
    }

    const storedPermissions = sessionStorage.getItem(STORAGE_KEYS.permissions);
    if (storedPermissions) {
      try {
        this._permissions.set(JSON.parse(storedPermissions) as string[]);
      } catch (e) {
        this.logger.error('Failed to parse permissions from storage', e);
      }
    }

    return this.loadCurrentUser().pipe(
      catchError(() => {
        this._user.set(null);
        // 锁定态下不自动登出（对位 Bug 1 修复：避免刷新恢复锁定后被踢回登录页）
        if (sessionStorage.getItem(STORAGE_KEYS.sessionLocked) !== '1') {
          this.clearSession();
        }
        return of(null);
      })
    );
  }

  clearSession(): void {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(STORAGE_KEYS.accessToken);
      sessionStorage.removeItem(STORAGE_KEYS.refreshToken);
      sessionStorage.removeItem(STORAGE_KEYS.permissions);
      sessionStorage.removeItem(STORAGE_KEYS.sessionLocked);
    }
    localStorage.removeItem(STORAGE_KEYS.accessToken);
    localStorage.removeItem(STORAGE_KEYS.refreshToken);
    localStorage.removeItem(STORAGE_KEYS.permissions);
    this.refresh$ = null;
    this._user.set(null);
    this._permissions.set([]);
  }

  private doRefresh(): Observable<string> {
    const refreshToken = this.refreshToken;
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token'));
    }
    return this.http
      .post<ApiResponse<{ accessToken: string }>>(
        `${this.baseUrl}/auth/refresh`,
        { refreshToken },
        { context: new HttpContext().set(SKIP_TOKEN_REFRESH, true).set(SKIP_ERROR_HANDLING, true) }
      )
      .pipe(
        map((res) => {
          // 兼容两种响应结构：标准 ApiResponse 或根部直接携带 accessToken
          const data = res as ApiResponse<{ accessToken: string }> & { accessToken?: string };
          const newAccessToken =
            (res.code !== undefined && res.data ? res.data.accessToken : undefined) ??
            data.accessToken ??
            '';
          if (!newAccessToken) {
            throw new Error('Invalid token response');
          }
          sessionStorage.setItem(STORAGE_KEYS.accessToken, newAccessToken);
          return newAccessToken;
        }),
        catchError((error: unknown) => {
          this.clearSession();
          this.navigateToLogin();
          return throwError(() => error);
        })
      );
  }

  /** 刷新失败后的硬跳转（保持 client.ts 的 location.assign 语义，彻底重置应用状态） */
  navigateToLogin(): void {
    if (window.location.pathname !== '/login') {
      window.location.assign('/login');
    }
  }
}
