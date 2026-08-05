/**
 * @file AuditLogDetailContent.tsx
 * @description 审计日志详情组件，提供只读的详情查看，版式对齐系统级公共详情页。
 */
'use client';

import {
    Alert,
    Box,
    Stack,
    Typography,
    TextField,
    Grid,
    useTheme,
    alpha,
    type Theme,
    type SxProps,
    Collapse,
} from '@mui/material';
import CommonButton from '@/components/ui/CommonButton';
import CodeIcon from '@mui/icons-material/Code';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import type { JSX, ReactNode } from 'react';
import React, { useEffect, useState } from "react";
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { auditLogsApi } from '@/api/auditLogApi';
import { useLayoutDispatch } from '@/contexts/LayoutContext';
import DetailLoading from '@/components/ui/DetailLoading';
import { formatDate } from '@/utils/formatters';
import { getFieldLabel, formatValue } from '@/utils/auditLogMapper';

export interface AuditLogDetailContentProps {
    auditLogId: string; // url/query 会传 id 过来
}

interface DetailFieldProps {
    label: string;
    value: ReactNode;
    isMultiline?: boolean;
    sx?: SxProps<Theme>;
}

const getCommonTextFieldStyles = (theme: Theme): SxProps<Theme> => ({
    '& .MuiOutlinedInput-root': {
        backgroundColor: 'transparent',
        '& .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
        paddingRight: 0,
    },
    '& .MuiInputBase-input': {
        cursor: 'default',
        color: theme.palette.text.primary,
        WebkitTextFillColor: theme.palette.text.primary,
    },
});

const DetailField = ({ label, value, isMultiline = false, sx }: DetailFieldProps) => {
    const theme = useTheme();
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', ...sx }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                {label}
            </Typography>
            <TextField
                fullWidth
                multiline={isMultiline}
                minRows={isMultiline ? 1 : 1}
                variant="outlined"
                size="small"
                value={value || '-'}
                InputProps={{ readOnly: true }}
                sx={getCommonTextFieldStyles(theme)}
            />
        </Box>
    );
};

