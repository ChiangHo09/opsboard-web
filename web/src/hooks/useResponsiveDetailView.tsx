/**
 * @file src/hooks/useResponsiveDetailView.tsx
 * @description 一个自定义钩子，用于统一处理数据获取、后端分页以及响应式的详情视图。
 * @modification
 * - [Fix]: 移除 Suspense 包裹，采用渲染占位符方式配合内部 useQuery 状态。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释并对齐路径。
 */
'use client';

import React, { useEffect, type LazyExoticComponent, type ComponentType, useCallback } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useQuery, type QueryKey, keepPreviousData } from '@tanstack/react-query';
import { useLayoutState, useLayoutDispatch } from '@/contexts/LayoutContext';
import type { PaginatedResponse } from '@/api';

interface UseResponsiveDetailViewOptions<TData extends { id: string }, TProps extends object, TParamName extends keyof TProps & string> {
    paramName: TParamName;
    queryKey: QueryKey;
    queryFn: (page: number, pageSize: number) => Promise<PaginatedResponse<TData>>;
    DetailContentComponent: LazyExoticComponent<ComponentType<TProps>>;
    enabled?: boolean;
    page: number;
    rowsPerPage: number;
    staleTime?: number;
    maxWidth?: number | string;
    maxHeight?: number | string;
}

interface UseResponsiveDetailViewResult<TData> {
    rows: TData[];
    totalRows: number;
    isLoading: boolean;
    isFetching: boolean;
    isError: boolean;
    error: Error | null;
    openDetail: (id: string) => void;
    selectedId: string | null;
}

export const useResponsiveDetailView = <
    TData extends { id: string },
    TProps extends object,
    TParamName extends keyof TProps & string
>({
    paramName,
    queryKey,
    queryFn,
    DetailContentComponent,
    enabled = true,
    page,
    rowsPerPage,
    staleTime = 1000 * 60,
    maxWidth,
    maxHeight,
}: UseResponsiveDetailViewOptions<TData, TProps, TParamName>): UseResponsiveDetailViewResult<TData> => {
    const { isMobile } = useLayoutState();
    const { setIsModalOpen, setModalConfig } = useLayoutDispatch();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();

    const entityId = searchParams.get(paramName);

    const { data, isLoading, isFetching, isError, error } = useQuery<PaginatedResponse<TData>, Error>({
        queryKey: [...queryKey, page, rowsPerPage],
        queryFn: () => queryFn(page + 1, rowsPerPage),
        enabled: enabled,
        placeholderData: keepPreviousData,
        staleTime,
        refetchOnWindowFocus: false,
    });

    const items = data?.data || [];
    const totalItems = data?.total || 0;

    const openDetail = useCallback((id: string) => {
        const params = new URLSearchParams(window.location.search);
        params.set(paramName, id);
        router.push(`${pathname}?${params.toString()}`, { scroll: false });
    }, [paramName, router, pathname]);

    useEffect(() => {
        if (entityId && !isMobile) {
            const handleClose = () => {
                const params = new URLSearchParams(window.location.search);
                params.delete(paramName);
                router.push(`${pathname}?${params.toString()}`, { scroll: false });
            };

            setIsModalOpen(true);
            const contentProps = { [paramName]: entityId, onClose: handleClose } as unknown as TProps;

            // [Fix]: 使用 Memo 化的组件创建，避免由于 pathname/router 变化导致的子组件重复卸载/重挂载 (解决 context canceled 问题)
            const contentElement = React.createElement(DetailContentComponent as unknown as ComponentType<Record<string, unknown>>, contentProps as unknown as Record<string, unknown>);

            setModalConfig({
                content: contentElement,
                onClose: handleClose,
                maxWidth,
                maxHeight,
            });
        } else if (!isMobile) {
            setIsModalOpen(false);
            // [Fix]: 关闭时不立即清除 ModalConfig，保留内容和尺寸配置，直到下一次打开新详情页。
            // 这样可以确保 AnimatePresence 在执行退出动画期间，Modal 仍能保持正确的尺寸。
        }

    }, [entityId, isMobile, paramName, DetailContentComponent, setIsModalOpen, setModalConfig, router, pathname, maxHeight, maxWidth]);

    return {
        rows: items,
        totalRows: totalItems,
        isLoading,
        isFetching,
        isError,
        error,
        openDetail,
        selectedId: entityId,
    };
};
