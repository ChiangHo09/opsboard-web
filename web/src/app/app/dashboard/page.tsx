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
 * - [Refactor]: 响应式布局重构——lg 及以上左右分栏且日历/卡片弹性高度完整显示；
 *   lg 以下改为横向 scroll-snap 分页（面板1=日历+统计卡片，面板2=最近任务），底部指示点可点击切换。
 * - [Optimize]: 窄屏下隐藏页头按钮文字只留图标，欢迎语字号缩小。
 */
'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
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

    // --- 窄屏横向分页（scroll-snap）---
    const panelsRef = useRef<HTMLDivElement>(null);
    const [activePanel, setActivePanel] = useState(0);

    const handlePanelsScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
        setActivePanel(e.currentTarget.scrollLeft > e.currentTarget.clientWidth / 2 ? 1 : 0);
    }, []);

    const scrollToPanel = useCallback((index: number) => {
        const el = panelsRef.current;
        if (el) {
            el.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' });
        }
    }, []);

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
                                px: { xs: 1.5, sm: 3 },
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
                            <Typography component="span" sx={{ display: { xs: 'none', sm: 'inline' }, transform: 'translateY(1px)' }}>
                                新建更新记录
                            </Typography>
                        </Button>
                        <Button
                            startIcon={<PlaylistAddCheckCircleIcon />}
                            onClick={() => handleNavigation('/app/maintenance?taskId=new')}
                            sx={{
                                height: 42,
                                textTransform: 'none',
                                px: { xs: 1.5, sm: 3 },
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
                            <Typography component="span" sx={{ display: { xs: 'none', sm: 'inline' }, transform: 'translateY(1px)' }}>
                                新建维护任务
                            </Typography>
                        </Button>
                    </ButtonGroup>
                }
            />

            <Box sx={{ mb: { xs: 2, md: 4 }, flexShrink: 0 }}>
                <Typography variant="h6" color="text.secondary" sx={{ fontSize: { xs: '1.15rem', md: '1.5rem' } }}>
                    欢迎回来，{user?.nickname || '用户'}。接下来想做些什么？
                </Typography>
            </Box>

            {/* 窄屏（< lg）：横向 scroll-snap 分页，两块面板各占一屏；宽屏（>= lg）：左右分栏 */}
            <Box
                ref={panelsRef}
                onScroll={handlePanelsScroll}
                sx={{
                    flex: 1,
                    minHeight: 0, // 关键：允许 flex 子项收缩
                    display: 'flex',
                    gap: { xs: 0, lg: 6 },
                    overflowX: { xs: 'auto', lg: 'hidden' },
                    overflowY: 'hidden',
                    scrollSnapType: { xs: 'x mandatory', lg: 'none' },
                    scrollbarWidth: 'none',
                    '&::-webkit-scrollbar': { display: 'none' }
                }}
            >
                {/* 面板 1：运维日历 + 统计卡片（视为一个整体） */}
                <Box sx={{
                    flex: { xs: '0 0 100%', lg: '45 1 0' },
                    minWidth: 0,
                    height: '100%',
                    scrollSnapAlign: 'start',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: { xs: 3, lg: 4 },
                    // 窄屏高度不足时面板内纵向滚动兜底
                    overflowY: { xs: 'auto', lg: 'visible' },
                    pb: { xs: 2, lg: 0 }
                }}>
                    <Box sx={{ flex: { xs: 'none', lg: '1 1 0' }, minHeight: 0 }}>
                        <MaintenanceCalendar />
                    </Box>

                    <Box sx={{
                        flexShrink: 0,
                        height: { xs: 84, lg: 'clamp(72px, 13vh, 116px)' }
                    }}>
                        <StatsOverview
                            stats={stats}
                            loading={isLoadingStats}
                            onNavigate={handleNavigation}
                        />
                    </Box>
                </Box>

                {/* 面板 2：最近任务列表（视为一个整体） */}
                <Box sx={{
                    flex: { xs: '0 0 100%', lg: '55 1 0' },
                    minWidth: 0,
                    height: '100%',
                    scrollSnapAlign: 'start',
                    overflowY: 'auto',
                    pb: { xs: 2, lg: 0 }
                }}>
                    <RecentActivities
                        stats={stats}
                        loading={isLoadingStats}
                        onNavigate={handleNavigation}
                    />
                </Box>
            </Box>

            {/* 窄屏分页指示点 */}
            <Stack
                direction="row"
                spacing={1}
                justifyContent="center"
                sx={{ display: { xs: 'flex', lg: 'none' }, pt: 1, flexShrink: 0 }}
            >
                {[0, 1].map(index => (
                    <Box
                        key={index}
                        onClick={() => scrollToPanel(index)}
                        sx={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            cursor: 'pointer',
                            bgcolor: activePanel === index ? 'primary.main' : 'action.disabled',
                            transition: 'background-color 0.2s'
                        }}
                    />
                ))}
            </Stack>
        </PageLayout>
    );
};

export default Dashboard;
