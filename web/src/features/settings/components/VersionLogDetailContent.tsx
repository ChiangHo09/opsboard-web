/**
 * @file VersionLogDetailContent.tsx
 * @description 版本日志详情内容组件，支持查看、编辑和创建功能。
 * @modification
 * - 移除未使用的错误状态相关变量和对象解构以通过 ESLint 检查。
 * - 编辑权限从 settings:version 改为细粒度 version_log:update。
 * - 修复 createMutation/handleCancel 中 URL 参数名为 versionLogId。
 */
'use client';

import {
    Alert,
    Box,
    Stack,
    Typography,
    type Theme,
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
import type { JSX } from 'react';
import React, { useEffect, useState, useCallback, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { versionLogApi, type VersionLog } from '@/api/versionLogApi';
import { useNotification } from '@/contexts/NotificationContext';
import { handleAsyncError } from '@/utils/errorHandler';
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

export interface VersionLogDetailContentProps {
    versionLogId: string;
    onClose?: () => void;
    embedMode?: boolean;
}

interface VersionLogFormData {
    version: string;
    buildDate: Dayjs | null;
    logContent: string;
}

interface DetailFieldProps {
    label: string;
    value: React.ReactNode;
    isEditing: boolean;
    isMultiline?: boolean;
    name?: keyof VersionLogFormData;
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

const VersionLogDetailContent = ({ versionLogId: id, onClose, embedMode = false }: VersionLogDetailContentProps): JSX.Element => {
    const theme = useTheme();
    const queryClient = useQueryClient();
    const showNotification = useNotification();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const isNew = id === 'new';

    const { hasPermission } = useAuth();
    const canEdit = hasPermission('version_log:update');

    const { data, isLoading, isError } = useQuery<VersionLog, Error>({
        queryKey: ['versionLog', id],
        queryFn: () => versionLogApi.fetchById(id),
        enabled: !!id && !isNew,
    });

    const [isEditing, setIsEditing] = useState(isNew);
    const { setUnsavedChanges } = useLayoutDispatch();
    const initializedRef = useRef(false);

    const { errors: formErrors, validate } = useFormValidation(
        { version: false, buildDate: false, logContent: false } as Record<string, boolean>
    );

    useEffect(() => {
        setUnsavedChanges(isEditing);
        return () => setUnsavedChanges(false);
    }, [isEditing, setUnsavedChanges]);

    const generateInitialFormData = useCallback((sourceData?: VersionLog): VersionLogFormData => {
        if (!sourceData) {
            return {
                version: 'Build ',
                buildDate: dayjs(),
                logContent: '',
            };
        }
        return {
            version: sourceData.version || '',
            buildDate: sourceData.buildDate ? dayjs(sourceData.buildDate) : null,
            logContent: sourceData.logContent || '',
        };
    }, []);

    const [formData, setFormData] = useState<VersionLogFormData | null>(() => {
        if (isNew) return generateInitialFormData();
        return null;
    });

    const updateMutation = useMutation({
        mutationFn: (updates: Partial<VersionLog>) => versionLogApi.updateById(id, updates),
        onSuccess: (_data, variables) => {
            showNotification('版本日志更新成功', 'success');
            if (data && variables) {
                const updatedCache = { ...data, ...variables } as VersionLog;
                queryClient.setQueryData(['versionLog', id], updatedCache);
            }
            void queryClient.invalidateQueries({ queryKey: ['versionLogs'] });
            setIsEditing(false);
        },
        onError: (err) => handleAsyncError(err, showNotification)
    });

    const createMutation = useMutation({
        mutationFn: (data: Partial<VersionLog>) => versionLogApi.create(data),
        onSuccess: () => {
            showNotification('版本日志创建成功', 'success');
            void queryClient.invalidateQueries({ queryKey: ['versionLogs'] });
            const params = new URLSearchParams(searchParams.toString());
            params.delete('versionLogId');
            router.replace(`${pathname}?${params.toString()}`, { scroll: false });
        },
        onError: (err) => handleAsyncError(err, showNotification)
    });

    useEffect(() => {
        if (data && !isNew && !initializedRef.current) {
            setFormData(generateInitialFormData(data));
            initializedRef.current = true;
        }
    }, [data, isNew, generateInitialFormData]);

    const handleFieldChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        setFormData(prev => prev ? { ...prev, [name]: value } : null);
    };

    const handleDateChange = (newValue: Dayjs | null) => {
        setFormData(prev => prev ? { ...prev, buildDate: newValue } : null);
    };

    const handleEditorChange = (content: string) => {
        setFormData(prev => prev ? { ...prev, logContent: content } : null);
    };

    const handleSave = () => {
        if (!formData) return;

        const trimmedContent = formData.logContent?.replace(/<[^>]+>/g, '').trim() || '';
        const isValid = validate({
            version: !formData.version,
            buildDate: !formData.buildDate,
            logContent: !trimmedContent,
        });

        if (!isValid) {
            showNotification('请检查必填项是否填写完整', 'error');
            return;
        }

        const payload: Partial<VersionLog> = {
            version: formData.version,
            buildDate: formData.buildDate ? formData.buildDate.format('YYYY-MM-DD') : undefined,
            logContent: formData.logContent,
        };

        if (isNew) {
            createMutation.mutate(payload);
        } else {
            updateMutation.mutate(payload);
        }
    };

    const handleCancel = () => {
        if (isNew) {
            const params = new URLSearchParams(searchParams.toString());
            params.delete('versionLogId');
            router.replace(`${pathname}?${params.toString()}`, { scroll: false });
            if (onClose) onClose();
        } else {
            setIsEditing(false);
            if (data) setFormData(generateInitialFormData(data));
        }
    };

    if (!isNew && isLoading) return <DetailLoading />;
    if (isError && !isNew) return <Box sx={{ p: 3 }}><Alert severity="error">加载失败</Alert></Box>;
    if (!formData) return <DetailLoading />;

    return (
        <Box sx={{ p: embedMode ? 0 : 5, display: 'flex', flexDirection: 'column', height: '100%' }}>
            {!embedMode && (
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3, flexShrink: 0 }}>
                    <Typography variant="h6" component="h2" sx={{ display: 'flex', alignItems: 'center', fontWeight: 500 }}>
                        {isNew ? "新建版本日志" : "版本详情"}
                        {isEditing && !isNew && (
                            <Chip label="编辑" size="small" color="primary" sx={{ ml: 1.5, height: 24, '& .MuiChip-label': { mt: '2px' } }} />
                        )}
                    </Typography>
                </Stack>
            )}

            <Box sx={{
                flexGrow: 1,
                display: 'flex',
                flexDirection: 'column',
                overflowY: 'auto',
                border: embedMode ? 'none' : `1px solid ${alpha(theme.palette.divider, 0.1)}`,
                borderRadius: embedMode ? 0 : '16px',
                p: 4,
                my: embedMode ? 0 : 2
            }}>
                <Grid container spacing={2} sx={{ mb: 3 }}>
                    <Grid item xs={12} md={6}>
                        <DetailField
                            label="版本号"
                            name="version"
                            value={formData.version}
                            isEditing={isEditing}
                            onChange={handleFieldChange}
                        />
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <Box>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                构建日期
                            </Typography>
                            {isEditing ? (
                                <DatePicker
                                    value={formData.buildDate}
                                    onChange={handleDateChange}
                                    format="YYYY/MM/DD"
                                    slotProps={{ textField: { size: 'small', fullWidth: true, error: formErrors.buildDate } }}
                                />
                            ) : (
                                <TextField
                                    fullWidth
                                    variant="outlined"
                                    size="small"
                                    value={formData.buildDate ? formData.buildDate.format('YYYY/MM/DD') : '-'}
                                    InputProps={{ readOnly: true }}
                                    sx={(theme) => getCommonTextFieldStyles(false, theme)}
                                />
                            )}
                        </Box>
                    </Grid>
                </Grid>

                <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', minHeight: 400 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                        变更内容
                    </Typography>
                    <RichTextEditor
                        content={formData.logContent}
                        onChange={handleEditorChange}
                        placeholder="请输入版本说明..."
                        minHeight="100%"
                        readOnly={!isEditing}
                        hideToolbar={!isEditing}
                        sx={isEditing ? {
                            border: `1px solid ${formErrors.logContent ? theme.palette.error.main : theme.palette.divider}`,
                            borderRadius: '8px',
                            overflow: 'hidden'
                        } : {}}
                    />
                </Box>
            </Box>

            {!embedMode && (
                <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
                    <Stack direction="row" spacing={2}>
                        {!isEditing ? (
                            canEdit && <CommonButton label="编辑" onClick={() => setIsEditing(true)} icon={<EditIcon />} />
                        ) : (
                            (isNew || canEdit) && (
                                <>
                                    <CommonButton variant="secondary" label="取消" onClick={handleCancel} icon={<CancelIcon />} />
                                    <CommonButton label="保存" onClick={handleSave} icon={<SaveIcon />} loading={updateMutation.isPending || createMutation.isPending} />
                                </>
                            )
                        )}
                    </Stack>
                </Box>
            )}
        </Box>
    );
};

export default VersionLogDetailContent;
