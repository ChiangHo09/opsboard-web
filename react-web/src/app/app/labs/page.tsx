/**
 * @file src/app/app/labs/page.tsx
 * @description 此文件定义了应用的“实验性功能”页面。
 * @modification 修复双重布局问题
 *   - [移除]: 移除了多余的 MainLayout 包裹。
 */
'use client';

import {type JSX, useEffect} from 'react';
import {Typography} from '@mui/material';
import {useLayoutDispatch} from '@/contexts/LayoutContext';
import PageLayout from '@/layouts/PageLayout';

const Labs = (): JSX.Element => {
    const {closePanel} = useLayoutDispatch();

    useEffect(() => {
        closePanel();
    }, [closePanel]);

    return (
        <PageLayout>
            <Typography variant="h5" sx={{color: 'primary.main', fontSize: '2rem'}}>
                实验性功能 (Labs)
            </Typography>
            <Typography sx={{mt: 2}}>这里实现一些不常用的功能，比如自定义内容的工单</Typography>
        </PageLayout>
    );
};

export default Labs;
