/**
 * @file src/components/auth/SessionExpiredOverlay.tsx
 * @description 会话过期全屏锁定界面 UI 组件。支持「重新输入密码续接会话」和「退出登录」两种模式。
 * @modification
 *   - [Fix]: 修复重新登录跳转问题。使用 window.location.href 强制刷新跳转，确保彻底清除应用状态并重定向到登录页。
 *   - [Fix]: 增加完整 localStorage 凭据清理以及当页面已经在 /login 时免刷新的判断，防止跳转死循环。
 *   - [Fix: Bug 1/3]: 改为内嵌密码验证表单，调用 reauth API 续接会话，
 *     刷新后仍保持锁定（通过持久化标记），锁定期间阻止 API 自动刷新。
 */
'use client';

import { useState, type JSX, type FormEvent } from 'react';
import { Box, Typography, Button, Paper, Divider, Avatar, TextField, Alert, CircularProgress } from '@mui/material';
import LockClockIcon from '@mui/icons-material/LockClock';
import { useAuth } from '@/hooks/useAuth';
import { reauth } from '@/api/auth';

const SessionExpiredOverlay = (): JSX.Element => {
    const { logout } = useAuth();
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleReAuthenticate = async (e: FormEvent) => {
        e.preventDefault();
        if (!password.trim()) return;

        setIsLoading(true);
        setError(null);
        try {
            const refreshToken = sessionStorage.getItem('refreshToken');
            if (!refreshToken) {
                setError('刷新令牌不可用，请重新登录。');
                setIsLoading(false);
                return;
            }
            // 调用续接接口：refreshToken 识别身份 + 密码校验，返回新 token 对
            const result = await reauth(refreshToken, password);
            // 持久化新凭据，并清除锁定标记
            sessionStorage.setItem('accessToken', result.accessToken);
            sessionStorage.setItem('refreshToken', result.refreshToken);
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
            if (result.permissions) {
                sessionStorage.setItem('permissions', JSON.stringify(result.permissions));
            }
            try {
                sessionStorage.removeItem('sessionLocked');
            } catch (_innerErr) {
                // 忽略清理异常
            }
            // 刷新页面以整个应用状态与新 token 对齐（保留当前路径，原地续接）
            window.location.reload();
        } catch (err) {
            const message = '验证失败，请重试。';
            setError(err instanceof Error && err.message ? err.message : message);
            setIsLoading(false);
        }
    };

    const handleLogout = () => {
        logout();
    };

    const handleKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'Enter' && !isLoading) {
            void handleReAuthenticate(event as unknown as FormEvent);
        }
    };

    return (
        <Box
            sx={{
                position: 'fixed',
                inset: 0,
                zIndex: 99999,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(255, 255, 255, 0.98)',
                backdropFilter: 'blur(20px)',
            }}
        >
            <Paper
                elevation={0}
                sx={{
                    maxWidth: 600,
                    width: '90%',
                    borderRadius: 2,
                    boxShadow: '0 32px 64px rgba(0,0,0,0.12)',
                    outline: 'none',
                    overflow: 'hidden',
                    minHeight: '450px',
                    display: 'flex',
                    flexDirection: 'column',
                    backgroundColor: '#fff',
                    border: '1px solid',
                    borderColor: 'grey.100'
                }}
            >
                <Box sx={{ p: 6, flexGrow: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <Avatar
                        sx={{
                            width: 100,
                            height: 100,
                            bgcolor: 'primary.light',
                            mb: 4,
                            boxShadow: '0 8px 24px rgba(0,0,0,0.08)'
                        }}
                    >
                        <LockClockIcon sx={{ fontSize: 55, color: 'primary.main' }} />
                    </Avatar>

                    <Typography variant="h5" component="h2" gutterBottom fontWeight="600" color="text.primary">
                        安全锁定
                    </Typography>

                    <Divider sx={{ width: '40px', height: '3px', bgcolor: 'primary.main', borderRadius: '2px', mb: 3 }} />

                    <Typography variant="body1" color="text.secondary" sx={{ mb: 4, textAlign: 'center', fontWeight: 500 }}>
                        长时间未操作，会话已锁定。请输入密码续接会话。
                    </Typography>

                    {error && (
                        <Alert severity="error" sx={{ mb: 2, width: '100%' }}>
                            {error}
                        </Alert>
                    )}

                    <Box component="form" onSubmit={handleReAuthenticate} sx={{ width: '100%' }}>
                        <TextField
                            fullWidth
                            type="password"
                            label="请输入密码"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            onKeyDown={handleKeyDown}
                            disabled={isLoading}
                            autoFocus
                            size="medium"
                            sx={{ mb: 3 }}
                        />

                        <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
                            <Button
                                variant="outlined"
                                color="inherit"
                                size="large"
                                onClick={handleLogout}
                                disabled={isLoading}
                                sx={{
                                    py: 1.8,
                                    px: 6,
                                    textTransform: 'none',
                                    borderRadius: '50px',
                                    fontSize: '1.1rem',
                                    fontWeight: 600,
                                }}
                            >
                                退出登录
                            </Button>
                            <Button
                                type="submit"
                                variant="contained"
                                color="primary"
                                size="large"
                                disabled={isLoading || !password.trim()}
                                sx={{
                                    py: 1.8,
                                    px: 6,
                                    textTransform: 'none',
                                    borderRadius: '50px',
                                    fontSize: '1.1rem',
                                    fontWeight: 600,
                                    boxShadow: '0 8px 16px rgba(25, 118, 210, 0.24)',
                                    position: 'relative',
                                }}
                            >
                                {isLoading ? <CircularProgress size={24} color="inherit" /> : '续接会话'}
                            </Button>
                        </Box>
                    </Box>
                </Box>

                <Box sx={{ p: 2, bgcolor: 'grey.50', textAlign: 'center', borderTop: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="caption" color="text.disabled" sx={{ letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 700 }}>
                        OpsBoard Security System
                    </Typography>
                </Box>
            </Paper>
        </Box>
    );
}

export default SessionExpiredOverlay;