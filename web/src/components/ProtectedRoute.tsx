/**
 * @file src/components/ProtectedRoute.tsx
 * @description 路由保护组件，负责拦截未认证用户的访问并自动重定向至登录页。
 * @modification
 * - [Fix]: 适配 Next.js 路由系统，移除 React Router 依赖。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
'use client';

import { type JSX, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { Box, CircularProgress } from '@mui/material';

interface ProtectedRouteProps {
    children: React.ReactNode;
}

const ProtectedRoute = ({ children }: ProtectedRouteProps): JSX.Element | null => {
    const { isAuthenticated, isLoading } = useAuth();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        if (!isLoading && !isAuthenticated) {
            // 保存用户尝试访问的原始位置，以便登录后可以将他们重定向回去。
            // 注意：Next.js 的 router.push 不支持直接传递 state，通常通过 URL 参数或 cookie/localStorage 传递
            // 这里简单起见，直接跳转到登录页，实际项目中可以考虑将 redirectUrl 作为 query param 传递
            const redirectUrl = pathname ? encodeURIComponent(pathname) : '';
            router.push(`/login?redirect=${redirectUrl}`);
        }
    }, [isAuthenticated, isLoading, router, pathname]);

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <CircularProgress />
            </Box>
        );
    }

    if (!isAuthenticated) {
        return null;
    }

    return <>{children}</>;
};

export default ProtectedRoute;
