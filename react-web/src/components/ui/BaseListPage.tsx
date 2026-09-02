/**
 * @file src/components/ui/BaseListPage.tsx
 * @description 抽象的通用列表页面组件，封装了搜索、分页、详情侧边栏、导出等核心逻辑。
 * @modification
 *   - [Fix]: 移除 PageHeader 标题中的 "信息" 后缀，直接使用传入的 title。
 */
'use client';

import React, { useState, useEffect, useCallback, useMemo, type JSX, type ComponentType, type ReactNode, type LazyExoticComponent } from 'react';
import {
    Box, Table, TableBody, TableCell, TableHead, TableRow,
    Typography, IconButton, Tooltip
} from '@mui/material';
import { motion, AnimatePresence } from 'framer-motion';
import { useQueryClient, useMutation } from '@tanstack/react-query';

import DeleteIcon from '@mui/icons-material/Delete';
import { useLayoutState, useLayoutDispatch } from '@/contexts/LayoutContext';
import { useNotification } from '@/contexts/NotificationContext';
import { useResponsiveDetailView } from '@/hooks/useResponsiveDetailView';
import { handleAsyncError } from '@/utils/errorHandler';
import PageLayout from '@/layouts/PageLayout';
import DataTable from '@/components/ui/DataTable';
import ClickableTableRow, { type ColumnConfig } from '@/components/ui/ClickableTableRow';
import ActionButtons from '@/components/ui/ActionButtons';
import PageHeader from '@/layouts/PageHeader';
import NoDataMessage from '@/components/ui/NoDataMessage';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import MobileDetailPageLayout from '@/layouts/MobileDetailPageLayout';
import DetailLoading from '@/components/ui/DetailLoading';
import SearchFormButtons from '@/components/ui/SearchFormButtons';

// 定义泛型接口
interface BaseListPageProps<TRow extends { id: string }, TDetailProps extends object, TSearchParams, TParamName extends keyof TDetailProps & string> {
    // 基础配置
    title: string;
    queryKeyBase: string[];
    paramName: TParamName; // URL 参数名，如 'serverId'

    // 列配置
    desktopColumns: ColumnConfig<TRow>[];
    mobileColumns: ColumnConfig<TRow>[];

    // API 方法
    fetchData: (page: number, rowsPerPage: number, searchParams: TSearchParams) => Promise<{ data: TRow[], total: number }>;
    deleteItem?: (id: string) => Promise<void>;
    exportData?: (searchParams: TSearchParams) => Promise<Blob>;

    // 组件注入
    SearchFormComponent?: ComponentType<{
        values: TSearchParams;
        onChange: (val: TSearchParams) => void;
        onSearch: () => void;
        onReset: () => void;
    }>;
    DetailContentComponent?: ComponentType<TDetailProps>;

    // 初始状态
    initialSearchParams: TSearchParams;

    // 权限控制
    canAdd?: boolean;
    canDelete?: boolean;
    canExport?: boolean;
    canViewDetail?: boolean;

    // 自定义渲染
    renderRowActions?: (row: TRow, onDelete: (row: TRow) => void) => ReactNode;

    // 顶部过滤栏插槽
    filterBar?: ReactNode;
    maxWidth?: number | string;
    maxHeight?: number | string;
}

const BaseListPage = <
    TRow extends { id: string },
    TDetailProps extends object,
    TSearchParams,
    TParamName extends keyof TDetailProps & string
