import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiClient } from '../../core/http/api-client.service';

export interface RotateResult {
  total: number;
  migrated: number;
  alreadyCurrent: number;
  failed: number;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class SecurityApiService {
  private readonly api = inject(ApiClient);

  rotateKeys(): Promise<RotateResult> {
    return new Promise((resolve, reject) => {
      this.api
        .post<RotateResult>('/security/rotate-keys', {})
        .pipe(map((res) => res))
        .subscribe({ next: resolve, error: reject });
    });
  }
}
