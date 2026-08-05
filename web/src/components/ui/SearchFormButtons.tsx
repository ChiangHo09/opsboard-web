/**
 * @file src/components/ui/SearchFormButtons.tsx
 * @description 搜索面板通用按钮组（重置 + 搜索），封装了搜索侧边栏中反复使用的胶囊形按钮样式。
 * 完全保留原有的 height: 48, borderRadius: 99 等样式规范。
 */
'use client';

import type { JSX } from 'react';
import { Button, Stack, Typography } from '@mui/material';

/**
 * 搜索面板按钮组属性
 */
interface SearchFormButtonsProps {
    /** 搜索回调 */
    onSearch: () => void;
    /** 重置回调，若不传则不显示重置按钮 */
    onReset?: () => void;
    /** 搜索按钮文本，默认"搜索" */
    searchText?: string;
    /** 重置按钮文本，默认"重置" */
    resetText?: string;
}

/**
 * 搜索面板按钮组
 * 统一封装了所有搜索表单底部的"重置"和"搜索"按钮，保持样式一致性。
 */
const SearchFormButtons = ({
    onSearch,
    onReset,
    searchText = '搜索',
    resetText = '重置',
}: SearchFormButtonsProps): JSX.Element => {
    return (
        <Stack direction="row" spacing={2} sx={{ justifyContent: 'center', flexShrink: 0 }}>
            {onReset && (
                <Button
                    variant="outlined"
                    onClick={onReset}
                    fullWidth
                    sx={{
                        height: 48,
                        borderRadius: 99,
                        borderColor: 'neutral.main',
                        color: 'neutral.main',
                        '&:hover': {
                            bgcolor: 'custom.hoverOpacity',
                            borderColor: 'neutral.main',
                        }
                    }}
                >
                    <Typography component="span" sx={{ transform: 'translateY(1px)', fontWeight: 500 }}>
                        {resetText}
                    </Typography>
                </Button>
            )}
            <Button
                variant="contained"
                onClick={onSearch}
                fullWidth
                sx={{
                    height: 48,
                    borderRadius: 99,
                    bgcolor: 'neutral.main',
                    color: 'neutral.contrastText',
                    boxShadow: 'none',
                    '&:hover': {
                        bgcolor: 'neutral.dark',
                        boxShadow: 'none',
                    }
                }}
            >
                <Typography component="span" sx={{ transform: 'translateY(1px)', fontWeight: 500 }}>
                    {searchText}
                </Typography>
            </Button>
        </Stack>
    );
};

export default SearchFormButtons;
