/**
 * @file AuthContext.tsx
 * @description 提供了全局认证状态管理。
 * @modification
 * - 移除未使用的 ErrorCode 导入以通过 ESLint 检查
 */
'use client';

import { createContext, useState, useEffect, useMemo, useRef, useCallback, type ReactNode, type JSX } from 'react';
import { login as apiLogin, lock as apiLock, type Credentials } from '@/api/auth';
import { getMe } from '@/api/user';
import type { User } from '@/types/user';
import { Box, CircularProgress } from '@mui/material';
import { ApiError, clearApiState } from '@/api/client';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import SessionExpiredOverlay from '@/components/auth/SessionExpiredOverlay';

// 不活动超时时间 (毫秒)。测试时设为 1 分钟 (60 * 1000)，生产环境建议 60 分钟 (60 * 60 * 1000)。
const INACTIVITY_TIMEOUT = 60 * 60 * 1000;
// 持久化锁定标记，用于刷新后仍保持锁定，防止通过 F5 绕过安全锁定
const SESSION_LOCKED_KEY = 'sessionLocked';

interface AuthContextType {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    login: (_credentials: Credentials) => Promise<void>;
    logout: () => void;
    triggerSessionTimeout: () => void;
    error: string | null;
    permissions: string[]; // [New]
    hasPermission: (permission: string) => boolean; // [New]
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
    children: ReactNode;
}



