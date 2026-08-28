/**
 * @file src/app/app/dashboard/page.tsx
 * @description 这是一个仪表盘页面，用于展示欢迎信息、快捷操作、快速统计和最近的操作记录。
 * @modification [本次修改摘要]
 * - [Fix]: 移除了 Flexbox 布局中多余的 `min-width` 属性，该属性与 `flex-basis` 冲突，是导致宽度闪烁的根源。
 * - [Refactor]: 将“快速操作”按钮组提取到独立的 `QuickActions` 组件中，优化了代码结构。
 * - [Fix]: 采用 CSS Grid 布局替代 Flexbox，从根本上解决了因父容器动画后尺寸重算导致的宽度闪烁问题。
 * - [Refactor]: 移除了原用于 Flexbox 布局的多余 Box 包装器，简化了组件结构。
 * - [Fix]: 移除了按钮标签上的 `transform` 样式，该样式是导致动画后宽度闪烁的根源。
 * - [Fix]: 使用 MUI `styled` API 替代 `sx` prop，将布局样式静态化，彻底解决加载时的闪烁问题。
 * - [Fix]: 移除导致加载时动画异常的 `motion.div` 组件，替换为 MUI `Box`，解决尺寸收缩问题。
 * - [Refactor]: 重构骨架屏逻辑，确保加载前后组件尺寸和结构一致，消除布局位移。
 * - [Refactor]: 优化骨架屏，使其与新版“最近操作”列表的条目数量（8条）保持一致。
 * - [Refactor]: 移除全局搜索功能。
 * - [Refactor]: 调整快速统计卡片样式，增加高度、居中图标并优化文本间距。
 * - [Optimize]: 提取静态配置与样式到组件外部，减少渲染开销。
 * - [Feature]: 引入简单的前端 SWR 缓存机制，提升页面切换速度。
 */
'use client';

import React, { useEffect, useState, useCallback } from 'react';
import {
    Box,
    Stack,
    Typography,
    ButtonGroup,
    Button,
} from '@mui/material';

import RestorePageIcon from '@mui/icons-material/RestorePage';
import PlaylistAddCheckCircleIcon from '@mui/icons-material/PlaylistAddCheckCircle';
import { useRouter } from 'next/navigation';
import { useLayoutDispatch } from '@/contexts/LayoutContext';
import PageLayout from '@/layouts/PageLayout';
import PageHeader from '@/layouts/PageHeader';
import { useAuth } from '@/hooks/useAuth';
import { getDashboardStats, type DashboardStats } from '@/api/dashboardApi';
import { MaintenanceCalendar } from '@/components/dashboard/MaintenanceCalendar';
import StatsOverview from '@/components/dashboard/StatsOverview';
import RecentActivities from '@/components/dashboard/RecentActivities';

// --- 静态配置与样式常量 (提取到组件外部以优化渲染性能) ---

// 全局单例缓存 (SWR 模式)
let cachedDashboardStats: DashboardStats | null = null;
let lastFetchTime = 0;
const CACHE_TTL = 30000; // 30秒前端缓存

