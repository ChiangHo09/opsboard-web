/**
 * @file layout.tsx
 * @description 应用主布局组件
 * @modification
 * - 移除未使用的 PERMISSIONS 导入以通过 ESLint 检查。
 */
'use client';

import MainLayout from '@/layouts/MainLayout';
import { useAuth } from '@/hooks/useAuth';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import DetailLoading from '@/components/ui/DetailLoading';
import { ROUTE_PERMISSION_MAP, SETTINGS_RELATED_PERMISSIONS } from '@/constants/permissions';

const AppMainLayout = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { isAuthenticated, isLoading, hasPermission } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      router.replace('/login');
      return;
    }

    // [New] 路径权限校验
    if (pathname) {
      // 1. 查找当前路径是否需要权限
      // 支持前缀匹配，例如 /app/maintenance/123 应受 /app/maintenance 保护
      const requiredPermissionKey = Object.keys(ROUTE_PERMISSION_MAP).find(
        (key) => pathname === key || pathname.startsWith(key + '/')
      );

      if (requiredPermissionKey) {
        const requiredPermission = ROUTE_PERMISSION_MAP[requiredPermissionKey];
        let permitted = false;

        // 特殊处理设置页
        if (requiredPermissionKey === '/app/settings') {
          permitted = SETTINGS_RELATED_PERMISSIONS.some(p => hasPermission(p));
        } else {
          permitted = hasPermission(requiredPermission);
        }

        if (!permitted) {
          console.warn(`[Guard] 访问受限: ${pathname}, 需要权限: ${requiredPermission}`);
          router.replace('/app/dashboard');
          return;
        }
      }
    }

    setIsAuthorized(true);
  }, [isLoading, isAuthenticated, pathname, router, hasPermission]);

  if (isLoading || (isAuthenticated && !isAuthorized)) {
    return <DetailLoading />;
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <MainLayout>
      {children}
    </MainLayout>
  );
}


export default AppMainLayout;
