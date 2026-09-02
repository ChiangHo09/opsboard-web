/**
 * @file src/components/ui/NoDataMessage.tsx
 * @description 一个可重用的组件，用于在数据为空时向用户显示提示信息。
 * @modification
 *   - [Next.js 适配]: 标记为 `'use client'`。
 */
'use client';

import { Box, Typography } from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import type { JSX } from 'react';

interface NoDataMessageProps {
    message?: string;
}

const NoDataMessage = ({ message = '暂无可用数据' }: NoDataMessageProps): JSX.Element => {
    return (
        <Box
            sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100%',
                color: 'text.secondary',
                textAlign: 'center',
                p: 3,
            }}
        >
            <InfoOutlinedIcon sx={{ fontSize: 48, mb: 2 }} />
            <Typography variant="h6">{message}</Typography>
        </Box>
    );
};

export default NoDataMessage;
