/**
 * @file src/components/ui/ActionButtons.tsx
 * @description 定义了一个标准化的、分段式的操作按钮组，用于页面顶部。
 * @modification
 *   - [Feature]: 为导出按钮增加 Loading 状态。当 onExportClick 返回 Promise 时，按钮会自动进入加载状态并禁用，防止重复点击。
 */
'use client';

import { useState, type JSX } from 'react';
import { Button, ButtonGroup, Typography, CircularProgress } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import AddIcon from '@mui/icons-material/Add';
import ShareOutlinedIcon from '@mui/icons-material/ShareOutlined';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

interface ActionButtonsProps {
    /** 控制新增按钮是否显示的 prop */
    showAddButton?: boolean;
    /** 控制导出按钮是否显示的 prop */
    showExportButton?: boolean;
    /** 控制搜索按钮是否显示的 prop */
    showSearchButton?: boolean;
    /** 点击新增按钮时的回调函数 */
    onAddClick?: () => void;
    /** 
     * 点击导出按钮时的回调函数。
     * 支持异步函数，如果返回 Promise，按钮将显示 Loading 状态。
     */
    onExportClick?: () => void | Promise<void>;
    /** 点击搜索按钮时的回调函数 */
    onSearchClick?: () => void;
    /** 自定义“新增”按钮文本，默认为“新增” */
    addButtonText?: string;
}

const RIPPLE_DELAY_MS = 200;

const ActionButtons = ({
    showAddButton = true,
    showExportButton = true,
    onAddClick,
    onExportClick,
    onSearchClick,
    addButtonText = '新增',
    showSearchButton = true,
}: ActionButtonsProps): JSX.Element => {

    const theme = useTheme();
    const [isExporting, setIsExporting] = useState(false);

    const buttonStyle = {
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
            transform: 'none',
        },
        '&:focus, &.Mui-focusVisible': {
            bgcolor: 'app.button.background',
            boxShadow: 'none',
        },
        '&.Mui-focusVisible': {
            outline: `2px solid ${theme.palette.primary.main}`,
            outlineOffset: '2px',
        },
        '&.Mui-disabled': {
            bgcolor: 'app.button.background',
            opacity: 0.7,
            color: 'neutral.main',
        }
    };

    const handleExport = async () => {
        if (!onExportClick || isExporting) return;

        setIsExporting(true);
        try {
            // 等待水波纹动画
            await new Promise(resolve => window.setTimeout(resolve, RIPPLE_DELAY_MS));
            await onExportClick();
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <ButtonGroup
            variant="contained"
            size="large"
            aria-label="action button group"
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
            {showAddButton && (
                <Button
                    startIcon={<AddIcon />}
                    sx={buttonStyle}
                    onClick={async () => {
                        if (!onAddClick) return;
                        await new Promise(resolve => window.setTimeout(resolve, RIPPLE_DELAY_MS));
                        onAddClick();
                    }}
                >
                    <Typography component="span" sx={{ transform: 'translateY(1px)' }}>{addButtonText}</Typography>
                </Button>
            )}

            {showExportButton && (
                <Button
                    disabled={isExporting}
                    startIcon={isExporting ? <CircularProgress size={18} color="inherit" /> : <ShareOutlinedIcon />}
                    sx={buttonStyle}
                    onClick={handleExport}
                >
                    <Typography component="span" sx={{ transform: 'translateY(1px)' }}>
                        {isExporting ? '导出中...' : '导出'}
                    </Typography>
                </Button>
            )}

            {showSearchButton && (
                <Button
                    startIcon={<SearchRoundedIcon />}
                    sx={buttonStyle}
                    onClick={async () => {
                        if (!onSearchClick) return;
                        await new Promise(resolve => window.setTimeout(resolve, RIPPLE_DELAY_MS));
                        onSearchClick();
                    }}
                >
                    <Typography component="span" sx={{ transform: 'translateY(1px)' }}>搜索</Typography>
                </Button>
            )}
        </ButtonGroup>
    );
};

export default ActionButtons;
