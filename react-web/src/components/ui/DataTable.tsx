/**
 * @file src/components/ui/DataTable.tsx
 * @description 一个高性能、带分页功能的数据表格容器。它保留了MUI Table的布局和分页功能，同时在内部对表格主体（tbody）应用了虚拟滚动优化。
 * @modification
 *   - [优化]: 改进自动调整行数逻辑。如果计算出的最佳行数与当前行数一致，则直接标记为已调整，避免触发不必要的父组件状态更新和视觉跳变。
 */
'use client';

import React, { type JSX, type ReactNode, useRef, useState, useEffect } from 'react';
import {
    Paper, Box, type TablePaginationProps,
    Table, TableBody, type TableBodyProps,
    Typography, OutlinedInput, alpha,
    MenuItem, IconButton, Button, Menu
} from '@mui/material';
import {
    KeyboardArrowLeft,
    KeyboardArrowRight,
} from '@mui/icons-material';
import { useVirtualizer, type VirtualItem } from '@tanstack/react-virtual';

// --- 内部虚拟化 TableBody 组件 ---
interface VirtualizedTableBodyProps extends TableBodyProps {
    rowCount: number;
    rowHeight: number;
    children: React.ReactElement[];
}

const VirtualizedTableBody = ({ rowCount, rowHeight, children, ...rest }: VirtualizedTableBodyProps): JSX.Element => {
    const parentRef = useRef<HTMLTableSectionElement>(null);

    const virtualizer = useVirtualizer({
        count: rowCount,
        getScrollElement: () => parentRef.current?.parentElement?.parentElement || null,
        estimateSize: () => rowHeight,
        overscan: 5,
    });

    const virtualItems = virtualizer.getVirtualItems();
    const paddingTop = virtualItems.length > 0 ? virtualItems[0]?.start || 0 : 0;
    const paddingBottom = virtualItems.length > 0 ? virtualizer.getTotalSize() - (virtualItems[virtualItems.length - 1]?.end || 0) : 0;

    return (
        <TableBody ref={parentRef} {...rest}>
            {paddingTop > 0 && (
                <tr>
                    <td style={{ height: `${paddingTop}px` }} />
                </tr>
            )}
            {virtualItems.map((virtualItem: VirtualItem) =>
                React.cloneElement(children[virtualItem.index], { key: virtualItem.key })
            )}
            {paddingBottom > 0 && (
                <tr>
                    <td style={{ height: `${paddingBottom}px` }} />
                </tr>
            )}
        </TableBody>
    );
};


interface DataTableProps extends Omit<TablePaginationProps, 'component' | 'rowsPerPageOptions'> {
    children: React.ReactElement<React.ComponentProps<typeof Table>>;
    rowHeight?: number;
    rowsPerPageOptions?: Array<number>;
}

// --- 分页内容组件 ---
interface DataTablePaginationProps {
    count: number;
    page: number;
    rowsPerPage: number;
    rowsPerPageOptions: number[];
    onPageChange: (page: number) => void;
    onRowsPerPageChange: (rowsPerPage: number) => void;
    jumpPage: string;
    setJumpPage: (val: string) => void;
    handleJumpPage: (val: string) => void;
    handleJumpKeyPress: (e: React.KeyboardEvent) => void;
}