const AuditLogDetailContent = ({ auditLogId: id }: AuditLogDetailContentProps): JSX.Element => {
    const theme = useTheme();
    const { setUnsavedChanges } = useLayoutDispatch();
    const [showRawJson, setShowRawJson] = useState(false);

    // 日志详情页永远是只读的，没有未保存的修改
    useEffect(() => {
        setUnsavedChanges(false);
    }, [setUnsavedChanges]);

    // 获取数据
    const { data: logData, isLoading, isError, error } = useQuery({
        queryKey: ['auditLogs', id],
        queryFn: () => auditLogsApi.fetchById(id),
        enabled: !!id,
    });

    if (isLoading) {
        return <DetailLoading />;
    }

    if (isError) {
        return (
            <Box sx={{ p: 3, height: '100%' }}>
                <Alert severity="error">获取日志详情失败: {(error as Error).message}</Alert>
            </Box>
        );
    }

    if (!logData) {
        return (
            <Box sx={{ p: 3, height: '100%' }}>
                <Alert severity="info">找不到该日志数据，可能是已被删除。</Alert>
            </Box>
        );
    }

    const { user, ...log } = logData;

    return (
        <Box sx={{ p: 5, display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3, flexShrink: 0 }}>
                <Typography variant="h6" component="h2" sx={{ display: 'flex', alignItems: 'center', fontWeight: 500 }}>
                    日志详情
                </Typography>
            </Stack>

            <Box sx={{
                flexGrow: 1,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                border: `1px solid ${alpha(theme.palette.divider, 0.1)}`,
                borderRadius: '16px',
                p: 4,
                my: 2
            }}>
                <Grid container spacing={2} sx={{ flexShrink: 0, mb: 3 }}>
                    <Grid item xs={12} md={4}>
                        <DetailField
                            label="操作用户"
                            value={user ? `${user.nickname || user.username} (${user.userId})` : log.userId}
                        />
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <DetailField
                            label="行为类别 / Action"
                            value={log.action}
                        />
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <DetailField
                            label="操作时间"
                            value={formatDate(log.createdAt)}
                        />
                    </Grid>
                </Grid>

                {/* 结构化展示部分 */}
                <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2, pl: '14px' }}>
                        操作详情记录 / Structured Details
                    </Typography>

                    <Box sx={{ flexGrow: 1, overflowY: 'auto', pr: 1 }}>
                        {(() => {
                            try {
                                const details = JSON.parse(log.details || '{}');
                                const body = details.body || {};
                                const meta = { ...details };
                                delete meta.body;

                                return (
                                    <Stack spacing={4}>
                                        {/* 核心业务数据 (从 Body 提取) */}
                                        {Object.keys(body).length > 0 && (
                                            <Box>
                                                <Typography variant="overline" color="primary" sx={{ fontWeight: 700, mb: 1, display: 'block' }}>
                                                    业务参数 (Body)
                                                </Typography>
                                                <Grid container spacing={2}>
                                                    {Object.entries(body).map(([key, val]) => (
                                                        <Grid item xs={12} md={6} key={key}>
                                                            <DetailField
                                                                label={getFieldLabel(key)}
                                                                value={formatValue(val)}
                                                                isMultiline={typeof val === 'string' && val.length > 50}
                                                            />
                                                        </Grid>
                                                    ))}
                                                </Grid>
                                            </Box>
                                        )}

                                        {/* 元数据 (IP, UA 等) */}
                                        <Box>
                                            <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700, mb: 1, display: 'block' }}>
                                                访问元数据 (Metadata)
                                            </Typography>
                                            <Grid container spacing={2}>
                                                {Object.entries(meta).map(([key, val]) => (
                                                    <Grid item xs={12} md={4} key={key}>
                                                        <DetailField
                                                            label={getFieldLabel(key)}
                                                            value={formatValue(val)}
                                                        />
                                                    </Grid>
                                                ))}
                                            </Grid>
                                        </Box>
                                    </Stack>
                                );
                            } catch {
                                return (
                                    <Box sx={{ p: 2, backgroundColor: alpha(theme.palette.error.main, 0.05), borderRadius: 1 }}>
                                        <Typography color="error" variant="body2">数据解析失败，原始 JSON 内容如下：</Typography>
                                        <pre style={{ marginTop: 8, fontSize: '0.8rem' }}>{log.details}</pre>
                                    </Box>
                                );
                            }
                        })()}
                    </Box>
                </Box>
            </Box>

            {/* 原始 JSON 内联展示 */}
            <Collapse in={showRawJson} timeout="auto" unmountOnExit>
                <Box sx={{
                    mt: 3,
                    p: 3,
                    backgroundColor: alpha(theme.palette.background.default, 0.4),
                    borderRadius: '16px',
                    border: `1px solid ${alpha(theme.palette.divider, 0.08)}`,
                    '& pre': {
                        margin: 0,
                        fontFamily: 'var(--font-roboto-mono), ui-monospace, monospace',
                        fontSize: '0.85rem',
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-all',
                        color: theme.palette.text.secondary
                    }
                }}>
                    <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700, mb: 1, display: 'block' }}>
                        原始请求报文 (JSON)
                    </Typography>
                    <pre>{log.details || '-'}</pre>
                </Box>
            </Collapse>

            {/* 底部操作栏 */}
            <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ mt: 3, flexShrink: 0 }}>
                <CommonButton
                    layout
                    transition={{
                        layout: { duration: 0.25, ease: "easeInOut" }
                    }}
                    component={motion.button}
                    animate={{
                        backgroundColor: showRawJson
                            ? alpha(theme.palette.text.primary, 0.04)
                            : theme.palette.primary.main,
                        color: showRawJson
                            ? theme.palette.text.secondary
                            : theme.palette.primary.contrastText,
                        borderRadius: '100px'
                    }}
                    sx={{
                        transition: 'none !important',
                        px: 3,
                        // 隐藏 MUI 默认 icon 槽位，改为在 label 中内联
                        '& .MuiButton-startIcon': { display: 'none' }
                    }}
                    label={
                        <AnimatePresence mode="wait" initial={false}>
                            <motion.div
                                key={showRawJson ? "hide" : "show"}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.15 }}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    whiteSpace: 'nowrap'
                                }}
                            >
                                {showRawJson ? <KeyboardArrowUpIcon sx={{ fontSize: '20px', mt: '-2px' }} /> : <CodeIcon sx={{ fontSize: '20px', mt: '-2px' }} />}
                                {showRawJson ? "收起原始报文" : "查看原始报文 (Raw JSON)"}
                            </motion.div>
                        </AnimatePresence>
                    }
                    onClick={() => setShowRawJson(!showRawJson)}
                />
            </Stack>

        </Box>
    );
};

export default AuditLogDetailContent;
