/**
 * @file src/components/ui/JumpFilterBar.tsx
 * @description 公共跳转筛选提示条组件。在从其他页面携带过滤参数（如特定的记录ID或日期）跳转到列表页时使用，提供明确的视觉反馈及清除过滤条件的快捷入口。支持精确到1px的深度文本对齐。
 * @modification
 * - [New]: 基于需求将 Changelog 和 Maintenance 的过滤提示条合并提取。
 */
import React from 'react';
import { Box, Stack, Typography, Chip, alpha, useTheme } from '@mui/material';
import FilterAltIcon from '@mui/icons-material/FilterAlt';

export interface JumpFilterBarProps {
    /** 选填，跳转关联的记录 ID (如果存在) */
    jumpId?: string;
    /** 选填，跳转关联的日期范围 (如果存在) */
    dateFilter?: { start: string; end: string };
    /** 必填，当用户点击清除时的回调 */
    onClear: () => void;
    /** 关于 jumpId 筛选的说明文案前缀（默认：'当前正在查看特定关联的记录'）*/
    jumpIdMessage?: string;
    /** 关于 jumpId 在 Chip 中显示的前缀（默认：'记录 ID'）*/
    jumpIdChipPrefix?: string;
}

const JumpFilterBar = ({
    jumpId,
    dateFilter,
    onClear,
    jumpIdMessage = '当前正在查看特定关联的记录',
    jumpIdChipPrefix = '记录 ID'
}: JumpFilterBarProps): React.JSX.Element | null => {
    const theme = useTheme();

    if (!jumpId && !dateFilter?.start && !dateFilter?.end) {
        return null;
    }

    // 生成提示文本
    let displayText = '';
    let chipLabel = '';

    if (jumpId) {
        displayText = jumpIdMessage;
        chipLabel = `${jumpIdChipPrefix}: ${jumpId}`;
    } else {
        const start = dateFilter?.start || '';
        const end = dateFilter?.end || '';
        displayText = `当前正在查看 ${start}${start === end ? '' : ` 至 ${end}`} 的记录`;
        chipLabel = '特定日期筛选';
    }

    return (
        <Box sx={{ px: 3, py: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.05), borderBottom: `1px solid ${theme.palette.divider}` }}>
            <Stack direction="row" spacing={2} alignItems="center">
                <FilterAltIcon color="primary" fontSize="small" />
                <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', height: '24px', transform: 'translateY(1px)' }}>
                    {displayText}
                </Typography>
                <Chip
                    label={chipLabel}
                    size="small"
                    onDelete={onClear}
                    color="primary"
                    variant="outlined"
                    sx={{ borderRadius: '4px', fontWeight: 500, height: '24px', '& .MuiChip-label': { transform: 'translateY(1px)' } }}
                />
            </Stack>
        </Box>
    );
};

export default JumpFilterBar;
