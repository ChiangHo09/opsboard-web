/**
 * @file DeveloperOptionsTab.tsx
 * @description 开发人员选项标签页组件，用于测试、调试及安全工具操作。
 * @modification
 * - 移除未使用的变量和导入以通过 ESLint 检查。
 */
'use client';

import { useState, useEffect, useCallback, type JSX } from 'react';
import { createPortal } from 'react-dom';
import {
    Box, Typography, Alert, Button, Card, CardContent, Grid, Divider, Chip, Stack,
    Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions,
    CircularProgress, type AlertColor, Avatar, Zoom
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { useNotification } from '@/contexts/NotificationContext';
import GlobalErrorFallback from '@/components/GlobalErrorFallback';
import CrazyThursdayEgg from '@/components/CrazyThursdayEgg';
import { securityApi, type RotateResult } from '@/api/securityApi';

/**
 * @component RotateResultDialog
 * @description 密钥轮转专用结果展示弹窗，符合项目“提示页面”设计规范
 */
const RotateResultDialog = ({
    open,
    onClose,
    result
}: {
    open: boolean;
    onClose: () => void;
    result: RotateResult | null
}) => {
    if (!result) return null;

    const hasFailed = result.failed > 0;

    return (
        <Dialog
            open={open}
            onClose={onClose}
            TransitionComponent={Zoom}
            PaperProps={{
                elevation: 0,
                sx: {
                    borderRadius: '28px',
                    boxShadow: '0 24px 48px rgba(0,0,0,0.12)',
                    maxWidth: '440px',
                    width: '100%',
                    overflow: 'hidden'
                }
            }}
        >
            <Box sx={{ p: 5, pb: 4, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                <Avatar
                    sx={{
                        width: 80,
                        height: 80,
                        bgcolor: hasFailed ? 'warning.light' : 'success.light',
                        color: hasFailed ? 'warning.main' : 'success.main',
                        mb: 3,
                        boxShadow: `0 8px 24px ${hasFailed ? 'rgba(237, 108, 2, 0.2)' : 'rgba(46, 125, 50, 0.2)'}`
                    }}
                >
                    {hasFailed ? (
                        <WarningAmberIcon sx={{ fontSize: 45 }} />
                    ) : (
                        <CheckCircleOutlineIcon sx={{ fontSize: 45 }} />
                    )}
                </Avatar>

                <Typography variant="h5" fontWeight="600" gutterBottom>
                    {hasFailed ? '轮转部分完成' : '密钥轮转成功'}
                </Typography>

                <Divider sx={{ width: '32px', height: '3px', bgcolor: hasFailed ? 'warning.main' : 'success.main', borderRadius: '4px', mb: 3 }} />

                <Typography variant="body2" color="text.secondary" sx={{ mb: 4, px: 2 }}>
                    {result.message}
                </Typography>

                <Box sx={{
                    width: '100%',
                    bgcolor: 'grey.50',
                    borderRadius: '16px',
                    p: 2,
                    mb: 4,
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, 1fr)',
                    gap: 2
                }}>
                    <Box>
                        <Typography variant="caption" color="text.secondary" display="block">扫描总数</Typography>
                        <Typography variant="subtitle1" fontWeight="700">{result.total}</Typography>
                    </Box>
                    <Box>
                        <Typography variant="caption" color="text.secondary" display="block">已迁移</Typography>
                        <Typography variant="subtitle1" fontWeight="700" color="success.main">{result.migrated}</Typography>
                    </Box>
                    <Box>
                        <Typography variant="caption" color="text.secondary" display="block">无需迁移</Typography>
                        <Typography variant="subtitle1" fontWeight="700">{result.alreadyCurrent}</Typography>
                    </Box>
                    <Box>
                        <Typography variant="caption" color="text.secondary" display="block">失败</Typography>
                        <Typography variant="subtitle1" fontWeight="700" color={hasFailed ? 'error.main' : 'text.primary'}>
                            {result.failed}
                        </Typography>
                    </Box>
                </Box>

                <Button
                    variant="contained"
                    fullWidth
                    size="large"
                    onClick={onClose}
                    sx={{
                        borderRadius: '50px',
                        py: 1.5,
                        boxShadow: 'none',
                        '&:hover': { boxShadow: 'none' }
                    }}
                >
                    我知道了
                </Button>
            </Box>

            <Box sx={{ p: 1.5, bgcolor: 'grey.50', textAlign: 'center', borderTop: '1px solid', borderColor: 'divider' }}>
                <Typography variant="caption" color="text.disabled" sx={{ letterSpacing: '0.05em', fontWeight: 700 }}>
                    OPSBOARD SECURITY UTILITY
                </Typography>
            </Box>
        </Dialog>
    );
};

const DeveloperOptionsTab = (): JSX.Element => {
    const [shouldThrow, setShouldThrow] = useState(false);
    const [isGlobalCrash, setIsGlobalCrash] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [showEgg, setShowEgg] = useState(false);

    // 密钥轮转相关状态
    const [rotateConfirmOpen, setRotateConfirmOpen] = useState(false);
    const [rotateResultOpen, setRotateResultOpen] = useState(false);
    const [rotating, setRotating] = useState(false);
    const [rotateResult, setRotateResult] = useState<RotateResult | null>(null);

    const router = useRouter();
    const { triggerSessionTimeout } = useAuth();
    const showNotification = useNotification();

    useEffect(() => {
        setMounted(true);
    }, []);

    const handleTriggerEventError = () => {
        throw new Error('这是一个测试用的事件处理错误！');
    };

    const handleTriggerAsyncError = async () => {
        await new Promise((_, reject) => setTimeout(() => reject(new Error('这是一个测试用的异步错误！')), 500));
    };

    const handleTriggerGlobalCrash = () => {
        setIsGlobalCrash(true);
    };

    const handleTrigger404 = () => {
        router.push('/app/this-page-does-not-exist');
    };

    const handleTestNotification = (severity: AlertColor) => {
        const messages = {
            success: '操作成功！这是一条成功通知示例。',
            info: '提示信息：这是一条普通提示通知示例。',
            warning: '警告：这是一条警告通知示例，请注意。',
            error: '错误：操作失败！这是一条错误通知示例。',
        };
        showNotification(messages[severity], severity);
    };

    // 执行密钥轮转
    const handleRotateKeys = useCallback(async () => {
        setRotateConfirmOpen(false);
        setRotating(true);
        setRotateResult(null);

        try {
            const result = await securityApi.rotateKeys();
            setRotateResult(result);
            setRotateResultOpen(true);
        } catch (err) {
            showNotification('密钥轮转执行失败', 'error');
            console.error('[KeyRotation]', err);
        } finally {
            setRotating(false);
        }
    }, [showNotification]);

    // 如果触发了全局崩溃，使用 Portal 渲染全屏错误页，覆盖所有内容
    if (isGlobalCrash && mounted && typeof document !== 'undefined') {
        return createPortal(
            <Box sx={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', zIndex: 9999 }}>
                <GlobalErrorFallback />
            </Box>,
            document.body
        );
    }

    if (shouldThrow) {
        throw new Error('这是一个测试用的渲染错误！');
    }

    const errorOptions = [
        {
            title: '渲染错误 (Render Error)',
            description: '在 React 组件渲染过程中抛出错误，触发局部的 Error Boundary。',
            action: () => setShouldThrow(true),
            color: 'error' as const,
            variant: 'contained' as const,
        },
        {
            title: '全局应用崩溃 (Global App Crash)',
            description: '模拟系统级严重崩溃。强制渲染全屏错误页面，覆盖所有内容。',
            action: handleTriggerGlobalCrash,
            color: 'error' as const,
            variant: 'contained' as const,
        },
        {
            title: '事件错误 (Event Error)',
            description: '在按钮点击事件中直接抛出错误。仅控制台可见，UI 不会变化。',
            action: handleTriggerEventError,
            color: 'error' as const,
            variant: 'outlined' as const,
        },
        {
            title: '异步错误 (Async Error)',
            description: '在 Promise 异步操作中抛出错误。仅控制台可见，UI 不会变化。',
            action: handleTriggerAsyncError,
            color: 'warning' as const,
            variant: 'outlined' as const,
        },
        {
            title: '404 页面',
            description: '跳转到一个不存在的路径，测试 Next.js 的 Not Found 页面。',
            action: handleTrigger404,
            color: 'info' as const,
            variant: 'contained' as const,
        },
        {
            title: '触发会话超时 (Session Timeout)',
            description: '调用系统内置的超时逻辑，触发安全锁定界面。',
            action: triggerSessionTimeout,
            color: 'secondary' as const,
            variant: 'contained' as const,
        },
    ];

    const buildInfo = {
        environment: process.env.NODE_ENV || 'development',
        commitHash: process.env.NEXT_PUBLIC_GIT_COMMIT_SHA || 'Unknown',
        buildTime: new Date().toLocaleString(),
        apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL || '/api',
    };

    return (
        <>
            <Box sx={{ p: 3 }}>
                <Alert severity="warning" sx={{ mb: 4 }}>
                    警告：以下操作将故意触发错误、跳转或锁定会话，仅用于测试系统的健壮性和错误处理机制。
                </Alert>

                {/* 1. 异常与边界测试 */}
                <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 'bold' }}>异常与边界测试</Typography>
                <Grid container spacing={3} sx={{ mb: 4 }}>
                    {errorOptions.map((option, index) => (
                        <Grid item xs={12} md={6} lg={4} key={index}>
                            <Card variant="outlined" sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                                <CardContent sx={{ flexGrow: 1 }}>
                                    <Typography variant="subtitle2" fontWeight="bold" gutterBottom>
                                        {option.title}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 2 }}>
                                        {option.description}
                                    </Typography>
                                    <Button
                                        variant={option.variant}
                                        color={option.color}
                                        onClick={option.action}
                                        fullWidth
                                        size="small"
                                    >
                                        <Box component="span" sx={{ transform: 'translateY(1px)', display: 'inline-block' }}>立即触发</Box>
                                    </Button>
                                </CardContent>
                            </Card>
                        </Grid>
                    ))}
                </Grid>

                <Divider sx={{ my: 4 }} />

                {/* 2. 通知与彩蛋测试 */}
                <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 'bold' }}>通知与彩蛋测试</Typography>
                <Card variant="outlined" sx={{ mb: 4 }}>
                    <CardContent>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            点击下方按钮以触发不同类型的全局通知或彩蛋。
                        </Typography>
                        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                            <Button variant="contained" color="success" onClick={() => handleTestNotification('success')}>
                                <Box component="span" sx={{ transform: 'translateY(1px)', display: 'inline-block' }}>Success 通知</Box>
                            </Button>
                            <Button variant="contained" color="info" onClick={() => handleTestNotification('info')}>
                                <Box component="span" sx={{ transform: 'translateY(1px)', display: 'inline-block' }}>Info 通知</Box>
                            </Button>
                            <Button variant="contained" color="warning" onClick={() => handleTestNotification('warning')}>
                                <Box component="span" sx={{ transform: 'translateY(1px)', display: 'inline-block' }}>Warning 通知</Box>
                            </Button>
                            <Button variant="contained" color="error" onClick={() => handleTestNotification('error')}>
                                <Box component="span" sx={{ transform: 'translateY(1px)', display: 'inline-block' }}>Error 通知</Box>
                            </Button>
                            <Button
                                variant="contained"
                                onClick={() => setShowEgg(true)}
                                sx={{
                                    bgcolor: '#E60012',
                                    color: '#ffffff',
                                    '&:hover': {
                                        bgcolor: '#cc0010'
                                    }
                                }}
                            >
                                <Box component="span" sx={{ transform: 'translateY(1px)', display: 'inline-block' }}>疯狂星期四彩蛋</Box>
                            </Button>
                        </Stack>
                    </CardContent>
                </Card>

                <Divider sx={{ my: 4 }} />

                {/* 3. 安全工具 */}
                <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 'bold' }}>安全工具</Typography>
                <Card variant="outlined" sx={{ mb: 4 }}>
                    <CardContent>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                            密钥轮转：全量扫描数据库中所有加密字段，将使用旧密钥加密的数据迁移到当前主密钥。
                        </Typography>
                        <Alert severity="info" sx={{ mb: 2 }}>
                            操作前请确认已在配置文件中将新密钥设为 <code>customKey</code>，旧密钥放入 <code>oldKeys</code> 列表。
                        </Alert>
                        <Button
                            variant="contained"
                            color="warning"
                            onClick={() => setRotateConfirmOpen(true)}
                            disabled={rotating}
                            startIcon={rotating ? <CircularProgress size={16} color="inherit" /> : undefined}
                            sx={{ borderRadius: 2 }}
                        >
                            <Box component="span" sx={{ transform: 'translateY(1px)', display: 'inline-block' }}>
                                {rotating ? '轮转执行中...' : '启动密钥轮转'}
                            </Box>
                        </Button>
                    </CardContent>
                </Card>

                <Divider sx={{ my: 4 }} />

                {/* 4. 环境与构建信息 */}
                <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 'bold' }}>环境与构建信息</Typography>
                <Card variant="outlined">
                    <CardContent>
                        <Grid container spacing={2}>
                            <Grid item xs={12} sm={6} md={3}>
                                <Typography variant="caption" color="text.secondary" display="block">当前环境 (NODE_ENV)</Typography>
                                <Chip label={buildInfo.environment} color={buildInfo.environment === 'production' ? 'primary' : 'warning'} size="small" sx={{ mt: 0.5, '& .MuiChip-label': { mt: '-1px' } }} />
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <Typography variant="caption" color="text.secondary" display="block">API Base URL</Typography>
                                <Typography variant="body2" sx={{ mt: 0.5, fontFamily: 'monospace' }}>{buildInfo.apiBaseUrl}</Typography>
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <Typography variant="caption" color="text.secondary" display="block">Git Commit</Typography>
                                <Typography variant="body2" sx={{ mt: 0.5, fontFamily: 'monospace' }}>{buildInfo.commitHash}</Typography>
                            </Grid>
                            <Grid item xs={12} sm={6} md={3}>
                                <Typography variant="caption" color="text.secondary" display="block">客户端时间</Typography>
                                <Typography variant="body2" sx={{ mt: 0.5 }}>{buildInfo.buildTime}</Typography>
                            </Grid>
                        </Grid>
                    </CardContent>
                </Card>
            </Box>

            {/* 二次确认对话框 */}
            <Dialog
                open={rotateConfirmOpen}
                onClose={() => setRotateConfirmOpen(false)}
                PaperProps={{ sx: { borderRadius: '20px', p: 1 } }}
            >
                <DialogTitle sx={{ fontWeight: 700 }}>确认执行密钥轮转</DialogTitle>
                <DialogContent>
                    <DialogContentText sx={{ mb: 2 }}>
                        此操作将扫描整个数据库并将加密数据迁移至当前主密钥。
                        一旦启动，请勿关闭窗口或停止后端运行。
                    </DialogContentText>
                    <Box component="ul" sx={{ pl: 2, '& li': { mb: 1, color: 'text.secondary' } }}>
                        <li><Typography variant="body2">配置文件中的 <code>customKey</code> 已更新</Typography></li>
                        <li><Typography variant="body2">旧密钥已正确放入 <code>oldKeys</code> 列表</Typography></li>
                        <li><Typography variant="body2">后端服务已重新启动并应用最新配置</Typography></li>
                    </Box>
                </DialogContent>
                <DialogActions sx={{ p: 3 }}>
                    <Button onClick={() => setRotateConfirmOpen(false)} sx={{ color: 'text.secondary' }}>取消</Button>
                    <Button
                        onClick={handleRotateKeys}
                        variant="contained"
                        color="warning"
                        sx={{ borderRadius: '50px', px: 4 }}
                        autoFocus
                    >
                        确认执行
                    </Button>
                </DialogActions>
            </Dialog>

            {/* 结果展示弹窗 */}
            <RotateResultDialog
                open={rotateResultOpen}
                onClose={() => setRotateResultOpen(false)}
                result={rotateResult}
            />

            <CrazyThursdayEgg open={showEgg} onClose={() => setShowEgg(false)} />
        </>
    );
};

export default DeveloperOptionsTab;

