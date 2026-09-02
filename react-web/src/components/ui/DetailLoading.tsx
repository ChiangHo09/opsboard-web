/**
 * @file src/components/ui/DetailLoading.tsx
 * @description 详情页通用的加载状态组件。
 * @modification
 *   - [Create]: 创建此组件以统一所有详情页的加载体验。
 */
'use client';

import { Box, CircularProgress, Typography } from '@mui/material';
import type { JSX } from 'react';

const DetailLoading = (): JSX.Element => {
    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                height: '100%',
                p: 3,
                gap: 2
            }}
        >
            <CircularProgress size={40} />
            <Typography variant="body2" color="text.secondary">
                正在加载数据...
            </Typography>
        </Box>
    );
};

export default DetailLoading;
