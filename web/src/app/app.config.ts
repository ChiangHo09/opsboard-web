import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  ErrorHandler,
  inject,
  provideBrowserGlobalErrorListeners,
  provideAppInitializer
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import {
  loadCoreIconSet,
  loadEssentialIconSet,
  loadTechnologyIconSet,
  loadSocialIconSet,
  loadChartIconSet
} from '@clr/angular/icon';

import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';
import { GlobalErrorHandler } from './core/error/global-error.handler';
import { authInterceptor } from './core/http/auth.interceptor';
import { errorInterceptor } from './core/http/error.interceptor';
import { firstValueFrom } from 'rxjs';

loadCoreIconSet();
loadEssentialIconSet();
loadTechnologyIconSet();
loadSocialIconSet();
loadChartIconSet();

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAnimations(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' })
    ),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    provideAppInitializer(() => {
      const initializer$ = inject(AuthService).initialize();
      return firstValueFrom(initializer$).then(() => void 0);
    })
  ]
};