export const AuthProvider = ({ children }: AuthProviderProps): JSX.Element => {
    const [isMounted, setIsMounted] = useState(false);
    const [accessToken, setAccessToken] = useState<string | null>(null);
    const [user, setUser] = useState<User | null>(null);
    const [permissions, setPermissions] = useState<string[]>([]); // [New]
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isSessionExpired, setIsSessionExpired] = useState(false);

    const router = useRouter();
    const queryClient = useQueryClient();
    const isLoggingIn = useRef(false);
    const lastActivityTime = useRef<number>(Date.now());

    // 彻底清理会话数据
    const clearSession = useCallback(() => {
        if (typeof window !== 'undefined') {
            sessionStorage.clear(); // 清理所有会话缓存
            // [Fix]: 仅清除应用自身存储的 localStorage key，避免误清除第三方库的数据
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
            localStorage.removeItem('permissions');
        }
        clearApiState();        // 重置 API 客户端内部状态 (如 refreshTokenPromise)
        setAccessToken(null);
        setUser(null);
        setPermissions([]); // [New]
        setError(null);
        queryClient.clear();
    }, [queryClient]);

    // 触发会话超时锁定
    const triggerSessionTimeout = useCallback(() => {
        // [Fix]: 不再立即调用 clearSession()。
        // 因为 clearSession 会清除 token，可能导致某些路由守卫或 useEffect 立即重定向到 /login，
        // 从而让用户看不到"安全锁定"界面就直接跳转了。
        // 我们改为只设置 isSessionExpired 状态，
        // 真正的清理工作可以在 Overlay 中点击"重新登录"时进行，或者在此处延迟进行。
        // [Fix]: 写入持久化锁定标记，防止刷新后绕过锁定（Bug 1）
        try {
            sessionStorage.setItem(SESSION_LOCKED_KEY, '1');
        } catch (e) {
            console.error('Failed to set session locked flag', e);
        }
        setIsSessionExpired(true);

        // [Security]: 通知服务端递增 session_version，使当前 refreshToken 失效。
        // 这样即使攻击者从 DevTools Console 拿到 refreshToken 也无法刷新 access token。
        // 异步调用，不阻塞 UI；失败也不影响锁定（access token 过期后 API 本身会返回 401）。
        const refreshToken = sessionStorage.getItem('refreshToken');
        if (refreshToken) {
            apiLock(refreshToken).catch(() => {
                // 忽略错误：即使通知失败，服务端 access token 过期仍是最终安全边界
            });
        }
    }, []);

    // 监听用户活动并更新最后活动时间
    useEffect(() => {
        if (!accessToken || isSessionExpired) return;

        const events = ['mousedown', 'keydown', 'scroll', 'touchstart', 'mousemove'];
        const handleActivity = () => {
            lastActivityTime.current = Date.now();
        };

        // [Fix: Bug 2] 切回可见/聚焦时立即检查是否已超时，防止后台标签页切回后延迟锁定
        const interval = setInterval(() => {
            const now = Date.now();
            if (now - lastActivityTime.current >= INACTIVITY_TIMEOUT) {
                triggerSessionTimeout();
                clearInterval(interval);
            }
        }, 5000);

        const handleVisibilityOrFocus = () => {
            if (document.visibilityState === 'visible' || document.hasFocus()) {
                const now = Date.now();
                if (now - lastActivityTime.current >= INACTIVITY_TIMEOUT) {
                    triggerSessionTimeout();
                    clearInterval(interval);
                }
            }
        };

        events.forEach(event => window.addEventListener(event, handleActivity));
        document.addEventListener('visibilitychange', handleVisibilityOrFocus);
        window.addEventListener('focus', handleVisibilityOrFocus);

        return () => {
            events.forEach(event => window.removeEventListener(event, handleActivity));
            document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
            window.removeEventListener('focus', handleVisibilityOrFocus);
            clearInterval(interval);
        };
    }, [accessToken, isSessionExpired, triggerSessionTimeout]);

    useEffect(() => {
        setIsMounted(true);
        const token = sessionStorage.getItem('accessToken');
        // [Fix: Bug 1] 恢复持久化锁定态：刷新后仍保持锁定，防止 F5 绕过安全锁定
        // 放在挂载时检查，确保锁定标记存在时立即恢复锁定界面
        if (!token) {
            try {
                sessionStorage.removeItem(SESSION_LOCKED_KEY);
            } catch (e) {
                console.error('Failed to clear session locked flag', e);
            }
        } else {
            try {
                if (sessionStorage.getItem(SESSION_LOCKED_KEY)) {
                    setIsSessionExpired(true);
                }
            } catch (e) {
                console.error('Failed to read session locked flag', e);
            }
        }
        // 尝试从 sessionStorage 恢复权限 (可选，防止刷新闪烁，但在 getMe 中也会更新)
        const storedPermissions = sessionStorage.getItem('permissions');
        if (storedPermissions) {
            try {
                setPermissions(JSON.parse(storedPermissions));
            } catch (e) {
                console.error("Failed to parse permissions from storage", e);
            }
        }
        setAccessToken(token);
        if (!token) {
            setIsLoading(false);
        }
    }, []);

    const logout = useCallback(() => {
        // 清除持久化锁定标记（如锁定期间用户主动退出）
        try {
            sessionStorage.removeItem(SESSION_LOCKED_KEY);
        } catch (e) {
            console.error('Failed to remove session locked flag', e);
        }
        clearSession();
        setIsSessionExpired(false);
        isLoggingIn.current = false;
        router.push('/login');
    }, [router, clearSession]);

    useEffect(() => {
        if (!isMounted) return;

        let isMountedEffect = true;
        const fetchUser = async () => {
            if (accessToken) {
                try {
                    // 仅在没有用户信息时显示加载状态，避免重复请求时的闪烁
                    // 注意：这里不再依赖 user 变量，防止死循环
                    setIsLoading(true);
                    const currentUser = await getMe();
                    if (isMountedEffect) {
                        setUser(currentUser);
                        // [New] 更新权限
                        if (currentUser.permissions) {
                            setPermissions(currentUser.permissions);
                            sessionStorage.setItem('permissions', JSON.stringify(currentUser.permissions));
                        }
                        setError(null);
                    }
                } catch (err) {
                    if (isMountedEffect) {
                        console.error("Failed to fetch user:", err);
                        if (err instanceof ApiError && err.status === 401) {
                            // [Fix: Bug 1] 锁定态下不触发自动登出，
                            // 否则刷新恢复锁定后，getMe 的 401 会立即 logout 并把用户踢回登录页。
                            let locked = false;
                            try {
                                locked = sessionStorage.getItem(SESSION_LOCKED_KEY) === '1';
                            } catch (e) {
                                console.error('Failed to read session locked flag', e);
                            }
                            setUser(null);
                            if (!locked) {
                                logout();
                            }
                        }
                    }
                } finally {
                    if (isMountedEffect) setIsLoading(false);
                }
            } else {
                if (isMountedEffect) {
                    setUser(null);
                    setPermissions([]);
                    setIsLoading(false);
                }
            }
        };

        void fetchUser();

        return () => {
            isMountedEffect = false;
        };
    }, [accessToken, logout, isMounted]); // [Fix]: 移除 user 依赖，解决死循环

    const login = useCallback(async (credentials: Credentials) => {
        if (isLoggingIn.current) return;

        isLoggingIn.current = true;
        setError(null);
        setIsLoading(true);

        try {
            // 传递 skipErrorHandling: true，让 api/index.ts 不自动弹 Toast
            // 这样我们可以在这里捕获错误，并决定如何展示（例如在输入框下方显示 Alert）
            // 但 api/auth.ts 中的 login 函数需要支持传递 options，或者我们需要修改 api/auth.ts
            // 暂时假设 api/auth.ts 的 login 内部调用 api() 时没有传递 skipErrorHandling
            // 那么 api/index.ts 会抛出 ApiError 并且触发全局 Toast (如果是业务错误)

            // 为了避免重复提示（全局 Toast + 页面 Alert），我们需要一种机制
            // 1. 修改 api/auth.ts 让 login 支持 skipErrorHandling (最佳)
            // 2. 或者在这里捕获错误后，不再设置 error 状态，只依赖全局 Toast (简单)
            // 3. 或者在这里捕获错误，设置 error 状态，但 api/index.ts 已经弹了 Toast (重复)

            // 鉴于用户反馈“页面toast通知还是‘发生未知错误’”，说明 api/index.ts 的全局处理生效了，
            // 但是 message 是 "Unknown Error" 或者类似的模糊信息。
            // 这通常是因为后端返回的 JSON 结构前端没解析对，或者前端 ApiError 构造时没取到 message。

            const response = await apiLogin(credentials);
            if (!response || !response.accessToken || !response.refreshToken) {
                throw new Error("登录响应无效，未收到令牌。");
            }
            sessionStorage.setItem('accessToken', response.accessToken);
            sessionStorage.setItem('refreshToken', response.refreshToken);

            // [New] 保存权限
            if (response.permissions) {
                setPermissions(response.permissions);
                sessionStorage.setItem('permissions', JSON.stringify(response.permissions));
            }

            setAccessToken(response.accessToken);
            setIsSessionExpired(false);
            lastActivityTime.current = Date.now();
            // [Fix: Bug 1] 登录成功清除持久化锁定标记，避免残留导致下次误锁定
            try {
                sessionStorage.removeItem(SESSION_LOCKED_KEY);
            } catch (e) {
                console.error('Failed to remove session locked flag', e);
            }

            router.push('/app/dashboard');
        } catch (err: unknown) {
            // 这里捕获到的 err 应该是 ApiError (如果来自 api/index.ts)
            // 我们将其重新抛出，或者设置到 error 状态供 UI 显示

            let errorMessage = '登录失败，请检查您的凭据。';
            if (err instanceof ApiError) {
                // 优先使用后端通过 WithDetail 附加的具体详情（存在 error.data 中），
                // 否则回退到通用 message。与 errorHandler.ts 保持一致。
                if (typeof err.data === 'string' && err.data) {
                    errorMessage = err.data;
                } else {
                    errorMessage = err.message;
                }
            } else if (err instanceof Error) {
                errorMessage = err.message;
            }
            setError(errorMessage);
            throw err; // 重新抛出，以便调用者也能感知（虽然调用者可能只关心 Promise 状态）
        } finally {
            setIsLoading(false);
            isLoggingIn.current = false;
        }
    }, [router]);

    // [New] 检查是否有权限
    const hasPermission = useCallback((permission: string) => {
        // 如果是超级管理员 (假设 user.role 也可以判断，但通常用 content.permissions)
        // 或者 specifically 检查 permissions 数组
        // 这里简单实现：只要 permissions 数组包含该 permission 即可
        // 也可以实现通配符，如 'user:*'
        if (!permissions) return false;
        return permissions.includes(permission) || permissions.includes('*:*') || permissions.includes('system:manage'); // 简单放行 system:manage
    }, [permissions]);

    const value = useMemo(() => ({
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        triggerSessionTimeout,
        error,
        permissions, // [New]
        hasPermission, // [New]
    }), [user, isLoading, login, logout, triggerSessionTimeout, error, permissions, hasPermission]);

    // [Fix]: 修改被卡死在死循环加载的条件，同时防止真正的白屏
    // 只有在没挂载好、或者正在加载（且系统认为此时有有效 accessToken 在尝试读取 user）时才阻塞页面。
    // 去掉对 `!user` 的依赖，因为一旦 user 获取失败（如 401），isLoading 会立刻变为 false，这时候页面不能卡死，应该渲染下去然后靠子路由的重定向生效。
    if (!isMounted || (isLoading && accessToken)) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', bgcolor: 'background.default' }}>
                <CircularProgress />
            </Box>
        );
    }

    return (
        <AuthContext.Provider value={value}>
            {/* [Security]: 锁定时卸载整个应用树，只渲染锁定界面。
                避免 DevTools 删除 Overlay DOM 后底层 UI 仍可交互。
                真正的安全边界是服务端 access token 过期（401），
                此处仅做 UX 层引导，确保正常用户无法绕过锁定。 */}
            {isSessionExpired ? <SessionExpiredOverlay /> : children}
        </AuthContext.Provider>
    );
};
