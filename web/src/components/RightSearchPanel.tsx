/**
 * @file src/components/RightSearchPanel.tsx
 * @description 全局右侧滑出面板，提供统一的搜索或详情筛选容器，支持宽度自定义与流畅动画。
 * @modification
 * - [修复]: 移除 AnimatePresence 包装，解决输入法失去焦点的稳定性问题。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
'use client';

import { type JSX, type ReactNode } from 'react';
import { Box, Typography, IconButton, CircularProgress } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { motion, AnimatePresence, type Variants } from 'framer-motion';
import { pageVariants, pageTransition } from '@/utils/animations';

export interface RightSearchPanelProps {
    open: boolean;
    onClose: () => void;
    title?: string;
    width?: number;
    children: ReactNode;
    contentKey?: string | number;
}

const MotionBox = motion(Box);

const RightSearchPanel = ({
    open,
    onClose,
    title = '搜索',
    width = 360,
    children,
    contentKey,
}: RightSearchPanelProps): JSX.Element => {

    const panelVariants: Variants = {
        open: { width: width, transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] } },
        closed: { width: 0, transition: { duration: 0.28, ease: [0.4, 0, 0.2, 1] } },
    };

    return (
        <MotionBox
            variants={panelVariants}
            initial="closed"
            animate={open ? "open" : "closed"}
            sx={{
                flexShrink: 0,
                overflow: 'hidden',
                height: '100%',
                bgcolor: 'background.paper',
                borderRadius: 2,
                boxSizing: 'border-box',
                ml: open ? 3 : 0,
                transition: 'margin-left 0.28s ease',
                willChange: 'width',
            }}
        >
            <Box
                sx={{
                    width: width,
                    height: '100%',
                    p: 3,
                    display: 'flex',
                    flexDirection: 'column',
                    boxSizing: 'border-box',
                    position: 'relative',
                }}
            >
                <IconButton
                    size="small"
                    onClick={onClose}
                    aria-label="close search panel"
                    sx={{ position: 'absolute', top: 24, right: 24, zIndex: 2 }}
                >
                    <CloseIcon />
                </IconButton>

                <Box
                    sx={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        position: 'relative',
                    }}
                >
                    {/* 
                        使用 AnimatePresence + contentKey 控制内容切换动画（与移动端搜索面板行为一致）：
                        - contentKey 变化时（跨功能模块跳转），执行淡入上移的页面级过渡动画。
                        - 同模块内 children 更新（如输入文字）时 key 不变，不触发重挂，避免输入框失焦。
                    */}
                    <AnimatePresence mode="wait">
                        {open && (
                            contentKey ? (
                                <MotionBox
                                    key={contentKey}
                                    variants={pageVariants}
                                    initial="initial"
                                    animate="animate"
                                    exit="exit"
                                    transition={pageTransition}
                                    sx={{
                                        position: 'absolute',
                                        inset: 0,
                                        width: '100%',
                                        height: '100%',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        overflowY: 'auto',
                                        overflowX: 'hidden',
                                        zIndex: 1,
                                    }}
                                >
                                    {children ? (
                                        <>
                                            <Typography variant="h6" noWrap sx={{ mb: 4, pr: 4, flexShrink: 0 }}>
                                                {title}
                                            </Typography>
                                            <Box sx={{ flexGrow: 1 }}>
                                                {children}
                                            </Box>
                                        </>
                                    ) : (
                                        <Box sx={{
                                            width: '100%',
                                            height: '100%',
                                            display: 'flex',
                                            justifyContent: 'center',
                                            alignItems: 'center'
                                        }}>
                                            <CircularProgress />
                                        </Box>
                                    )}
                                </MotionBox>
                            ) : (
                                <Box
                                    sx={{
                                        position: 'absolute',
                                        inset: 0,
                                        width: '100%',
                                        height: '100%',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        overflowY: 'auto',
                                        overflowX: 'hidden',
                                        zIndex: 1,
                                    }}
                                >
                                    {children ? (
                                        <>
                                            <Typography variant="h6" noWrap sx={{ mb: 4, pr: 4, flexShrink: 0 }}>
                                                {title}
                                            </Typography>
                                            <Box sx={{ flexGrow: 1 }}>
                                                {children}
                                            </Box>
                                        </>
                                    ) : (
                                        <Box sx={{
                                            width: '100%',
                                            height: '100%',
                                            display: 'flex',
                                            justifyContent: 'center',
                                            alignItems: 'center'
                                        }}>
                                            <CircularProgress />
                                        </Box>
                                    )}
                                </Box>
                            )
                        )}
                    </AnimatePresence>
                </Box>
            </Box>
        </MotionBox>
    );
};

export default RightSearchPanel;
