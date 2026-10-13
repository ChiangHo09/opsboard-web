import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { registerLocaleData } from '@angular/common';
import localeZh from '@angular/common/locales/zh';
import {
  ApplicationConfig,
  ErrorHandler,
  LOCALE_ID,
  inject,
  provideBrowserGlobalErrorListeners,
  provideAppInitializer
} from '@angular/core';

registerLocaleData(localeZh);
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withNavigationErrorHandler
} from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import {
  ClarityIcons,
  loadCoreIconSet,
  loadEssentialIconSet,
  loadTechnologyIconSet,
  loadChartIconSet,
  tasksIcon,
  boldIcon,
  italicIcon,
  strikethroughIcon,
  bulletListIcon,
  numberListIcon,
  blockQuoteIcon,
} from '@clr/angular/icon';
import { ClrCommonStringsService } from '@clr/angular';

import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';
import { GlobalErrorHandler } from './core/error/global-error.handler';
import { NavigationErrorService } from './core/error/navigation-error.service';
import { installResourceErrorListener } from './core/error/resource-error.listener';
import { LoggerService } from './core/logging/logger.service';
import { authInterceptor } from './core/http/auth.interceptor';
import { errorInterceptor } from './core/http/error.interceptor';
import { firstValueFrom } from 'rxjs';

// [Perf Optimization]: 仅按需加载核心系统图标集，避免同步加载未使用的 SocialIconSet 与 MediaIconSet 导致首屏 bundle 冗余
loadCoreIconSet();
loadEssentialIconSet();
loadTechnologyIconSet();
loadChartIconSet();
// tasks 属于 SocialIconSet，富文本编辑图标属于 TextEditIconSet，单独注册避免加载整套集合
ClarityIcons.addIcons(
  tasksIcon,
  boldIcon,
  italicIcon,
  strikethroughIcon,
  bulletListIcon,
  numberListIcon,
  blockQuoteIcon,
);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAnimations(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
      withNavigationErrorHandler((error) => inject(NavigationErrorService).handle(error))
    ),
    provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
    { provide: LOCALE_ID, useValue: 'zh-CN' },
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    provideAppInitializer(() => {
      const strings = inject(ClrCommonStringsService);
      strings.localize({
        open: '打开',
        close: '关闭',
        show: '显示',
        hide: '隐藏',
        apply: '应用',
        cancel: '取消',
        expand: '展开',
        collapse: '折叠',
        more: '更多',
        select: '选择',
        selectAll: '全选',
        previous: '上一页',
        next: '下一页',
        current: '当前页',
        info: '信息',
        success: '成功',
        warning: '警告',
        danger: '危险',
        neutral: '中性',
        firstPage: '第一页',
        lastPage: '最后一页',
        nextPage: '下一页',
        previousPage: '上一页',
        currentPage: '当前页',
        totalPages: '总页数',
      });
      const logger = inject(LoggerService);
      installResourceErrorListener((msg) => logger.warn(msg));
      const initializer$ = inject(AuthService).initialize();
      return firstValueFrom(initializer$).then(() => void 0);
    })
  ]
};