const DataTablePagination = ({
    count,
    page,
    rowsPerPage,
    rowsPerPageOptions,
    onPageChange,
    onRowsPerPageChange,
    jumpPage,
    setJumpPage,
    handleJumpPage,
    handleJumpKeyPress
}: DataTablePaginationProps) => {
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
    const totalPages = Math.ceil(count / rowsPerPage);

    return (
        <Box sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 1.5,
            px: 2,
            minHeight: 52,
            borderTop: (theme) => `1px solid ${theme.palette.divider}`,
            color: 'text.secondary',
            '& .MuiTypography-root': {
                fontSize: '0.875rem',
                display: 'inline-flex',
                alignItems: 'center',
                height: 28,
                userSelect: 'none',
                position: 'relative',
                transform: 'translateY(1.5px)', // 再次精调：增加下移量，使框外文字与框内基准线更统一
            }
        }}>
            {/* 每页行数选择 */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Typography variant="body2">每页</Typography>
                <Button
                    size="small"
                    onClick={(e) => setAnchorEl(e.currentTarget)}
                    sx={{
                        width: 44,
                        height: 28,
                        minWidth: 44,
                        fontSize: '0.875rem',
                        color: 'text.secondary',
                        textTransform: 'none',
                        bgcolor: (theme) => alpha(theme.palette.primary.main, 0.05),
                        border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.1)}`,
                        borderRadius: '8px',
                        p: 0,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        '&:hover': {
                            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.1),
                            borderColor: 'primary.main',
                        }
                    }}
                >
                    <Box component="span" sx={{
                        display: 'inline-block',
                        lineHeight: 1,
                        transform: 'translate(-0.5px, 0.8px)', // 精调：减少左偏下偏，回归中心
                        pointerEvents: 'none'
                    }}>
                        {rowsPerPage}
                    </Box>
                </Button>
                <Menu
                    anchorEl={anchorEl}
                    open={Boolean(anchorEl)}
                    onClose={() => setAnchorEl(null)}
                    anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                    transformOrigin={{ vertical: 'top', horizontal: 'center' }}
                    slotProps={{
                        paper: {
                            sx: {
                                mt: 0.5,
                                borderRadius: '12px',
                                boxShadow: (theme) => theme.shadows[3],
                                bgcolor: 'background.paper',
                            }
                        }
                    }}
                >
                    {rowsPerPageOptions.map((opt) => (
                        <MenuItem
                            key={opt}
                            selected={opt === rowsPerPage}
                            onClick={() => {
                                onRowsPerPageChange(opt);
                                setAnchorEl(null);
                            }}
                            sx={{ fontSize: '0.875rem', py: 0.5 }}
                        >
                            {opt}
                        </MenuItem>
                    ))}
                </Menu>
                <Typography variant="body2">行，共 {count !== -1 ? totalPages : '?'} 页</Typography>
            </Box>

            {/* 跳转页面 */}
            <Box sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.8,
                ml: 1,
            }}>
                <Typography variant="body2">转到</Typography>
                <OutlinedInput
                    size="small"
                    value={jumpPage}
                    onChange={(e) => setJumpPage(e.target.value.replace(/\D/g, ''))}
                    onKeyDown={handleJumpKeyPress}
                    onBlur={() => {
                        handleJumpPage(jumpPage);
                        setJumpPage((page + 1).toString());
                    }}
                    sx={{
                        width: 44, // 统一宽度
                        height: 28, // 统一高度
                        fontSize: '0.875rem',
                        color: 'text.secondary',
                        bgcolor: (theme) => alpha(theme.palette.primary.main, 0.05),
                        border: (theme) => `1px solid ${alpha(theme.palette.primary.main, 0.1)}`,
                        borderRadius: '8px',
                        p: 0,
                        '& .MuiOutlinedInput-input': {
                            p: 0,
                            height: 28,
                            textAlign: 'center',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            lineHeight: 1,
                            transform: 'translate(-0.5px, 0.8px)', // 同步精调：减少左偏下偏
                        },
                        '& fieldset': { border: 'none' }, // 彻底禁用内部 fieldset
                        '&:hover': {
                            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.1),
                            borderColor: 'primary.main',
                        },
                        '&.Mui-focused': {
                            bgcolor: (theme) => alpha(theme.palette.primary.main, 0.1),
                            borderColor: 'primary.main',
                        },
                    }}
                />
                <Typography variant="body2">页</Typography>
            </Box>

            {/* 翻页按钮 */}
            <Box sx={{ display: 'flex', alignItems: 'center', ml: 0.5, gap: 0.5 }}>
                <IconButton
                    size="small"
                    disabled={page === 0}
                    onClick={() => onPageChange(page - 1)}
                    sx={{
                        width: 28,
                        height: 28,
                        color: 'text.secondary',
                        p: 0,
                        '&:hover': { bgcolor: (theme) => alpha(theme.palette.action.hover, 0.1) }
                    }}
                >
                    <KeyboardArrowLeft fontSize="small" />
                </IconButton>
                <IconButton
                    size="small"
                    disabled={page >= totalPages - 1}
                    onClick={() => onPageChange(page + 1)}
                    sx={{
                        width: 28,
                        height: 28,
                        color: 'text.secondary',
                        p: 0,
                        '&:hover': { bgcolor: (theme) => alpha(theme.palette.action.hover, 0.1) }
                    }}
                >
                    <KeyboardArrowRight fontSize="small" />
                </IconButton>
            </Box>
        </Box>
    );
};

const DEFAULT_ROWS_PER_PAGE_OPTIONS = [15, 25, 50];

interface DataTableProps extends Omit<TablePaginationProps, 'component' | 'rowsPerPageOptions'> {
    children: React.ReactElement<React.ComponentProps<typeof Table>>;
    rowHeight?: number;
    rowsPerPageOptions?: Array<number>;
}

const DataTable = ({
    children: tableElement,
    rowHeight = 53,
    rowsPerPageOptions = DEFAULT_ROWS_PER_PAGE_OPTIONS,
    ...paginationProps
}: DataTableProps): JSX.Element => {
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const [jumpPage, setJumpPage] = useState((paginationProps.page + 1).toString()); // 默认显示当前页

    // 监听外部页码变化，同步跳转框显示
    useEffect(() => {
        setJumpPage((paginationProps.page + 1).toString());
    }, [paginationProps.page]);

    // 翻页或调整每页行数后回到第一行
    useEffect(() => {
        scrollContainerRef.current?.scrollTo({ top: 0 });
    }, [paginationProps.page, paginationProps.rowsPerPage]);

    useEffect(() => {
        const scrollContainer = scrollContainerRef.current;
        if (!scrollContainer) return;

        let scrollTimeout: NodeJS.Timeout;

        const handleScroll = () => {
            scrollContainer.classList.add('scrolling-active');
            clearTimeout(scrollTimeout);
            scrollTimeout = setTimeout(() => {
                scrollContainer.classList.remove('scrolling-active');
            }, 1000);
        };

        const handleMouseMove = (e: MouseEvent) => {
            const rect = scrollContainer.getBoundingClientRect();
            const isOverScrollbar = (e.clientX >= rect.right - 12) &&
                (e.clientX <= rect.right) &&
                (e.clientY >= rect.top) &&
                (e.clientY <= rect.bottom);

            if (isOverScrollbar) {
                scrollContainer.classList.add('scrollbar-hover');
            } else {
                scrollContainer.classList.remove('scrollbar-hover');
            }
        };

        const handleMouseLeave = () => {
            scrollContainer.classList.remove('scrollbar-hover');
        };

        scrollContainer.addEventListener('scroll', handleScroll);
        scrollContainer.addEventListener('mousemove', handleMouseMove);
        scrollContainer.addEventListener('mouseleave', handleMouseLeave);

        return () => {
            scrollContainer.removeEventListener('scroll', handleScroll);
            scrollContainer.removeEventListener('mousemove', handleMouseMove);
            scrollContainer.removeEventListener('mouseleave', handleMouseLeave);
            clearTimeout(scrollTimeout);
        };
    }, []);

    // 分页跳转处理
    const handleJumpPage = (target: string) => {
        const pageNum = parseInt(target, 10);
        const totalPages = Math.ceil(paginationProps.count / paginationProps.rowsPerPage);

        if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= totalPages) {
            paginationProps.onPageChange(null, pageNum - 1);
            setJumpPage('');
        } else {
            setJumpPage(''); // 非法输入则重置
        }
    };

    const handleJumpKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleJumpPage(jumpPage);
            (e.target as HTMLInputElement).blur();
        }
    };


    const clonedTable = React.cloneElement(tableElement, {
        children: React.Children.map(tableElement.props.children, (tableChild: ReactNode) => {
            if (React.isValidElement(tableChild) && tableChild.type === TableBody) {
                const tableBodyProps = tableChild.props as TableBodyProps;
                const rows = React.Children.toArray(tableBodyProps.children).filter(React.isValidElement) as React.ReactElement[];

                return (
                    <VirtualizedTableBody
                        {...tableBodyProps}
                        rowCount={rows.length}
                        rowHeight={rowHeight}
                    >
                        {rows}
                    </VirtualizedTableBody>
                );
            }
            return tableChild;
        }),
    });

    return (
        <Paper
            elevation={0}
            sx={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
            }}
        >
            <Box
                ref={scrollContainerRef}
                sx={{
                    overflow: 'auto',
                    flex: '1 1 auto',
                    visibility: 'visible'
                }}
            >
                {clonedTable}
            </Box>

            <DataTablePagination
                count={paginationProps.count}
                page={paginationProps.page}
                rowsPerPage={paginationProps.rowsPerPage}
                rowsPerPageOptions={rowsPerPageOptions as number[]}
                onPageChange={(newPage) => paginationProps.onPageChange(null, newPage)}
                onRowsPerPageChange={(newSize) => {
                    if (paginationProps.onRowsPerPageChange) {
                        paginationProps.onRowsPerPageChange({ target: { value: newSize } } as unknown as React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>);
                    }
                }}
                jumpPage={jumpPage}
                setJumpPage={setJumpPage}
                handleJumpPage={handleJumpPage}
                handleJumpKeyPress={handleJumpKeyPress}
            />
        </Paper>
    );
};

export default DataTable;
