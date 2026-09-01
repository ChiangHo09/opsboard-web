/**
 * @file SysCodeDetailContent.tsx
 * @description 代码表管理详情内容组件，支持编辑和创建字典项。
 * @modification
 * - 移除未使用的 createFilterOptions 导入和 isTypesLoading 变量以通过 ESLint 检查。
 */
'use client';

import React, { useEffect, useState, type JSX, type ReactNode } from 'react';
import {
    Box, Stack, Typography, TextField, MenuItem, Select, FormControl,
    type Theme, alpha, useTheme, Grid, Chip, type ChipProps, Autocomplete
} from '@mui/material';
import CommonButton from '@/components/ui/CommonButton';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { sysCodeApi, type SysCodeRow } from '@/api/sysCodeApi';
import { useNotification } from '@/contexts/NotificationContext';
import { handleAsyncError } from '@/utils/errorHandler';
import { useLayoutDispatch } from '@/contexts/LayoutContext';
import DetailLoading from '@/components/ui/DetailLoading';
import { useAuth } from '@/hooks/useAuth';
import EditIcon from '@mui/icons-material/Edit';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';

export interface SysCodeDetailContentProps {
    sysCodeId: string;
    onClose?: () => void;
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

interface DetailFieldProps {
    label: string;
    value: ReactNode;
    isEditing: boolean;
    name?: string;
    isMultiline?: boolean;
    onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
}

const DetailField = ({ label, value, isEditing, isMultiline, name, onChange }: DetailFieldProps) => {
    const theme = useTheme();
    return (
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
                name={name}
                value={value || ''}
                onChange={onChange}
                InputProps={{ readOnly: !isEditing }}
                sx={getCommonTextFieldStyles(isEditing, theme)}
            />
        </Box>
    );
};

const SysCodeDetailContent = ({ sysCodeId, onClose }: SysCodeDetailContentProps): JSX.Element => {
    const isNew = sysCodeId === 'new';

    const { hasPermission } = useAuth();
    const canEdit = hasPermission('settings:syscode');

    const queryClient = useQueryClient();
    const showNotification = useNotification();
    const theme = useTheme();
    const { setUnsavedChanges } = useLayoutDispatch();

    const [isEditing, setIsEditing] = useState(isNew);

    const { data: initialData, isLoading, isError, error } = useQuery({
        queryKey: ['sysCode', sysCodeId],
        queryFn: () => sysCodeApi.fetchById(sysCodeId),
        enabled: !isNew
    });

    const [formData, setFormData] = useState<Partial<SysCodeRow>>({
        codeType: '',
        codeTypeName: '',
        codeLabel: '',
        codeValue: '',
        sort: 0,
        status: '0',
        remark: ''
    });

    const { data: sysStatusList = [], isLoading: isSysStatusLoading } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'sys_status'],
        queryFn: () => sysCodeApi.fetchByType('sys_status'),
    });

    const { data: distinctTypes = [] } = useQuery({
        queryKey: ['sysCodes', 'distinctTypes'],
        queryFn: () => sysCodeApi.fetchDistinctTypes(),
        enabled: isEditing
    });

    useEffect(() => {
        if (!isNew && initialData) {
            setFormData(initialData);
        }
    }, [isNew, initialData]);

    useEffect(() => {
        setUnsavedChanges(isEditing);
        return () => setUnsavedChanges(false);
    }, [isEditing, setUnsavedChanges]);

    const handleFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: name === 'sort' ? parseInt(value) || 0 : value }));
    };

    const handleSelectChange = (field: keyof SysCodeRow, value: string) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const handleTypeChange = async (newType: string) => {
        const found = distinctTypes.find(t => t.codeType === newType);
        const nextSortValue = await sysCodeApi.fetchMaxSort(newType) + 1;

        setFormData(prev => ({
            ...prev,
            codeType: newType,
            codeTypeName: found ? found.codeTypeName : prev.codeTypeName,
            sort: nextSortValue
        }));
    };

    const createMutation = useMutation({
        mutationFn: (data: Partial<SysCodeRow>) => sysCodeApi.create(data),
        onSuccess: () => {
            showNotification('代码项创建成功', 'success');
            queryClient.invalidateQueries({ queryKey: ['sysCodes'] });
            if (onClose) onClose();
        },
        onError: (err) => handleAsyncError(err, showNotification)
    });

    const updateMutation = useMutation({
        mutationFn: (data: Partial<SysCodeRow>) => sysCodeApi.updateById(sysCodeId, data),
        onSuccess: (res) => {
            showNotification('代码项更新成功', 'success');

            // [Optimization]: 手动将本地最新的 formData 注入缓存，确保切换到只读模式时内容已更新
            if (initialData && formData) {
                const updatedCacheData = {
                    ...initialData,
                    ...formData,
                    // 用后端返回的新版本号覆盖本地旧值，否则再次保存会误报数据被他人修改
                    version: res.version ?? initialData.version,
                } as SysCodeRow;
                queryClient.setQueryData(['sysCode', sysCodeId], updatedCacheData);
            }

            queryClient.invalidateQueries({ queryKey: ['sysCodes'] });
            setIsEditing(false);
        },
        onError: (err) => handleAsyncError(err, showNotification)
    });

    const handleSave = () => {
        if (!formData.codeType || !formData.codeLabel || !formData.codeValue) {
            showNotification('请填写必填字段 (代码类别/标签/键值)', 'warning');
            return;
        }
        if (isNew) {
            createMutation.mutate(formData);
        } else {
            updateMutation.mutate(formData);
        }
    };

    const handleCancel = () => {
        if (isNew) {
            if (onClose) onClose();
        } else {
            setIsEditing(false);
            if (initialData) setFormData(initialData);
        }
    };

    const isRefDataLoading = isSysStatusLoading;
    if (!isNew && (isLoading || isRefDataLoading || (!!initialData && !formData))) return <DetailLoading />;
    if (isRefDataLoading || !formData) return <DetailLoading />;

    if (isError && !isNew) {
        return (
            <Box p={3}>
                <Typography color="error">加载失败: {error?.message}</Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ p: 5, display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* 标题区域 */}
            <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3, flexShrink: 0 }}>
                <Typography variant="h5" sx={{ display: 'flex', alignItems: 'center', fontWeight: 500 }}>
                    {isNew ? '新建字典项' : '字典详情'}
                    {isEditing && !isNew && (
                        <Chip label="编辑" size="small" color="primary" sx={{ ml: 1.5, height: 24, '& .MuiChip-label': { mt: '-1px' } }} />
                    )}
                </Typography>
                {!isNew && (
                    <Chip
                        label={sysStatusList.find(s => s.codeValue === formData.status)?.codeLabel || (formData.status === '0' ? '启用' : '停用')}
                        size="small"
                        color={(() => {
                            const found = sysStatusList.find(s => s.codeValue === formData.status);
                            if (found?.listClass === 'danger') return 'error';
                            return (found?.listClass as ChipProps['color']) || (formData.status === '0' ? 'success' : 'default');
                        })()}
                        variant="outlined"
                        sx={{ fontWeight: 500, '& .MuiChip-label': { mt: '-1px' } }}
                    />
                )}
            </Stack>

            <Box sx={{
                flexGrow: 1,
                border: `1px solid ${alpha(theme.palette.divider, 0.1)}`,
                borderRadius: '16px',
                p: 4,
                my: 2,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                position: 'relative'
            }}>
                <Box sx={{ flexGrow: 1, overflowY: 'auto' }}>
                    <Grid container spacing={4}>
                        <Grid item xs={12} md={6}>
                            <Box>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>代码类别 (Code Type)*</Typography>
                                {isEditing ? (
                                    <Autocomplete
                                        freeSolo
                                        size="small"
                                        options={distinctTypes.map(t => t.codeType)}
                                        value={formData.codeType || ''}
                                        onChange={(_, newValue) => handleTypeChange(newValue || '')}
                                        onInputChange={(_, newInputValue) => {
                                            if (formData.codeType !== newInputValue) {
                                                setFormData(prev => ({ ...prev, codeType: newInputValue }));
                                            }
                                        }}
                                        renderInput={(params) => <TextField {...params} variant="outlined" placeholder="选择或输入新类别" />}
                                    />
                                ) : (
                                    <TextField fullWidth size="small" variant="outlined" value={formData.codeType} InputProps={{ readOnly: true }} sx={getCommonTextFieldStyles(false, theme)} />
                                )}
                            </Box>
                        </Grid>
                        <Grid item xs={12} md={6}>
                            <DetailField label="模块类别名称" name="codeTypeName" value={formData.codeTypeName} isEditing={isEditing} onChange={handleFormChange} />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <DetailField label="显示标签 (Code Label)*" name="codeLabel" value={formData.codeLabel} isEditing={isEditing} onChange={handleFormChange} />
                        </Grid>
                        <Grid item xs={12} md={6}>
                            <DetailField label="存储键值 (Code Value)*" name="codeValue" value={formData.codeValue} isEditing={isEditing} onChange={handleFormChange} />
                        </Grid>

                        <Grid item xs={12} md={6}>
                            <DetailField label="层级排序" name="sort" value={formData.sort} isEditing={isEditing} onChange={handleFormChange} />
                        </Grid>
                        <Grid item xs={12} md={6}>
                            <Box>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>状态</Typography>
                                {isEditing ? (
                                    <FormControl fullWidth size="small">
                                        <Select value={formData.status || '0'} onChange={(e) => handleSelectChange('status', e.target.value)}>
                                            {sysStatusList.map(st => (
                                                <MenuItem key={st.codeValue} value={st.codeValue}>{st.codeLabel}</MenuItem>
                                            ))}
                                        </Select>
                                    </FormControl>
                                ) : (
                                    <TextField
                                        fullWidth
                                        size="small"
                                        variant="outlined"
                                        value={sysStatusList.find(s => s.codeValue === formData.status)?.codeLabel || (formData.status === '0' ? '启用' : '停用')}
                                        InputProps={{ readOnly: true }}
                                        sx={getCommonTextFieldStyles(false, theme)}
                                    />
                                )}
                            </Box>
                        </Grid>

                        <Grid item xs={12}>
                            <DetailField label="备注说明" name="remark" value={formData.remark} isEditing={isEditing} isMultiline onChange={handleFormChange} />
                        </Grid>
                    </Grid>
                </Box>
            </Box>

            {/* 底部按钮区域 */}
            <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ mt: 4, flexShrink: 0 }}>
                {!isEditing ? (
                    canEdit && <CommonButton label="编辑" onClick={() => setIsEditing(true)} icon={<EditIcon />} />
                ) : (
                    (isNew || canEdit) && (
                        <>
                            <CommonButton variant="secondary" label="取消" onClick={handleCancel} icon={<CancelIcon />} disabled={createMutation.isPending || updateMutation.isPending} />
                            <CommonButton label="保存" onClick={handleSave} icon={<SaveIcon />} loading={createMutation.isPending || updateMutation.isPending} loadingText="保存中..." />
                        </>
                    )
                )}
            </Stack>
        </Box>
    );
};

export default SysCodeDetailContent;
