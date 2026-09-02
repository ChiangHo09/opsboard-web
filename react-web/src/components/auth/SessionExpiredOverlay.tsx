/**
 * @file src/components/auth/SessionExpiredOverlay.tsx
 * @description 会话过期全屏锁定界面。支持「重新输入密码续接会话」和「退出登录」两种操作。
 * @modification
 *   - [Fix]: 错误解析与登录页 (AuthContext.login) 对齐，优先展示后端 WithDetail 附加的具体失败原因。
 *   - [Refactor]: 改为全屏背景 + 居中卡片布局，按钮统一使用 CommonButton 通用组件。
 *   - [Design]: 优化视觉层次：主色图标、主操作按钮 full width 突出、次操作文字按钮弱化。
 */
'use client';

import { useState, type JSX, type FormEvent } from 'react';
import { Box, Typography, Avatar, TextField, Alert } from '@mui/material';
import LockClockIcon from '@mui/icons-material/LockClock';
import CommonButton from '@/components/ui/CommonButton';
import { useAuth } from '@/hooks/useAuth';
import { reauth } from '@/api/auth';
import { ApiError } from '@/api/client';

const SessionExpiredOverlay = (): JSX.Element => {
    const { logout } = useAuth();
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleReAuthenticate = async (e?: FormEvent) => {
        e?.preventDefault();
        if (isLoading || !password.trim()) return;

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
            // 与登录页错误解析规则保持一致：优先展示后端 WithDetail 附加的具体原因
            let message = '验证失败，请重试。';
            if (err instanceof ApiError) {
                if (typeof err.data === 'string' && err.data) {
                    message = err.data;
                } else {
                    message = err.message;
                }
            } else if (err instanceof Error && err.message) {
                message = err.message;
            }
            setError(message);
            setIsLoading(false);
        }
    };

    return (
        <Box
            sx={{
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                p: 2,
                backgroundColor: 'background.default',
            }}
        >
            <Box
                sx={{
                    width: '100%',
                    maxWidth: 380,
                    px: 5,
                    py: 6,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    textAlign: 'center',
                }}
            >
                <Avatar
                    sx={{
                        width: 64,
                        height: 64,
                        bgcolor: 'primary.main',
                        mb: 3,
                    }}
                >
                    <LockClockIcon sx={{ fontSize: 36, color: 'common.white' }} />
                </Avatar>

                <Typography variant="h5" component="h2" fontWeight={500} gutterBottom>
                    安全锁定
                </Typography>

                <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
                    长时间未操作，会话已锁定。
                    <br />
                    请输入密码续接会话。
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
                        label="密码"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        disabled={isLoading}
                        autoFocus
                        sx={{ mb: 3 }}
                    />

                    <CommonButton
                        label="续接会话"
                        onClick={() => void handleReAuthenticate()}
                        disabled={isLoading || !password.trim()}
                        loading={isLoading}
                        loadingText="续接中..."
                        sx={{ width: '100%' }}
                    />

                    <CommonButton
                        variant="secondary"
                        label="退出登录"
                        onClick={logout}
                        disabled={isLoading}
                        sx={{ mt: 1, width: '100%' }}
                    />
                </Box>
            </Box>
        </Box>
    );
};

export default SessionExpiredOverlay;
