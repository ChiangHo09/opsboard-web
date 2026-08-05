/**
 * @file src/app/app/page.tsx
 * @description /app 的根页面，自动重定向到仪表盘。
 * @modification
 *   - [Fix]: 将页面改造为客户端组件，使用 `useRouter` 和 `useEffect` 进行路由，
 *     修复因 `redirect` 导致的在静态导出模式下的无限刷新循环。
 */
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DetailLoading from '@/components/ui/DetailLoading';

const AppRootPage = () => {
  const router = useRouter();

  useEffect(() => {
    router.replace('/app/dashboard');
  }, [router]);

  // 在路由跳转完成前，显示加载状态
  return <DetailLoading />;
}

export default AppRootPage;
