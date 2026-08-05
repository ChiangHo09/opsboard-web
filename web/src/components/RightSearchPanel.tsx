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
    contentKey?: string | number;
}

const MotionBox = motion(Box);

const RightSearchPanel = ({
    open,
    onClose,
    title = '搜索',
    width = 360,
    children,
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
                        [修复说明]
                        移除了 AnimatePresence 和 MotionBox 包装。
                        之前的动画逻辑会导致当 children 内容更新（例如输入框值变化）时，
                        如果 key 发生变化或者动画组件重新评估，可能会导致 DOM 节点的卸载和重挂，
                        从而使输入框失去焦点，导致拼音输入法闪烁或中断。
                        直接渲染 children 可以保持 DOM 结构的稳定性。
                    */}
                    {open && (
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
                    )}
                </Box>
            </Box>
        </MotionBox>
    );
};

export default RightSearchPanel;
