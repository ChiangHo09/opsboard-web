/**
 * @file src/app/app/stats/page.tsx
 * @description 此文件定义了“统计信息”页面。
 * @modification 修复双重布局问题
 *   - [移除]: 移除了多余的 MainLayout 包裹。
 */
'use client';

import {useEffect, type JSX} from 'react';
import {Typography} from '@mui/material';
import {useLayoutDispatch} from '@/contexts/LayoutContext';
import PageLayout from '@/layouts/PageLayout';

const Stats = (): JSX.Element => {
    const {closePanel} = useLayoutDispatch();

    useEffect(() => {
        closePanel();
    }, [closePanel]);

    return (
        <PageLayout>
            <Typography variant="h4" sx={{color: 'primary.main'}}>
                统计信息 (Stats)
            </Typography>
            <Typography sx={{mt: 2}}>这里实现一些快速统计的内容，比如列表展示服务器磁盘空间、内存、操作系统</Typography>
        </PageLayout>
    );
};

export default Stats;
