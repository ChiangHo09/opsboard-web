/**
 * @file src/layouts/PageLayout.tsx
 * @description 定义了一个可重用的 `PageLayout` 组件，用于统一所有标准内容页面的基础布局和样式。
 * @modification
 *   - [优化]: 强化了内边距和宽度控制，成为页面内容的唯一容器标准。
 */
'use client';

import { type JSX, type ElementType } from 'react';
import { Box, type BoxProps } from '@mui/material';

// 采用更健壮的泛型模式来定义 props，以正确继承 MUI Box 的所有属性。
type PageLayoutProps<C extends ElementType = 'div'> = BoxProps<C, { component?: C }>;

const PageLayout = <C extends ElementType = 'div'>(props: PageLayoutProps<C>): JSX.Element => {
    const { sx, ...rest } = props;
    return (
        <Box
            sx={{
                flexGrow: 1, // 确保占满 PageTransition 的剩余空间
                display: 'flex',
                flexDirection: 'column',
                width: { xs: '100%', md: '85%' }, // 稍微调宽一点，提升大屏利用率
                maxWidth: { md: 1280, lg: 1440, xl: 1600 },
                mx: 'auto',
                // 统一内边距控制
                pt: { xs: 2, md: 4 },
                pb: { xs: 2, md: 4 },
                px: { xs: 2, md: 4 },
                boxSizing: 'border-box',
                ...sx
            }}
            {...rest}
        />
    );
};

export default PageLayout;
