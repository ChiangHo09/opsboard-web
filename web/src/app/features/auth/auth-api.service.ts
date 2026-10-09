import { HttpContext, HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ENVIRONMENT } from '../../../environments/environment';
import { ApiResponse } from '../../shared/models/api';
import { ChallengeResponse } from '../../shared/models/user';
import { SKIP_ERROR_HANDLING, SKIP_TOKEN_REFRESH } from '../../core/http/api-error';

export interface ChallengeData {
  ps: string;
  pd: number;
  hn?: string;
  hv?: string;
}

export interface ReauthResponse {
  accessToken: string;
  refreshToken: string;
  permissions?: string[];
}

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(ENVIRONMENT).apiUrl.replace(/\/+$/, '');

  private readonly ctx = new HttpContext()
    .set(SKIP_TOKEN_REFRESH, true)
    .set(SKIP_ERROR_HANDLING, true);

  getChallenge(): Observable<ChallengeResponse> {
    return this.http
      .get<ApiResponse<ChallengeResponse>>(`${this.baseUrl}/auth/challenge`, { context: this.ctx })
      .pipe(map((res) => res.data));
  }

  reauth(refreshToken: string, password: string): Observable<ReauthResponse> {
    return this.http
      .post<ApiResponse<ReauthResponse>>(
        `${this.baseUrl}/auth/reauth`,
        { refreshToken, password },
        { context: this.ctx }
      )
      .pipe(map((res) => res.data));
  }
}
