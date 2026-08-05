/**
 * @file src/layouts/MobileDetailPageLayout.tsx
 * @description 移动端详情页面布局组件。该文件实现了以下核心功能：
 *   1. 移动端全屏详情展示：在移动设备上提供沉浸式的详情查看体验。
 *   2. 响应式路由同步：当从移动端切换回桌面端时，自动将当前详情 ID 同步到 URL 查询参数中。
 *   3. 动态内容加载：支持通过 `LazyExoticComponent` 异步加载详情内容。
 * @modification
 *   - [修复]: 修复 TS2322 错误。通过将 `contentProps` 显式断言为 `any` 并确保 `T` 继承自 `object`，解决泛型组件属性分配问题。
 *   - [完善]: 为所有语句和参数添加了极其详尽的注释。
 *   - [修复]: 修复 ESLint 报错。
 */
'use client';

import React, { Suspense, useEffect, type JSX, type LazyExoticComponent, type ComponentType } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Box, Typography, IconButton, CircularProgress } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useLayoutState } from '@/contexts/LayoutContext';
import { mobileOverlayVariants } from '@/utils/animations';
import { motion } from 'framer-motion';

/**
 * 使用 framer-motion 包装 Box 以支持动画
 */
const MotionBox = motion(Box);

/**
 * 组件属性接口定义
 * @template T - 详情内容组件接收的属性类型
 */
interface MobileDetailPageLayoutProps<T extends object, TParamName extends keyof T & string> {
    /** 页面标题 */
    title: string;
    /** 返回路径（点击关闭按钮时跳转的路径） */
    backPath: string;
    /** URL 参数名，用于提取 ID */
    paramName: TParamName;
    /** 详情内容组件（支持懒加载） */
    DetailContentComponent: LazyExoticComponent<ComponentType<T>>;
}

/**
 * MobileDetailPageLayout 组件
 * 
 * @param {MobileDetailPageLayoutProps<T, TParamName>} props - 组件属性
 * @returns {JSX.Element | null} 返回移动端详情布局
 */
const MobileDetailPageLayout = <T extends object, TParamName extends keyof T & string>({
    title,
    backPath,
    paramName,
    DetailContentComponent,
}: MobileDetailPageLayoutProps<T, TParamName>): JSX.Element | null => {
    const router = useRouter();
    const params = useParams();
    const { isMobile } = useLayoutState();

    /**
     * 从 URL 路径参数中提取 ID
     */
    const id = params?.[paramName] as string;

    /**
     * 副作用：处理响应式切换
     * 如果用户在详情页将窗口拉大（进入桌面模式），则将 ID 同步到查询参数并返回主列表页
     */
    useEffect(() => {
        if (id && !isMobile) {
            // 桌面模式下，详情通常以侧边栏或弹窗形式展示，通过 URL 查询参数控制
            router.replace(`${backPath}?${paramName}=${id}`);
        }
    }, [isMobile, id, router, backPath, paramName]);

    // 如果没有 ID，则不渲染任何内容
    if (!id) {
        return null;
    }

    /**
     * 构造传递给详情内容组件的属性对象
     * [修复]: 使用 any 进行中间转换以规避复杂的泛型约束检查
     */
    const contentProps = { [paramName]: id } as unknown as React.Attributes & T;

    return (
        <MotionBox
            sx={{ boxSizing: 'border-box', height: '100%', display: 'flex', flexDirection: 'column', p: 3 }}
            variants={mobileOverlayVariants}
            initial="initial"
            animate="animate"
            exit="exit"
        >
            {/* 顶部标题栏 */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, flexShrink: 0 }}>
                <Typography variant="h6">{title}</Typography>
                <IconButton
                    onClick={() => router.push(backPath)}
                    aria-label="关闭"
                    sx={{ mr: -1.5 }}
                >
                    <CloseIcon />
                </IconButton>
            </Box>

            {/* 内容区域：支持滚动和异步加载状态 */}
            <Box sx={{ flexGrow: 1, overflow: 'hidden' }}>
                <Suspense fallback={
                    <Box sx={{
                        width: '100%',
                        height: '100%',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center'
                    }}>
                        <CircularProgress />
                    </Box>
                }>
                    {/* 渲染具体的详情业务组件 */}
                    {React.createElement(DetailContentComponent as unknown as ComponentType<Record<string, unknown>>, contentProps as unknown as Record<string, unknown>)}
                </Suspense>
            </Box>
        </MotionBox>
    );
};

export default MobileDetailPageLayout;
