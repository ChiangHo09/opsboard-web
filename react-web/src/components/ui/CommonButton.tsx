/**
 * @file CommonButton.tsx
 * @description 通用按钮组件，封装了详情页和操作区域中常用的标准按钮样式。
 * @modification 修复类型定义以消除 'any' 类型报错
 * - [修改点1]: 重构 CommonButtonProps，使其继承自 MUI 的 ButtonProps，以提供更强的类型安全性。
 * - [修改点2]: 移除了组件实现中不必要的 'as any' 类型断言。
 */
'use client';

import type { JSX, ReactNode, ElementType, ButtonHTMLAttributes } from 'react';
import { Button, CircularProgress, Box, type ButtonProps, type SxProps, type Theme } from '@mui/material';
import type { MotionProps } from 'framer-motion';

/**
 * 通用按钮组件属性
 * 继承自 MUI ButtonProps 以实现类型安全的属性透传，同时覆盖部分属性以实现自定义行为。
 */
export type CommonButtonProps = Omit<ButtonProps, 'variant' | 'onClick'> & {
    /** 按钮文本 */
    label: ReactNode;
    /** 点击回调 */
    onClick: () => void;
    /** 预设类型：primary 为填充式主操作按钮，secondary 为文本式次要按钮 */
    variant?: 'primary' | 'secondary';
    /** 自定义图标，放在按钮文本前 */
    icon?: ReactNode;
    /** 是否处于 loading 状态（仅 primary 有效），loading 时自动切换图标为旋转指示器 */
    loading?: boolean;
    /** loading 时显示的文本，默认为 label 后加 "中..." */
    loadingText?: string;
    /** 根组件类型 */
    component?: ElementType;
} & MotionProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'>;

const primaryBaseSx: SxProps<Theme> = {
    height: 40,
    borderRadius: '100px',
    px: 4,
    fontSize: '14px',
    fontWeight: 500,
    '& .MuiButton-startIcon': { display: 'none' },
    '& .MuiButton-startIcon > svg': { fontSize: '20px' }
};

/**
 * 次要操作按钮的基础样式：文本式，颜色为 text.secondary
 */
const secondaryBaseSx: SxProps<Theme> = {
    height: 40,
    borderRadius: '100px',
    px: 3,
    fontSize: '14px',
    fontWeight: 500,
    color: 'text.secondary',
    '& .MuiButton-startIcon': { display: 'none' },
    '& .MuiButton-startIcon > svg': { fontSize: '20px' }
};

/**
 * 通用按钮组件
 * 统一封装了详情页中反复出现的"编辑"、"取消"、"保存"等按钮的固定样式。
 */
const CommonButton = ({
    label,
    onClick,
    variant = 'primary',
    icon,
    disabled = false,
    loading = false,
    loadingText,
    color,
    sx,
    component = 'button',
    ...rest
}: CommonButtonProps): JSX.Element => {
    const isPrimary = variant === 'primary';

    // loading 状态下使用 CircularProgress 替换原始图标
    const resolvedIcon = loading
        ? <CircularProgress size={20} color="inherit" />
        : icon;

    // loading 状态下优先使用 loadingText
    const resolvedLabel = loading
        ? (loadingText ?? (typeof label === 'string' ? `${label}中...` : label))
        : label;

    return (
        <Button
            component={component}
            variant={isPrimary ? 'contained' : 'text'}
            color={color ?? (isPrimary ? 'primary' : 'inherit')}
            onClick={onClick}
            disabled={disabled || loading}
            disableElevation={isPrimary}
            sx={[
                isPrimary ? primaryBaseSx : secondaryBaseSx,
                ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
            ] as SxProps<Theme>}
            {...rest}
        >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {resolvedIcon && (
                    <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                        {resolvedIcon}
                    </Box>
                )}
                <Box sx={{ pt: '2px', display: 'flex', alignItems: 'center' }}>
                    {resolvedLabel}
                </Box>
            </Box>
        </Button>
    );
};

export default CommonButton;
