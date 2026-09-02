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
import { motion, type Variants } from 'framer-motion';

export interface RightSearchPanelProps {
    open: boolean;
    onClose: () => void;
    title?: string;
    width?: number;
    children: ReactNode;
    footer?: ReactNode;
}

const MotionBox = motion(Box);

const RightSearchPanel = ({
    open,
    onClose,
    title = '搜索',
    width = 360,
    children,
    footer,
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
                    {open && (
                        <Box
                            sx={{
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                display: 'flex',
                                flexDirection: 'column',
                                zIndex: 1,
                            }}
                        >
                            {children ? (
                                <>
                                    <Box sx={{ flexGrow: 1, overflowY: 'auto', overflowX: 'hidden' }}>
                                        <Typography variant="h6" noWrap sx={{ mb: 4, pr: 4, flexShrink: 0 }}>
                                            {title}
                                        </Typography>
                                        {children}
                                    </Box>
                                    {footer && (
                                        <Box sx={{ flexShrink: 0 }}>
                                            {footer}
                                        </Box>
                                    )}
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
                    )}
                </Box>
            </Box>
        </MotionBox>
    );
};

export default RightSearchPanel;