>(
    props: BaseListPageProps<TRow, TDetailProps, TSearchParams, TParamName>
): JSX.Element => {
    const {
        title, queryKeyBase, paramName,
        desktopColumns, mobileColumns,
        fetchData, deleteItem, exportData,
        SearchFormComponent, DetailContentComponent,
        initialSearchParams,
        canAdd = true, canDelete = true, canExport = true, canViewDetail = true,
        renderRowActions, filterBar,
        maxWidth, maxHeight
    } = props;

    const { isMobile, isPanelOpen } = useLayoutState();
    const { togglePanel, setPanelContent, setPanelFooter, setPanelTitle, setPanelWidth } = useLayoutDispatch();
    const showNotification = useNotification();
    const queryClient = useQueryClient();

    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(15);

    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<TRow | null>(null);

    // 搜索状态
    const [searchParams, setSearchParams] = useState<TSearchParams>(initialSearchParams);
    const [formValues, setFormValues] = useState<TSearchParams>(initialSearchParams);

    // 响应式详情视图钩子
    const { rows, totalRows, isLoading, isFetching, isError, error, openDetail, selectedId } = useResponsiveDetailView<TRow, TDetailProps, TParamName>({
        paramName,
        queryKey: [...queryKeyBase, searchParams],
        queryFn: (p: number, ps: number) => fetchData(p, ps, searchParams),
        DetailContentComponent: DetailContentComponent as unknown as LazyExoticComponent<ComponentType<TDetailProps>>,
        page,
        rowsPerPage,
        maxWidth,
        maxHeight,
    });

    // 删除 Mutation
    const deleteMutation = useMutation({
        mutationFn: deleteItem || (async () => { }),
        onSuccess: () => {
            showNotification('删除成功', 'success');
            void queryClient.invalidateQueries({ queryKey: queryKeyBase });
        },
        onError: (err) => handleAsyncError(err, showNotification)
    });

    const handleDeleteClick = useCallback((row: TRow) => {
        setItemToDelete(row);
        setDeleteConfirmOpen(true);
    }, []);

    const handleConfirmDelete = () => {
        if (itemToDelete && deleteItem) {
            deleteMutation.mutate(itemToDelete.id);
        }
        setDeleteConfirmOpen(false);
        setItemToDelete(null);
    };

    // 搜索逻辑
    const handleFormChange = useCallback((newValues: TSearchParams) => setFormValues(newValues), []);
    const onSearch = useCallback(() => { setSearchParams(formValues); setPage(0); }, [formValues]);
    const onReset = useCallback(() => {
        setFormValues(initialSearchParams);
        setSearchParams(initialSearchParams);
        setPage(0);
        setRowsPerPage(15);
    }, [initialSearchParams]);

    // 缓存搜索表单内容，避免由于父组件重绘导致的冗余更新
    const searchFormContent = useMemo(() => {
        if (!SearchFormComponent) return null;
        return (
            <SearchFormComponent
                values={formValues}
                onChange={handleFormChange}
                onSearch={onSearch}
                onReset={onReset}
            />
        );
    }, [SearchFormComponent, formValues, handleFormChange, onSearch, onReset]);

    // 侧边栏同步
    useEffect(() => {
        if (!SearchFormComponent) return;

        if (!isPanelOpen) {
            setPanelContent(null);
            setPanelFooter(null);
            setPanelTitle('');
            return;
        }

        setPanelContent(searchFormContent);
        setPanelFooter(<SearchFormButtons onSearch={onSearch} onReset={onReset} />);
        setPanelTitle(`${title}搜索`);
        setPanelWidth(360);

        return () => {
            setPanelContent(null);
            setPanelFooter(null);
            setPanelTitle('');
        };
    }, [isPanelOpen, searchFormContent, SearchFormComponent, title, onSearch, onReset, setPanelContent, setPanelFooter, setPanelTitle, setPanelWidth]);

    // 导出逻辑
    const handleExportClick = useCallback(async () => {
        if (!exportData) return;
        try {
            const blob = await exportData(searchParams);
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${title}_export.xlsx`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            showNotification('导出成功', 'success');
        } catch (err) {
            handleAsyncError(err, showNotification);
        }
    }, [exportData, searchParams, title, showNotification]);

    const columns = isMobile ? mobileColumns : desktopColumns;

    // 默认行操作按钮
    const defaultRowActions = useCallback((row: TRow) => (
        <>

            {canDelete && deleteItem && (
                <Tooltip title="删除">
                    <IconButton size="small" aria-label="删除" color="error" onClick={(e) => { e.stopPropagation(); handleDeleteClick(row); }}>
                        <DeleteIcon fontSize="small" />
                    </IconButton>
                </Tooltip>
            )}
        </>
    ), [canDelete, deleteItem, handleDeleteClick]);

    const tableContent = useMemo(() => (
        <Table stickyHeader aria-label={`${title}列表`} sx={{ width: '100%', borderCollapse: 'separate', tableLayout: 'fixed' }}>
            <TableHead>
                <TableRow>
                    {columns.map((col) => (
                        <TableCell key={col.id} sx={{ ...col.sx, fontWeight: 700 }}>{col.label}</TableCell>
                    ))}
                </TableRow>
            </TableHead>
            <TableBody>
                {rows.map(r => (
                    <ClickableTableRow
                        key={r.id}
                        row={r}
                        columns={columns}
                        selected={r.id === selectedId}
                        interactive={Boolean(canViewDetail && DetailContentComponent)}
                        onClick={() => { if (canViewDetail) openDetail(r.id); }}
                        actions={renderRowActions ? renderRowActions(r, handleDeleteClick) : defaultRowActions(r)}
                    />
                ))}
            </TableBody>
        </Table>
    ), [rows, columns, selectedId, openDetail, renderRowActions, defaultRowActions, handleDeleteClick, title, canViewDetail, DetailContentComponent]);

    const renderContent = () => {
        if (isLoading && rows.length === 0) return <DetailLoading />;
        if (isError) return <Box sx={{ p: 3 }}><Typography color="error">加载失败: {error?.message}</Typography></Box>;
        if (totalRows === 0 && !isFetching) return <NoDataMessage message={`暂无${title}数据`} />;

        return (
            <DataTable
                count={totalRows}
                rowsPerPage={rowsPerPage}
                page={page}
                onPageChange={(_, p) => setPage(p)}
                onRowsPerPageChange={(e) => { setRowsPerPage(+e.target.value); setPage(0); }}
            >
                {tableContent}
            </DataTable>
        );
    };

    if (isMobile && selectedId && DetailContentComponent) {
        return (
            <MobileDetailPageLayout<TDetailProps, TParamName>
                title={selectedId === 'new' ? `添加${title}` : `${title}详情`}
                backPath={`/app/${paramName.replace('Id', 's').toLowerCase()}`} // 简单的路径推断，可能需要优化
                paramName={paramName}
                DetailContentComponent={DetailContentComponent as unknown as LazyExoticComponent<ComponentType<TDetailProps>>}
            />
        );
    }

    return (
        <PageLayout sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <PageHeader
                // [Fix]: 移除 "信息" 后缀，直接使用传入的 title
                title={title}
                actions={
                    <ActionButtons
                        showAddButton={canAdd && !!DetailContentComponent}
                        showExportButton={canExport && !!exportData}
                        onSearchClick={SearchFormComponent ? togglePanel : undefined}
                        onAddClick={() => openDetail('new')}
                        onExportClick={handleExportClick}
                    />
                }
            />
            <AnimatePresence initial={false}>
                {filterBar && (
                    <motion.div
                        key="filter-bar-animation"
                        initial={{ opacity: 0, height: 0, overflow: 'hidden' }}
                        animate={{ opacity: 1, height: 'auto', transition: { duration: 0.3, ease: 'easeOut' } }}
                        exit={{ opacity: 0, height: 0, transition: { duration: 0.2, ease: 'easeIn' } }}
                    >
                        {filterBar}
                    </motion.div>
                )}
            </AnimatePresence>
            <Box
                sx={{ flexGrow: 1, overflow: 'hidden', position: 'relative' }}
            >
                {renderContent()}
            </Box>
            <ConfirmDialog
                open={deleteConfirmOpen}
                title="确认删除"
                content={`您确定要删除此${title}吗？此操作不可撤销。`}
                onConfirm={handleConfirmDelete}
                onCancel={() => setDeleteConfirmOpen(false)}
            />
        </PageLayout>
    );
}

export default BaseListPage;
