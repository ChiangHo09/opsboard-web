/**
 * @file src/app/page.tsx
 * @description 根页面组件，在客户端根据认证状态重定向到仪表盘或登录页。
 * @modification
 *   - [Fix]: 修复静态导出模式下的构建错误。将组件包装在 Suspense 中（如果使用了 useSearchParams），
 *     或者更简单地，由于这里只依赖 AuthContext，确保它是一个纯客户端组件且不依赖构建时不可用的数据。
 *   - [Fix]: 移除可能导致构建时预渲染失败的逻辑。
 *   - [Fix]: 移除冗余的 dynamic 包装，改用 mounted 守卫模式解决加载卡死。
 */
/**
 * @file src/app/page.tsx
 * @description 应用程序的根入口页面。根据用户的认证状态，自动重定向至仪表盘（/app/dashboard）或登录页（/login）。
 * @modification
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import DetailLoading from '@/components/ui/DetailLoading';

const HomeContent = () => {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  const [isRedirecting, setIsRedirecting] = useState(false);

  useEffect(() => {
    // 仅在客户端执行，且未在重定向中
    if (!isLoading && !isRedirecting) {
      setIsRedirecting(true);
      if (isAuthenticated) {
        router.replace('/app/dashboard');
      } else {
        router.replace('/login');
      }
    }
  }, [isLoading, isAuthenticated, router, isRedirecting]);

  return <DetailLoading />;
}

// 默认导出 LoginPage 组件
const HomePage = (): React.JSX.Element => {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return <DetailLoading />;
  }

  return <HomeContent />;
}

export default HomePage;
