/**
 * @file src/components/auth/SessionExpiredOverlay.tsx
 * @description 会话过期全屏锁定界面 UI 组件。
 * @modification
 *   - [Fix]: 修复重新登录跳转问题。使用 window.location.href 强制刷新跳转，确保彻底清除应用状态并重定向到登录页。
 *   - [Fix]: 增加完整 localStorage 凭据清理以及当页面已经在 /login 时免刷新的判断，防止跳转死循环。
 */
'use client';

import { Box, Typography, Button, Paper, Divider, Avatar } from '@mui/material';
import LockClockIcon from '@mui/icons-material/LockClock';
import type { JSX } from 'react';
// 移除 useRouter，改用 window.location
// import { useRouter } from 'next/navigation';

const SessionExpiredOverlay = (): JSX.Element => {
    // const router = useRouter();

    const handleReLogin = () => {
        try {
            sessionStorage.removeItem('accessToken');
            sessionStorage.removeItem('refreshToken');
            // 清理 localStorage 持久凭据
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
            localStorage.removeItem('permissions');
        } catch (e) {
            console.error('Failed to clear session storage', e);
        }

        // [核心修复]: 使用 window.location.href 强制跳转
        // 防止已经在 /login 且由于残留缓存触发弹窗后点击又刷新一遍导致死循环
        if (window.location.pathname !== '/login') {
            window.location.href = '/login';
        } else {
            // 如果已经在登录页，只需刷新页面本身状态让 AuthContext 恢复即可，或直接 reload
            window.location.reload();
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
                // 恢复极高不透明度，确保完全遮蔽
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

                    <Typography variant="body1" color="text.secondary" sx={{ mb: 6, textAlign: 'center', fontWeight: 500 }}>
                        会话超时，请重新登录。
                    </Typography>

                    <Button
                        variant="contained"
                        color="primary"
                        size="large"
                        onClick={handleReLogin}
                        sx={{
                            py: 1.8,
                            px: 12,
                            textTransform: 'none',
                            borderRadius: '50px',
                            fontSize: '1.1rem',
                            fontWeight: 600,
                            boxShadow: '0 8px 16px rgba(25, 118, 210, 0.24)',
                        }}
                    >
                        重新登录
                    </Button>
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