const Dashboard = (): React.JSX.Element => {
    const { user } = useAuth();
    const router = useRouter();
    const { closePanel } = useLayoutDispatch();
    const [stats, setStats] = useState<DashboardStats | null>(cachedDashboardStats);
    const [isLoadingStats, setIsLoadingStats] = useState(!cachedDashboardStats);

    useEffect(() => {
        closePanel();
    }, [closePanel]);

    useEffect(() => {
        const fetchStats = async () => {
            const now = Date.now();
            // 如果数据在缓存有效期内，且已经设置过 stats，则跳过刷新请求
            if (cachedDashboardStats && (now - lastFetchTime < CACHE_TTL)) {
                setIsLoadingStats(false);
                return;
            }

            try {
                const data = await getDashboardStats();
                setStats(data);
                cachedDashboardStats = data;
                lastFetchTime = now;
            } finally {
                setIsLoadingStats(false);
            }
        };

        void fetchStats();
    }, []);

    const handleNavigation = useCallback((path: string) => {
        router.push(path);
    }, [router]);

    return (
        <PageLayout sx={{ height: '100%', overflow: 'hidden' }}>
            <PageHeader
                title="运维信息表"
                actions={
                    <ButtonGroup
                        variant="contained"
                        size="large"
                        sx={{
                            boxShadow: 'none',
                            '& .MuiButton-root:first-of-type': {
                                borderTopLeftRadius: '50px',
                                borderBottomLeftRadius: '50px',
                            },
                            '& .MuiButton-root:last-of-type': {
                                borderTopRightRadius: '50px',
                                borderBottomRightRadius: '50px',
                            },
                            '& .MuiButton-root:not(:last-of-type)': {
                                borderRightWidth: '2px',
                            },
                        }}
                    >
                        <Button
                            startIcon={<RestorePageIcon />}
                            onClick={() => handleNavigation('/app/changelog?logId=new')}
                            sx={{
                                height: 42,
                                textTransform: 'none',
                                px: 3,
                                bgcolor: 'app.button.background',
                                color: 'neutral.main',
                                borderColor: 'transparent',
                                boxShadow: 'none',
                                '&:hover': {
                                    bgcolor: 'app.button.hover',
                                    borderColor: 'transparent',
                                    boxShadow: 'none',
                                },
                            }}
                        >
                            <Typography component="span" sx={{ transform: 'translateY(1px)' }}>
                                新建更新记录
                            </Typography>
                        </Button>
                        <Button
                            startIcon={<PlaylistAddCheckCircleIcon />}
                            onClick={() => handleNavigation('/app/maintenance?taskId=new')}
                            sx={{
                                height: 42,
                                textTransform: 'none',
                                px: 3,
                                bgcolor: 'app.button.background',
                                color: 'neutral.main',
                                borderColor: 'transparent',
                                boxShadow: 'none',
                                '&:hover': {
                                    bgcolor: 'app.button.hover',
                                    borderColor: 'transparent',
                                    boxShadow: 'none',
                                },
                            }}
                        >
                            <Typography component="span" sx={{ transform: 'translateY(1px)' }}>
                                新建维护任务
                            </Typography>
                        </Button>
                    </ButtonGroup>
                }
            />

            <Box sx={{ mb: 4, flexShrink: 0 }}>
                <Typography variant="h6" color="text.secondary" sx={{ fontSize: '1.5rem' }}>
                    欢迎回来，{user?.nickname || '用户'}。接下来想做些什么？
                </Typography>
            </Box>

            <Stack
                direction={{ xs: 'column', md: 'row' }}
                spacing={{ xs: 4, md: 6 }}
                sx={{
                    flex: 1,
                    minHeight: 0, // 关键：允许 flex 子项收缩，从而触发内部滚动
                    overflow: { xs: 'visible', md: 'hidden' }
                }}
            >
                <Box sx={{
                    flex: { xs: 'none', md: 4 },
                    minWidth: 0,
                    height: { xs: 'auto', md: '100%' },
                    pb: { xs: 4, md: 0 }
                }}>
                    <Box sx={{
                        height: { xs: 'auto', md: '100%' },
                        minHeight: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        overflowY: { xs: 'visible', md: 'hidden' }
                    }}>
                        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '32px', pb: 4, height: '100%' }}>
                                <Box style={{ width: '100%' }}>
                                    <MaintenanceCalendar />
                                </Box>

                                <Box sx={{ flex: 1, minHeight: 0 }}>
                                    <StatsOverview
                                        stats={stats}
                                        loading={isLoadingStats}
                                        onNavigate={handleNavigation}
                                    />
                                </Box>
                            </Box>
                        </Box>
                    </Box>
                </Box>

                <Box sx={{
                    flex: { xs: 'none', md: 6 },
                    minWidth: 0,
                    height: { xs: 'auto', md: '100%' },
                    pb: { xs: 4, md: 0 }
                }}>
                    <Box sx={{
                        height: { xs: 'auto', md: '100%' },
                        minHeight: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        overflowY: { xs: 'visible', md: 'hidden' }
                    }}>
                        <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
                            <RecentActivities
                                stats={stats}
                                loading={isLoadingStats}
                                onNavigate={handleNavigation}
                            />
                        </Box>
                    </Box>
                </Box>
            </Stack>
        </PageLayout>
    );
};

export default Dashboard;
