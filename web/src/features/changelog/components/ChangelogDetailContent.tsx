/**
 * @file ChangelogDetailContent.tsx
 * @description 更新日志详情内容组件，支持查看、编辑和创建功能。
 * @modification
 * - [UI]: 移除详情页左上角的 ArticleIcon 图标，使界面更加简洁。
 */
'use client';

import {
    Alert,
    Box,
    Stack,
    Typography,
    MenuItem,
    Select,
    FormControl,
    type Theme,
    type SelectChangeEvent,
    TextField,
    Grid,
    alpha,
    useTheme,
    Chip
} from '@mui/material';
import CommonButton from '@/components/ui/CommonButton';
import EditIcon from '@mui/icons-material/Edit';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import type { JSX, ReactNode } from 'react';
import React, { useEffect, useState, useCallback, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { type ChangelogDetail, changelogsApi } from '@/api/changelogApi';
import { customersApi, type CustomerRow } from '@/api/customersApi';
import { projectsApi, type ProjectRow } from '@/api/projectsApi';
import { sysCodeApi, type SysCodeRow } from '@/api/sysCodeApi';
import { useNotification } from '@/contexts/NotificationContext';
import { handleAsyncError } from '@/utils/errorHandler';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import dayjs, { type Dayjs } from 'dayjs';
import dynamic from 'next/dynamic';
import DetailLoading from '@/components/ui/DetailLoading';

const RichTextEditor = dynamic(() => import('@/components/editor/RichTextEditor'), {
    ssr: false,
    loading: () => <DetailLoading />
});
import { useLayoutDispatch } from '@/contexts/LayoutContext';
import { useFormValidation } from '@/hooks/useFormValidation';
import { useAuth } from '@/hooks/useAuth';

export interface ChangelogDetailContentProps {
    logId: string;
    onClose?: () => void;
    embedMode?: boolean; // 新增：是否处于嵌入只读模式
}

interface ChangelogFormData {
    customerName: string;
    customerId: string;
    projectName: string;
    projectId: string;
    updateType: string;
    updateContent: string;
    updateTime: Dayjs | null;
    status: '完成' | '挂起';
    updatedAt?: string;
}

interface DetailFieldProps {
    label: string;
    value: ReactNode;
    isEditing: boolean;
    isMultiline?: boolean;
    name?: keyof ChangelogFormData;
    onChange?: (_event: React.ChangeEvent<HTMLInputElement>) => void;
}

const getCommonTextFieldStyles = (isEditing: boolean, theme: Theme) => ({
    transition: theme.transitions.create(['background-color', 'border-color'], {
        duration: theme.transitions.duration.short,
    }),
    ...(!isEditing && {
        '& .MuiOutlinedInput-root': {
            backgroundColor: 'transparent',
            '& .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' },
            paddingRight: 0,
        },
        '& .MuiInputBase-input': {
            cursor: 'default',
            color: theme.palette.text.primary,
            WebkitTextFillColor: theme.palette.text.primary,
        },
    }),
});

const DetailField = ({ label, value, isEditing, isMultiline = false, name, onChange }: DetailFieldProps) => (
    <Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
            {label}
        </Typography>
        <TextField
            fullWidth
            multiline={isMultiline}
            minRows={isMultiline ? 3 : 1}
            variant="outlined"
            size="small"
            name={isEditing ? name : undefined}
            value={value}
            onChange={onChange}
            InputProps={{ readOnly: !isEditing }}
            sx={(theme: Theme) => getCommonTextFieldStyles(isEditing, theme)}
        />
    </Box>
);

