/**
 * @file src/components/ReAuthModal.tsx
 * @description 重新认证模态框，用于在会话超时或 Token 失效时拦截用户并引导重新登录。
 * @modification
 * - [修复]: 移除不可序列化的回调 props，改用事件总线或内部状态管理。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
'use client';

import { useState, useEffect, useCallback } from 'react';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, TextField, CircularProgress, Alert } from '@mui/material';
import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';

interface ReAuthModalProps {
    open: boolean;
    // 移除不可序列化的函数 props
    // onLoginSuccess: () => void;
    // onLogout: () => void;
}

export const ReAuthModal = ({ open }: ReAuthModalProps) => {
    const { login, logout } = useAuth();
    const router = useRouter();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleLogin = async () => {
        setIsLoading(true);
        setError(null);
        try {
            await login({ username, password });
            setUsername('');
            setPassword('');
            // 登录成功后，可以通过刷新页面或触发全局事件来通知父组件
            // 这里简单地关闭模态框（由父组件控制 open 状态）并刷新页面以恢复状态
            window.location.reload();
        } catch (_err) {
            setError('登录失败，请检查您的凭据。');
        } finally {
            setIsLoading(false);
        }
    };

    const handleLogout = useCallback(() => {
        logout();
        router.push('/login');
    }, [logout, router]);

    const handleKeyPress = (event: React.KeyboardEvent) => {
        if (event.key === 'Enter') {
            void handleLogin();
        }
    };

    useEffect(() => {
        if (!open) {
            setError(null);
            setIsLoading(false);
            setUsername('');
            setPassword('');
        }
    }, [open]);

    return (
        <Dialog open={open} disableEscapeKeyDown>
            <DialogTitle>会话已过期</DialogTitle>
            <DialogContent>
                <DialogContentText sx={{ mb: 2 }}>
                    为了您的账户安全，长时间未操作后需要重新登录。请输入您的凭据以继续。
                </DialogContentText>
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
                <TextField
                    autoFocus
                    margin="dense"
                    id="username"
                    label="用户名"
                    type="text"
                    fullWidth
                    variant="standard"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    disabled={isLoading}
                />
                <TextField
                    margin="dense"
                    id="password"
                    label="密码"
                    type="password"
                    fullWidth
                    variant="standard"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyPress={handleKeyPress}
                    disabled={isLoading}
                />
            </DialogContent>
            <DialogActions sx={{ p: '16px 24px' }}>
                <Button onClick={handleLogout} color="secondary" disabled={isLoading}>
                    退出登录
                </Button>
                <Box sx={{ position: 'relative' }}>
                    <Button onClick={handleLogin} variant="contained" disabled={isLoading}>
                        重新登录
                    </Button>
                    {isLoading && (
                        <CircularProgress
                            size={24}
                            sx={{
                                position: 'absolute',
                                top: '50%',
                                left: '50%',
                                marginTop: '-12px',
                                marginLeft: '-12px',
                            }}
                        />
                    )}
                </Box>
            </DialogActions>
        </Dialog>
    );
};
