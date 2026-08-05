/**
 * @file src/layouts/PageHeader.tsx
 * @description 定义了一个可复用的 PageHeader 组件，它标准化了页面标题和其关联操作按钮的响应式布局。
 * @modification
 *   - [Next.js 适配]: 标记为 `'use client'`。
 */
'use client';

import {type JSX, type ReactNode} from 'react';
import {Box, Typography, type BoxProps} from '@mui/material';

interface PageHeaderProps extends Omit<BoxProps, 'title'> {
    title: ReactNode;
    actions?: ReactNode;
    mb?: number;
}

const PageHeader = ({title, actions, mb = 2, sx, ...rest}: PageHeaderProps): JSX.Element => {
    return (
        <Box
            sx={{
                display: 'flex',
                flexShrink: 0,
                mb: mb,
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 2,
                ...sx,
            }}
            {...rest}
        >
            <Typography variant="h5" sx={{color: 'primary.main', fontSize: '2rem'}}>
                {title}
            </Typography>
            {actions}
        </Box>
    );
};

export default PageHeader;
