/**
 * @file src/layouts/MainLayout.tsx
 * @description 应用的主 UI 布局，包含侧边栏和内容区域。
 * @modification
 *   - [Feature]: 集成 CrazyThursdayEgg 彩蛋组件，并在每周四首次加载时触发。
 */
'use client';

import { useState, type JSX, Suspense, useEffect, type ReactNode, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Box,
    IconButton,
    Typography,
    CircularProgress
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

import SideNav from '@/components/SideNav';
import { useLayout, useLayoutDispatch } from '@/contexts/LayoutContext';
import RightSearchPanel from '@/components/RightSearchPanel';
import Modal from '@/components/Modal';
import { pageVariants, pageTransition, mobileOverlayVariants } from '@/utils/animations';
import ErrorBoundary from '@/components/ErrorBoundary';
import LocalErrorFallback from '@/components/LocalErrorFallback';
import { useAuth } from '@/hooks/useAuth';
import PageTransition from '@/components/PageTransition';
import CrazyThursdayEgg from '@/components/CrazyThursdayEgg';

const MotionBox = motion(Box);
const MOBILE_TOP_BAR_HEIGHT = 56;

// 具备详情页能力的模块（通过 URL 参数打开详情/新建弹窗，内部由 useResponsiveDetailView 管理 modal）。
// 跨模块跳转到这些模块时，不在此处提前清理 modal，交由目标模块自行处理，
// 避免 effect 执行时序（子组件先于父组件）导致的“打开后又被父组件清理关闭”。
const MODULES_WITH_DETAIL: string[] = [
    '/app/changelog',
    '/app/tickets',
    '/app/projects',
    '/app/servers',
    '/app/maintenance',
    '/app/customers',
    '/app/settings',
];

interface MainLayoutProps {
    children: ReactNode;
}

const MainLayout = ({ children }: MainLayoutProps): JSX.Element => {
    const { logout } = useAuth();
    const pathname = usePathname();

    const basePath = pathname ? `/${pathname.split('/').filter(Boolean).slice(0, 2).join('/')}` : '';

    const {
        isPanelOpen, panelContent, panelFooter, closePanel,
        togglePanel, panelTitle, panelWidth,
        isMobile, isModalOpen, modalContent, onModalClose,
        requireConfirmation
    } = useLayout();

    const { setIsModalOpen, setModalConfig } = useLayoutDispatch();

    const [sideNavOpen, setSideNavOpen] = useState(false);
    const [showEgg, setShowEgg] = useState(false);

    const prevBasePathRef = useRef(basePath);

    useEffect(() => {
        // 仅当 basePath 发生变化（跨功能模块跳转）时，才清理全局详情状态。
        // 目标模块具备详情能力时（可能通过 URL 参数打开详情/新建窗口），不在此处清理，
        // 交由目标模块自身的 useResponsiveDetailView 处理，避免 effect 时序（子先父后）覆盖打开操作。
        if (prevBasePathRef.current !== basePath) {
            const targetHasDetail = MODULES_WITH_DETAIL.some(prefix => basePath.startsWith(prefix));
            if (!targetHasDetail) {
                setIsModalOpen(false);
                setModalConfig({ content: null, onClose: null });
            }
        }
        prevBasePathRef.current = basePath;
    }, [basePath, setIsModalOpen, setModalConfig]);

    // 检查是否触发疯狂星期四彩蛋
    useEffect(() => {
        const checkCrazyThursday = () => {
            const now = new Date();
            const isThursday = now.getDay() === 4;
            if (!isThursday) return;

            const todayStr = now.toDateString(); // e.g., "Thu Apr 25 2024"
            const lastShownDate = localStorage.getItem('crazyThursdayLastShown');

            if (lastShownDate !== todayStr) {
                // 延迟一点显示，避免与页面加载冲突
                const timer = setTimeout(() => {
                    setShowEgg(true);
                    localStorage.setItem('crazyThursdayLastShown', todayStr);
                }, 1500);
                return () => clearTimeout(timer);
            }
        };

        checkCrazyThursday();
    }, []);

    const modalJSX = (
        <AnimatePresence>
            {isModalOpen && onModalClose && (
                <Modal onClose={() => requireConfirmation(onModalClose)}>
                    {modalContent}
                </Modal>
            )}
        </AnimatePresence>
    );

    return (
        <Box
            sx={{
                display: 'flex',
                height: '100dvh',
                overflow: 'hidden',
                bgcolor: 'app.background',
            }}
        >
            <SideNav
                open={sideNavOpen}
                onToggle={() => setSideNavOpen(o => !o)}
                onLogout={logout}
            />
            <Box
                component="main"
                id="main-content"
                sx={{
                    flexGrow: 1,
                    height: '100%',
                    pt: { xs: `${MOBILE_TOP_BAR_HEIGHT}px`, md: 3 },
                    pb: { xs: 0, md: 3 },
                    pr: { xs: 0, md: 3 },
                    pl: 0,
                    boxSizing: 'border-box',
                    display: 'flex',
                    flexDirection: { xs: 'column', md: 'row' },
                    overflow: 'hidden',
                    position: 'relative',
                    transition: 'padding-top 0.2s',
                }}
            >
                <Box
                    sx={{
                        flexGrow: 1,
                        bgcolor: 'background.paper',
                        borderRadius: { xs: '16px 16px 0 0', md: 2 },
                        boxSizing: 'border-box',
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        transition: 'border-radius 0.2s',
                        minHeight: 0,
                        position: 'relative',
                    }}
                >
                    <Suspense
                        fallback={
                            <Box sx={{
                                width: '100%',
                                height: '100%',
                                display: 'flex',
                                justifyContent: 'center',
                                alignItems: 'center'
                            }}>
                                <CircularProgress />
                            </Box>
                        }
                    >
                        <AnimatePresence mode="wait">
                            <PageTransition key={pathname}>
                                <ErrorBoundary fallback={<LocalErrorFallback />}>
                                    {children}
                                </ErrorBoundary>
                            </PageTransition>
                        </AnimatePresence>
                        {isMobile && modalJSX}
                        {!isMobile && modalJSX}
                    </Suspense>

                    <AnimatePresence>
                        {isMobile && isPanelOpen && (
                            <MotionBox
                                variants={mobileOverlayVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                sx={{
                                    position: 'absolute',
                                    inset: 0,
                                    bgcolor: 'background.paper',
                                    zIndex: 10,
                                    p: 3,
                                    display: 'flex',
                                    flexDirection: 'column',
                                }}
                            >
                                <Box sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    mb: 2,
                                    flexShrink: 0,
                                }}>
                                    <Typography variant="h6" noWrap>{panelTitle}</Typography>
                                    <IconButton size="small" onClick={() => requireConfirmation(togglePanel)} aria-label="close search panel">
                                        <CloseIcon />
                                    </IconButton>
                                </Box>
                                <Box sx={{
                                    mt: 2,
                                    flexGrow: 1,
                                    overflow: 'hidden',
                                    display: 'flex',
                                    flexDirection: 'column',
                                }}>
                                    <AnimatePresence mode="wait">
                                        {isPanelOpen && !panelContent ? (
                                            <MotionBox key="loading-mobile-panel-content" variants={pageVariants}
                                                transition={pageTransition} initial="initial" animate="animate"
                                                exit="exit" sx={{
                                                    width: '100%',
                                                    height: '100%',
                                                    display: 'flex',
                                                    justifyContent: 'center',
                                                    alignItems: 'center',
                                                }}>
                                                <CircularProgress />
                                            </MotionBox>
                                        ) : isPanelOpen && panelContent ? (
                                            <MotionBox key={basePath} variants={pageVariants}
                                                transition={pageTransition} initial="initial" animate="animate"
                                                exit="exit" sx={{
                                                    width: '100%',
                                                    height: '100%',
                                                    boxSizing: 'border-box',
                                                    overflowY: 'auto',
                                                    overflowX: 'hidden',
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                }}>
                                                {panelContent}
                                            </MotionBox>
                                        ) : null}
                                    </AnimatePresence>
                                </Box>
                                {panelFooter && (
                                    <Box sx={{ flexShrink: 0 }}>
                                        {panelFooter}
                                    </Box>
                                )}
                            </MotionBox>
                        )}
                    </AnimatePresence>
                </Box>
                {!isMobile && (
                    <RightSearchPanel
                        open={isPanelOpen}
                        onClose={() => requireConfirmation(closePanel)}
                        title={panelTitle}
                        width={panelWidth}
                        footer={panelFooter}
                    >
                        <AnimatePresence mode="wait">
                            {isPanelOpen && !panelContent ? (
                                <MotionBox key="loading-desktop-panel-content" variants={pageVariants}
                                    transition={pageTransition} initial="initial" animate="animate"
                                    exit="exit" sx={{
                                        width: '100%',
                                        display: 'flex',
                                        justifyContent: 'center',
                                        alignItems: 'center',
                                        py: 6,
                                    }}>
                                    <CircularProgress />
                                </MotionBox>
                            ) : isPanelOpen && panelContent ? (
                                <MotionBox key={basePath} variants={pageVariants}
                                    transition={pageTransition} initial="initial" animate="animate"
                                    exit="exit" sx={{
                                        width: '100%',
                                        boxSizing: 'border-box',
                                        display: 'flex',
                                        flexDirection: 'column',
                                    }}>
                                    {panelContent}
                                </MotionBox>
                            ) : null}
                        </AnimatePresence>
                    </RightSearchPanel>
                )}
            </Box>

            {/* 疯狂星期四彩蛋 */}
            <CrazyThursdayEgg open={showEgg} onClose={() => setShowEgg(false)} />
        </Box>
    );
};

export default MainLayout;