const ChangelogDetailContent = ({ logId, onClose, embedMode = false }: ChangelogDetailContentProps): JSX.Element => {
    const theme = useTheme();
    const queryClient = useQueryClient();
    const showNotification = useNotification();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const isNew = logId === 'new';

    const { hasPermission } = useAuth();
    const canEdit = hasPermission('changelog:update');

    const { data, isLoading, isError, error } = useQuery<ChangelogDetail, Error>({
        queryKey: ['changelog', logId],
        queryFn: () => changelogsApi.fetchById(logId),
        enabled: !!logId && !isNew,
    });

    // [核心新增] 获取客户列表数据，用于 SearchableSelect
    const { data: customers = [], isLoading: isCustomersLoading } = useQuery<CustomerRow[]>({
        queryKey: ['customers', 'all'],
        queryFn: async () => {
            const res = await customersApi.fetchAll(1, 1000);
            return res.data;
        },
        staleTime: 1000 * 60 * 5,
    });

    const { data: updateTypes = [] as SysCodeRow[], isLoading: isUpdateTypesLoading } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'changelog_type'],
        queryFn: () => sysCodeApi.fetchByType('changelog_type'),
        staleTime: 1000 * 60 * 15,
    });

    const { data: taskStatuses = [] as SysCodeRow[], isLoading: isTaskStatusesLoading } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'task_status'],
        queryFn: () => sysCodeApi.fetchByType('task_status'),
        staleTime: 1000 * 60 * 15,
    });

    const [isEditing, setIsEditing] = useState(isNew);
    const { setUnsavedChanges } = useLayoutDispatch();
    const initializedRef = useRef(false); // [修复]: 添加初始化标记，防止依赖更新导致无限重渲染

    // 必填项校验 hook
    const { errors: formErrors, shakeKey, validate, clearError } = useFormValidation(
        { customerId: false, projectId: false, updateType: false, updateTime: false, updateContent: false } as Record<string, boolean>
    );

    useEffect(() => {
        setUnsavedChanges(isEditing);
        return () => setUnsavedChanges(false);
    }, [isEditing, setUnsavedChanges]);

    const generateInitialFormData = useCallback((sourceData?: ChangelogDetail): ChangelogFormData => {
        if (!sourceData) {
            return {
                customerName: '',
                customerId: '',
                projectName: '',
                projectId: '',
                updateType: updateTypes.length > 0 ? updateTypes[0].codeValue : '',
                updateContent: '',
                updateTime: dayjs(),
                status: '挂起',
                updatedAt: undefined,
            };
        }
        return {
            customerName: sourceData.customerName || '',
            customerId: String(sourceData.customerId || ''),
            projectName: sourceData.projectName || '',
            projectId: String(sourceData.projectId || ''),
            updateType: sourceData.updateType,
            updateContent: sourceData.updateContent,
            updateTime: sourceData.updateTime ? dayjs(sourceData.updateTime) : null,
            status: sourceData.status,
            updatedAt: sourceData.updatedAt,
        };
    }, [updateTypes]);

    const [formData, setFormData] = useState<ChangelogFormData | null>(() => {
        if (isNew) {
            return generateInitialFormData();
        }
        return null;
    });

    // 联动获取项目列表
    const { data: projects = [], isLoading: isProjectsLoading } = useQuery<ProjectRow[]>({
        queryKey: ['projects', 'byCustomer', formData?.customerId],
        queryFn: async () => {
            if (!formData?.customerId) return [];
            const res = await projectsApi.fetchAll(1, 1000, { customerId: formData.customerId });
            return res.data;
        },
        enabled: !!formData?.customerId,
    });

    const updateMutation = useMutation({
        mutationFn: (updates: Partial<ChangelogDetail>) => changelogsApi.updateById(logId, updates),
        onSuccess: (res, variables) => {
            showNotification('更新日志修改成功', 'success');

            if (data && variables) {
                const vars = variables as Record<string, unknown>;
                const matchedCustomer = vars.customerId
                    ? customers.find(c => String(c.id) === String(vars.customerId))
                    : undefined;
                const matchedProject = vars.projectId
                    ? projects.find(p => String(p.id) === String(vars.projectId))
                    : undefined;
                const matchedType = vars.updateType
                    ? updateTypes.find(t => t.codeValue === String(vars.updateType))
                    : undefined;
                const updatedCache = {
                    ...data,
                    ...variables,
                    customerName: matchedCustomer?.customerName || data.customerName,
                    projectName: matchedProject?.projectName || data.projectName,
                    updateTypeName: matchedType?.codeLabel || data.updateTypeName,
                    updateTime: variables.updateTime || data.updateTime,
                    // 用后端返回的新版本号覆盖本地旧值，否则再次保存会误报数据被他人修改
                    updatedAt: res.updatedAt ?? data.updatedAt,
                } as ChangelogDetail;
                queryClient.setQueryData(['changelog', logId], updatedCache);
                // formData 不会因 data 变化重新初始化（initializedRef），需手动同步新版本号
                setFormData(prev => prev ? { ...prev, updatedAt: updatedCache.updatedAt } : prev);
            }

            void queryClient.invalidateQueries({ queryKey: ['changelogs'] });
            setIsEditing(false);
        },
        onError: (err: Error & { response?: { data?: { code?: number } }; code?: number | string }) => {
            if (err?.response?.data?.code === 409000 || err?.code === 409000) {
                // 由全局拦截器处理 toast，此处阻断默认的关闭
                return;
            }
            handleAsyncError(err, showNotification);
        }
    });

    const createMutation = useMutation({
        mutationFn: (data: Partial<ChangelogDetail>) => changelogsApi.create(data),
        onSuccess: () => {
            showNotification('更新日志添加成功', 'success');
            void queryClient.invalidateQueries({ queryKey: ['changelogs'] });
            const params = new URLSearchParams(searchParams.toString());
            params.delete('logId');
            router.replace(`${pathname}?${params.toString()}`, { scroll: false });
        },
        onError: (err) => {
            handleAsyncError(err, showNotification);
        }
    });

    useEffect(() => {
        // [修复]: 避免死循环 - 只有在未初始化时，且 data 或新建相关配置准备好时才设置
        if (data && !isNew && !initializedRef.current) {
            setFormData(generateInitialFormData(data));
            initializedRef.current = true;
        } else if (isNew && !initializedRef.current && formData && (!formData.updateType || !formData.status) && updateTypes.length > 0 && taskStatuses.length > 0) {
            setFormData(prev => prev ? {
                ...prev,
                updateType: prev.updateType || updateTypes[0].codeValue,
                status: prev.status || '挂起' as const
            } : null);
            initializedRef.current = true;
        }
    }, [data, isNew, generateInitialFormData, updateTypes, taskStatuses, formData, formData?.updateType, formData?.status]);

    const handleSelectChange = (event: SelectChangeEvent) => {
        const name = event.target.name as keyof ChangelogFormData;
        const value = event.target.value;
        setFormData(prev => prev ? { ...prev, [name]: value } : null);
    };

    const handleDateChange = (newValue: Dayjs | null) => {
        setFormData(prev => prev ? { ...prev, updateTime: newValue } : null);
    };

    const handleEditorChange = (content: string) => {
        setFormData(prev => prev ? { ...prev, updateContent: content } : null);
    };

    const handleSave = () => {
        if (!formData) return;

        // 前端必填校验
        const trimmedContent = formData.updateContent?.replace(/<[^>]+>/g, '').trim() || '';
        const isValid = validate({
            customerId: !formData.customerId,
            projectId: !formData.projectId,
            updateType: !formData.updateType,
            updateTime: !formData.updateTime,
            updateContent: !trimmedContent,
        });
        if (!isValid) {
            showNotification('请检查必填项是否填写完整', 'error');
            return;
        }

        const payload: Record<string, unknown> = {
            customerId: Number(formData.customerId),
            projectId: formData.projectId ? Number(formData.projectId) : null,
            updateType: formData.updateType,
            updateContent: formData.updateContent,
            updateTime: formData.updateTime ? formData.updateTime.format('YYYY-MM-DD HH:mm:ss') : null,
            status: formData.status,
            updatedAt: formData.updatedAt,
        };

        if (isNew) {
            createMutation.mutate(payload as unknown as Partial<ChangelogDetail>);
        } else {
            updateMutation.mutate(payload as unknown as Partial<ChangelogDetail>);
        }
    };

    const handleCancel = () => {
        if (isNew) {
            const params = new URLSearchParams(searchParams.toString());
            params.delete('logId');
            router.replace(`${pathname}?${params.toString()}`, { scroll: false });
            if (onClose) onClose();
        } else {
            setIsEditing(false);
            // [修复]: 取消编辑时，将表单数据重置为原始数据
            if (data) {
                setFormData(generateInitialFormData(data));
                // 由于重置使用的是确切 API 数据，不需要重置 initializedRef
            }
        }
    };

    const isRefDataLoading = isCustomersLoading || isUpdateTypesLoading || isTaskStatusesLoading;
    const isDataNotReady = !isNew && (isLoading || isRefDataLoading || (!!data && !formData));
    const isFormNotReady = isNew && (isRefDataLoading || !formData);

    if (isDataNotReady || isFormNotReady) {
        return <DetailLoading />;
    }

    if (isError && !isNew) {
        const errorMessage = error instanceof Error ? error.message : '加载失败，请稍后重试';
        return <Box sx={{ p: 3, height: '100%' }}><Alert severity="error">加载日志详情失败: {errorMessage}</Alert></Box>;
    }

    if (!isNew && !data) {
        return <Box sx={{ p: 3, height: '100%' }}><Alert severity="info">未找到日志数据。</Alert></Box>;
    }

    if (!formData) {
        return <DetailLoading />;
    }

    return (
        <Box sx={{ p: embedMode ? 0 : 5, display: 'flex', flexDirection: 'column', height: '100%' }}>
            {!embedMode && (
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3, flexShrink: 0 }}>
                    <Typography variant="h6" component="h2" sx={{ display: 'flex', alignItems: 'center', fontWeight: 500 }}>
                        {isNew ? "添加更新日志" : "日志详情"}
                        {isEditing && !isNew && (
                            <Chip label="编辑" size="small" color="primary" sx={{ ml: 1.5, height: 24, '& .MuiChip-label': { mt: '2px' } }} />
                        )}
                    </Typography>
                </Stack>
            )}

            {/* [修改]: 将主体内容嵌入到一个圆角矩形框中，仿照彩蛋页面风格 */}
            <Box sx={{
                flexGrow: 1,
                display: 'flex',
                flexDirection: 'column',
                overflowY: 'auto',
                overflowX: 'hidden',
                border: embedMode ? 'none' : `1px solid ${alpha(theme.palette.divider, 0.1)}`,
                borderRadius: embedMode ? 0 : '16px',
                p: 4,
                my: embedMode ? 0 : 2
            }}>
                {/* 顶部表单区域 - 第一行：归属信息 */}
                <Grid container spacing={2} sx={{ flexShrink: 0, mb: 2 }}>
                    {/* 客户选择 */}
                    <Grid item xs={12} md={6}>
                        {isEditing ? (
                            <Box>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                    客户名称
                                    <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                </Typography>
                                <SearchableSelect<CustomerRow>
                                    label=""
                                    value={formData.customerId ? { id: formData.customerId, customerName: formData.customerName } as CustomerRow : null}
                                    onChange={(newValue) => {
                                        setFormData(prev => prev ? {
                                            ...prev,
                                            customerId: newValue?.id || '',
                                            customerName: newValue?.customerName || '',
                                            projectId: '', // 切换客户时清空项目
                                            projectName: ''
                                        } : null);
                                        clearError('customerId');
                                    }}
                                    options={customers}
                                    loading={isCustomersLoading}
                                    getOptionLabel={(option) => option.customerName}
                                    isOptionEqualToValue={(option, value) => option.id === value.id}
                                    error={formErrors.customerId}
                                    shakeKey={shakeKey}
                                />
                            </Box>
                        ) : (
                            <Box>
                                <DetailField
                                    label="客户名称"
                                    value={formData.customerName}
                                    isEditing={false}
                                />
                            </Box>
                        )}
                    </Grid>

                    {/* 项目选择 */}
                    <Grid item xs={12} md={6}>
                        {isEditing ? (
                            <Box>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                    项目名称
                                    <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                </Typography>
                                <SearchableSelect<ProjectRow>
                                    label=""
                                    placeholder={formData.customerId ? "选择项目" : "请先选择客户"}
                                    value={formData.projectId ? { id: formData.projectId, projectName: formData.projectName } as ProjectRow : null}
                                    onChange={(newValue) => {
                                        setFormData(prev => prev ? {
                                            ...prev,
                                            projectId: newValue?.id || '',
                                            projectName: newValue?.projectName || ''
                                        } : null);
                                        clearError('projectId');
                                    }}
                                    options={projects}
                                    loading={isProjectsLoading}
                                    getOptionLabel={(option) => option.projectName}
                                    isOptionEqualToValue={(option, value) => option.id === value.id}
                                    disabled={!formData.customerId}
                                    error={formErrors.projectId as boolean}
                                    shakeKey={shakeKey}
                                />
                            </Box>
                        ) : (
                            <Box>
                                <DetailField
                                    label="项目名称"
                                    value={formData.projectName || '-'}
                                    isEditing={false}
                                />
                            </Box>
                        )}
                    </Grid>
                </Grid>

                {/* 顶部表单区域 - 第二行：内容属性 */}
                <Grid container spacing={2} sx={{ flexShrink: 0, mb: 3 }}>
                    {/* 更新类型 */}
                    <Grid item xs={12} md={4}>
                        <Box>
                            {isEditing ? (
                                <FormControl fullWidth size="small" error={formErrors.updateType} sx={formErrors.updateType ? {
                                    animation: `shake-${shakeKey} 0.4s 1 linear`,
                                    [`@keyframes shake-${shakeKey}`]: {
                                        '0%': { transform: 'translate(3px, 0)' }, '25%': { transform: 'translate(-3px, 0)' },
                                        '50%': { transform: 'translate(3px, 0)' }, '75%': { transform: 'translate(-3px, 0)' },
                                        '100%': { transform: 'translate(0, 0)' },
                                    }
                                } : {}}>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                        更新类型
                                        <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                    </Typography>
                                    <Select
                                        name="updateType"
                                        value={formData.updateType}
                                        onChange={(e) => { handleSelectChange(e); clearError('updateType'); }}
                                    >
                                        {updateTypes.map(type => (
                                            <MenuItem key={type.codeValue} value={type.codeValue}>{type.codeLabel}</MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            ) : (
                                <DetailField
                                    label="更新类型"
                                    value={updateTypes.find(t => t.codeValue === formData.updateType)?.codeLabel || formData.updateType}
                                    isEditing={false}
                                />
                            )}
                        </Box>
                    </Grid>

                    {/* 发布时间 */}
                    <Grid item xs={12} md={4}>
                        {isEditing ? (
                            <Box>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                    发布时间
                                    <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                </Typography>
                                <DatePicker
                                    value={formData.updateTime}
                                    onChange={(v) => { handleDateChange(v); clearError('updateTime'); }}
                                    format="YYYY/MM/DD"
                                    slotProps={{
                                        textField: {
                                            size: 'small',
                                            fullWidth: true,
                                            error: formErrors.updateTime,
                                            sx: formErrors.updateTime ? {
                                                animation: `shake-${shakeKey} 0.4s 1 linear`,
                                                [`@keyframes shake-${shakeKey}`]: {
                                                    '0%': { transform: 'translate(3px, 0)' }, '25%': { transform: 'translate(-3px, 0)' },
                                                    '50%': { transform: 'translate(3px, 0)' }, '75%': { transform: 'translate(-3px, 0)' },
                                                    '100%': { transform: 'translate(0, 0)' },
                                                }
                                            } : {}
                                        }
                                    }}
                                />
                            </Box>
                        ) : (
                            <Box>
                                <DetailField
                                    label="发布时间"
                                    value={formData.updateTime ? formData.updateTime.format('YYYY/MM/DD') : '-'}
                                    isEditing={false}
                                />
                            </Box>
                        )}
                    </Grid>

                    {/* 状态 */}
                    <Grid item xs={12} md={4}>
                        {isEditing ? (
                            <FormControl fullWidth size="small">
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                    状态
                                </Typography>
                                <Select
                                    name="status"
                                    value={formData.status}
                                    onChange={handleSelectChange}
                                >
                                    {taskStatuses.map(status => (
                                        <MenuItem key={status.codeValue} value={status.codeValue}>{status.codeLabel}</MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        ) : (
                            <Box>
                                <DetailField
                                    label="状态"
                                    value={formData.status}
                                    isEditing={false}
                                />
                            </Box>
                        )}
                    </Grid>
                </Grid>

                {/* 更新内容区域 - 独立于 Grid 之外，占据剩余空间 */}
                <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                        更新内容
                        {isEditing && <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>}
                    </Typography>
                    <Box
                        sx={[
                            { flexGrow: 1, position: 'relative', minHeight: 0 },
                            formErrors.updateContent ? {
                                animation: `shake-${shakeKey} 0.4s 1 linear`,
                                [`@keyframes shake-${shakeKey}`]: {
                                    '0%': { transform: 'translate(3px, 0)' },
                                    '25%': { transform: 'translate(-3px, 0)' },
                                    '50%': { transform: 'translate(3px, 0)' },
                                    '75%': { transform: 'translate(-3px, 0)' },
                                    '100%': { transform: 'translate(0, 0)' },
                                }
                            } : {}
                        ]}
                    >
                        <RichTextEditor
                            content={formData.updateContent}
                            onChange={(content) => { handleEditorChange(content); clearError('updateContent'); }}
                            placeholder="请输入更新内容..."
                            minHeight="100%"
                            readOnly={!isEditing}
                            hideToolbar={!isEditing}
                            sx={isEditing ? {
                                border: `1px solid ${formErrors.updateContent ? theme.palette.error.main : theme.palette.divider}`,
                                borderRadius: '8px',
                                overflow: 'hidden',
                                bgcolor: 'transparent',
                                '&:hover': {
                                    borderColor: formErrors.updateContent ? theme.palette.error.main : theme.palette.text.primary,
                                },
                                '&:focus-within': {
                                    borderColor: formErrors.updateContent ? theme.palette.error.main : theme.palette.primary.main,
                                    borderWidth: '2px',
                                    m: '-1px'
                                }
                            } : {}}
                        />
                    </Box>
                </Box>
            </Box>

            {!embedMode && (
                <Box sx={{
                    mt: 2, // 减小 mt 以匹配参考页面的紧凑感
                    flexShrink: 0,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center', // 垂直居中对齐
                }}>
                    {/* 左侧：发布信息 (轻量化) */}
                    <Stack direction="row" spacing={3} sx={{ opacity: 0.8 }}>
                        {!isNew && (
                            <>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 400 }}>发布人:</Typography>
                                    <Typography variant="caption" sx={{ color: 'text.primary', mt: '1px' }}>{data?.publisherName || '-'}</Typography>
                                </Box>
                                {data?.status === '完成' && (
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                                        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 400 }}>操作人:</Typography>
                                        <Typography variant="caption" sx={{ color: 'text.primary', mt: '1px' }}>{data?.operatorName || '-'}</Typography>
                                    </Box>
                                )}
                            </>
                        )}
                    </Stack>

                    {/* 右侧：操作按钮 */}
                    <Stack direction="row" spacing={2}>
                        {!isEditing ? (
                            canEdit && <CommonButton label="编辑" onClick={() => setIsEditing(true)} icon={<EditIcon />} />
                        ) : (
                            (isNew || canEdit) && (
                                <>
                                    <CommonButton variant="secondary" label="取消" onClick={handleCancel} icon={<CancelIcon />} disabled={updateMutation.isPending || createMutation.isPending} />
                                    <CommonButton label="保存" onClick={handleSave} icon={<SaveIcon />} loading={updateMutation.isPending || createMutation.isPending} loadingText="保存中..." />
                                </>
                            )
                        )}
                    </Stack>
                </Box>
            )}
        </Box >
    );
};

export default ChangelogDetailContent;
