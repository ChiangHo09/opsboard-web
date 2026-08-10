/**
 * @file src/app/providers.tsx
 * @description 全局 Providers 封装组件。
 * @modification
 *   - [Refactor]: 移除 ClientOnly 对整棵 Provider 树的包裹，使 Provider 树可被静态预渲染。
 *                此前用 ClientOnly 全包裹导致静态导出 HTML 为空壳（页面内容依赖客户端全量挂载），
 *                这是「URL 变化时整页刷新/加载」的根因之一。Provider 树中各 Context 对浏览器
 *                API（window/sessionStorage/document）的访问均在 useEffect 事件回调内，SSR 安全。
 *   - [Feature]: 监听全局 API 错误事件，使用 NotificationContext 显示通知。
 */
'use client';

import { QueryClient, QueryClientProvider, QueryCache } from '@tanstack/react-query';
import { NotificationProvider, useNotification } from '@/contexts/NotificationContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { LayoutProvider } from '@/contexts/LayoutContext';
import { ApiError, API_ERROR_EVENT, type ApiErrorEventDetail } from '@/api';
import { useState, useEffect } from 'react';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs from 'dayjs';
import 'dayjs/locale/zh-cn';

dayjs.locale('zh-cn');

interface ProvidersProps {
  children: React.ReactNode;
}

const AppProvidersInner = ({ children }: ProvidersProps) => {
  const showNotification = useNotification();

  // 监听全局 API 错误事件
  useEffect(() => {
    const handleApiError = (event: Event) => {
      const customEvent = event as CustomEvent<ApiErrorEventDetail>;
      const { message, severity } = customEvent.detail;
      showNotification(message, severity);
    };

    window.addEventListener(API_ERROR_EVENT, handleApiError);
    return () => {
      window.removeEventListener(API_ERROR_EVENT, handleApiError);
    };
  }, [showNotification]);

  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        staleTime: 5000,
      },
    },
    queryCache: new QueryCache({
      onError: (error: unknown) => {
        // React Query 的全局错误处理
        // 注意：如果 api/index.ts 已经处理了错误并抛出，这里可能会再次捕获
        // 我们可以根据需要决定是否在这里再次显示通知，或者依赖 api/index.ts 的事件
        // 目前 api/index.ts 会抛出错误以中断 Promise 链，所以这里也会捕获到
        // 为了避免重复弹窗，我们可以检查错误类型，或者让 api/index.ts 不抛出错误（但这会影响业务逻辑判断）
        // 更好的做法是：api/index.ts 负责抛出 ApiError，这里负责统一展示（如果 api/index.ts 没展示的话）
        // 但为了保持 api/index.ts 的独立性（不依赖 React Context），我们在 api/index.ts 里触发了事件
        // 所以这里可以忽略 ApiError，只处理非 ApiError 的未知错误

        if (error instanceof ApiError) {
          // ApiError 已经在 api/index.ts 中触发了事件，这里不再重复处理
          // 注意：不要在这里进行 router.push，因为这可能在组件挂载早期触发不稳定的导航导致死锁
          return;
        }

        let errorMessage = '数据请求失败，请稍后重试。';
        if (error instanceof Error) {
          errorMessage = error.message;
        }
        showNotification(errorMessage, 'error');
      },
    }),
  }));

  return (
    <QueryClientProvider client={queryClient}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <LayoutProvider>
          <AuthProvider>
            {children}
          </AuthProvider>
        </LayoutProvider>
      </LocalizationProvider>
    </QueryClientProvider>
  );
}

export function Providers({ children }: ProvidersProps) {
  return (
    <NotificationProvider>
      <AppProvidersInner>
        {children}
      </AppProvidersInner>
    </NotificationProvider>
  );
}
