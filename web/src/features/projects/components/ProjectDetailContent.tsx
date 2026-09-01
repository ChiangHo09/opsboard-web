/**
 * @file ProjectDetailContent.tsx
 * @description 项目详情内容组件。
 * @modification
 * - [UI]: 移除详情页左上角的 AutoAwesomeIcon 图标，使界面更加简洁。
 */
'use client';

import {
    Alert,
    Box,
    Stack,
    Typography,
    TextField,
    Grid,
    alpha,
    useTheme,
    MenuItem,
    Select,
    FormControl,
    type Theme,
    type SxProps,
    Chip
} from '@mui/material';
import CommonButton from '@/components/ui/CommonButton';
import EditIcon from '@mui/icons-material/Edit';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import type { JSX, ReactNode } from 'react';
import React, { useEffect, useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { projectsApi, type ProjectDetail } from '@/api/projectsApi';
import { customersApi, type CustomerRow } from '@/api/customersApi';
import { sysCodeApi, type SysCodeRow } from '@/api/sysCodeApi';
import { useNotification } from '@/contexts/NotificationContext';
import { handleAsyncError } from '@/utils/errorHandler';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import DetailLoading from '@/components/ui/DetailLoading';
import { useLayoutDispatch } from '@/contexts/LayoutContext';
import { useFormValidation } from '@/hooks/useFormValidation';
import { useAuth } from '@/hooks/useAuth';

export interface ProjectDetailContentProps {
    projectId: string;
    onClose?: () => void;
}

interface ProjectFormData {
    projectName: string;
    customerId: string;
    customerName: string;
    deploymentType: string;
    description: string;
    version?: number;
}

interface DetailFieldProps {
    label: string;
    value: ReactNode;
    isEditing: boolean;
    isMultiline?: boolean;
    name?: keyof ProjectFormData;
    onChange?: (_event: React.ChangeEvent<HTMLInputElement>) => void;
    sx?: SxProps<Theme>;
    required?: boolean;
    error?: boolean;
    shakeKey?: number;
}

const getCommonTextFieldStyles = (isEditing: boolean, theme: Theme): SxProps<Theme> => ({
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

const DetailField = ({ label, value, isEditing, isMultiline = false, name, onChange, sx, required, error, shakeKey }: DetailFieldProps) => {
    const theme = useTheme();
    return (
        <Box sx={{
            display: 'flex',
            flexDirection: 'column',
            ...sx,
            ...(error && {
                animation: `shake-${shakeKey} 0.4s 1 linear`,
                [`@keyframes shake-${shakeKey}`]: {
                    '0%': { transform: 'translate(3px, 0)' }, '25%': { transform: 'translate(-3px, 0)' },
                    '50%': { transform: 'translate(3px, 0)' }, '75%': { transform: 'translate(-3px, 0)' },
                    '100%': { transform: 'translate(0, 0)' },
                }
            })
        }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                {label}
                {isEditing && required && <span style={{ color: '#d32f2f', marginLeft: '4px' }}>*</span>}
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
                error={isEditing && error}
                InputProps={{ readOnly: !isEditing }}
                sx={{
                    ...getCommonTextFieldStyles(isEditing, theme),
                    ...(isEditing && error && {
                        '& .MuiOutlinedInput-root': {
                            '& fieldset': { borderColor: theme.palette.error.main },
                        }
                    }),
                    ...(isMultiline && {
                        flexGrow: 1,
                        '& .MuiInputBase-root': { height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' },
                        '& .MuiInputBase-input': { height: '100% !important', overflow: 'auto !important' }
                    })
                }}
            />
        </Box>
    );
};

const ProjectDetailContent = ({ projectId, onClose }: ProjectDetailContentProps): JSX.Element => {
    const theme = useTheme();
    const queryClient = useQueryClient();
    const showNotification = useNotification();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const isNew = projectId === 'new';

    const { hasPermission } = useAuth();
    const canEdit = hasPermission('project:update');

    const { data, isLoading, isError, error } = useQuery<ProjectDetail, Error>({
        queryKey: ['project', projectId],
        queryFn: () => projectsApi.fetchById(projectId),
        enabled: !!projectId && !isNew,
    });

    const { data: customers = [], isLoading: isCustomersLoading } = useQuery<CustomerRow[]>({
        queryKey: ['customers', 'all'],
        queryFn: async () => {
            const res = await customersApi.fetchAll(1, 1000);
            return res.data;
        },
        staleTime: 1000 * 60 * 5,
    });

    const { data: projectDeploymentTypes = [] as SysCodeRow[], isLoading: isProjectDeploymentTypesLoading } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'project_deployment_type'],
        queryFn: () => sysCodeApi.fetchByType('project_deployment_type'),
        staleTime: 1000 * 60 * 15,
    });

    const [isEditing, setIsEditing] = useState(isNew);
    const { setUnsavedChanges } = useLayoutDispatch();

    const { errors: formErrors, validate, clearError, resetErrors, shakeKey } = useFormValidation({
        projectName: false,
        customerId: false,
        deploymentType: false,
    } as Record<string, boolean>);

    useEffect(() => {
        setUnsavedChanges(isEditing);
        return () => setUnsavedChanges(false);
    }, [isEditing, setUnsavedChanges]);

    const generateInitialFormData = useCallback((sourceData?: ProjectDetail): ProjectFormData => {
        if (!sourceData) {
            return {
                projectName: '',
                customerId: '',
                customerName: '',
                deploymentType: projectDeploymentTypes.length > 0 ? projectDeploymentTypes[0].codeValue : 'network',
                description: '',
                version: undefined,
            };
        }
        return {
            projectName: sourceData.projectName,
            customerId: String(sourceData.customerId),
            customerName: sourceData.customerName,
            deploymentType: sourceData.deploymentType,
            description: sourceData.description,
            version: sourceData.version,
        };
    }, [projectDeploymentTypes]);

    const [formData, setFormData] = useState<ProjectFormData | null>(() => {
        if (isNew) return generateInitialFormData();
        return null;
    });

    useEffect(() => {
        if (data && !isNew) {
            setFormData(generateInitialFormData(data));
        }
    }, [data, isNew, generateInitialFormData]);

    useEffect(() => {
        if (isNew && projectDeploymentTypes.length > 0) {
            setFormData(prev => {
                if (prev && !prev.deploymentType) {
                    return { ...prev, deploymentType: projectDeploymentTypes[0].codeValue };
                }
                return prev;
            });
        }
    }, [isNew, projectDeploymentTypes]);

    const handleFormChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        setFormData(prev => prev ? { ...prev, [name]: value } : null);
        if (name in formErrors) {
            clearError(name as keyof typeof formErrors);
        }
    };

    const updateMutation = useMutation({
        mutationFn: (updates: Partial<ProjectDetail>) => projectsApi.updateById(projectId, updates),
        onSuccess: (res, variables) => {
            showNotification('项目信息修改成功', 'success');

            if (data && variables) {
                const newCustomerId = (variables as Record<string, unknown>).customerId;
                const matchedCustomer = newCustomerId
                    ? customers.find(c => String(c.id) === String(newCustomerId))
                    : undefined;
                const updatedCache = {
                    ...data,
                    ...variables,
                    customerName: matchedCustomer?.customerName || data.customerName,
                    // 用后端返回的新版本号覆盖本地旧值，否则再次保存会误报数据被他人修改
                    version: res.version ?? data.version,
                } as ProjectDetail;
                queryClient.setQueryData(['project', projectId], updatedCache);
            }

            void queryClient.invalidateQueries({ queryKey: ['projects'] });
            setIsEditing(false);
        },
        onError: (err) => handleAsyncError(err, showNotification)
    });

    const createMutation = useMutation({
        mutationFn: (data: Partial<ProjectDetail>) => projectsApi.create(data),
        onSuccess: () => {
            showNotification('项目添加成功', 'success');
            void queryClient.invalidateQueries({ queryKey: ['projects'] });
            const params = new URLSearchParams(searchParams.toString());
            params.delete('projectId');
            router.replace(`${pathname}?${params.toString()}`, { scroll: false });
        },
        onError: (err) => handleAsyncError(err, showNotification)
    });

    const handleSave = () => {
        if (!formData) return;

        const isValid = validate({
            projectName: !formData.projectName?.trim(),
            customerId: !formData.customerId,
            deploymentType: !formData.deploymentType,
        });

        if (!isValid) {
            showNotification('请检查必填项是否填写完整', 'error');
            return;
        }

        const payload: Partial<ProjectDetail> = {
            projectName: formData.projectName,
            customerId: formData.customerId,
            deploymentType: formData.deploymentType,
            description: formData.description,
            version: formData.version,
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
            params.delete('projectId');
            router.replace(`${pathname}?${params.toString()}`, { scroll: false });
            if (onClose) onClose();
        } else {
            setIsEditing(false);
            resetErrors();
            if (data) setFormData(generateInitialFormData(data));
        }
    };

    const isRefDataLoading = isCustomersLoading || isProjectDeploymentTypesLoading;
    if (!isNew && (isLoading || isRefDataLoading || (!!data && !formData))) return <DetailLoading />;
    if (isError && !isNew) return <Box sx={{ p: 3 }}><Alert severity="error">加载失败: {error.message}</Alert></Box>;
    if (isRefDataLoading || !formData) return <DetailLoading />;

    return (
        <Box sx={{ p: 5, display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3, flexShrink: 0 }}>
                <Typography variant="h6" component="h2" sx={{ display: 'flex', alignItems: 'center', fontWeight: 500 }}>
                    {isNew ? "添加项目" : "项目详情"}
                    {isEditing && !isNew && (
                        <Chip label="编辑" size="small" color="primary" sx={{ ml: 1.5, height: 24, '& .MuiChip-label': { mt: '2px' } }} />
                    )}
                </Typography>
            </Stack>

            <Box sx={{
                flexGrow: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto', overflowX: 'hidden',
                border: `1px solid ${alpha(theme.palette.divider, 0.1)}`,
                borderRadius: '16px', p: 4, my: 2
            }}>
                <Grid container spacing={2} sx={{ flexShrink: 0, mb: 3 }}>
                    <Grid item xs={12} md={6}>
                        <DetailField
                            label="项目名称"
                            value={formData.projectName}
                            isEditing={isEditing}
                            name="projectName"
                            onChange={handleFormChange}
                            required
                            error={formErrors.projectName}
                            shakeKey={shakeKey}
                        />
                    </Grid>
                    <Grid item xs={12} md={4}>
                        <Box sx={formErrors.customerId ? {
                            animation: `shake-${shakeKey} 0.4s 1 linear`,
                            [`@keyframes shake-${shakeKey}`]: {
                                '0%': { transform: 'translate(3px, 0)' }, '25%': { transform: 'translate(-3px, 0)' },
                                '50%': { transform: 'translate(3px, 0)' }, '75%': { transform: 'translate(-3px, 0)' },
                                '100%': { transform: 'translate(0, 0)' },
                            }
                        } : {}}>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                所属客户
                                {isEditing && <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>}
                            </Typography>
                            {isEditing ? (
                                <SearchableSelect<CustomerRow>
                                    label=""
                                    value={formData.customerId ? { id: formData.customerId, customerName: formData.customerName } as CustomerRow : null}
                                    onChange={(newValue) => {
                                        setFormData(prev => prev ? { ...prev, customerId: newValue?.id || '', customerName: newValue?.customerName || '' } : null);
                                        clearError('customerId');
                                    }}
                                    options={customers}
                                    loading={isCustomersLoading}
                                    getOptionLabel={(option) => option.customerName}
                                    isOptionEqualToValue={(option, value) => option.id === value.id}
                                    error={formErrors.customerId}
                                />
                            ) : (
                                <TextField fullWidth variant="outlined" size="small" value={formData.customerName} InputProps={{ readOnly: true }} sx={getCommonTextFieldStyles(false, theme)} />
                            )}
                        </Box>
                    </Grid>
                    <Grid item xs={12} md={2}>
                        <Box sx={formErrors.deploymentType ? {
                            animation: `shake-${shakeKey} 0.4s 1 linear`,
                            [`@keyframes shake-${shakeKey}`]: {
                                '0%': { transform: 'translate(3px, 0)' }, '25%': { transform: 'translate(-3px, 0)' },
                                '50%': { transform: 'translate(3px, 0)' }, '75%': { transform: 'translate(-3px, 0)' },
                                '100%': { transform: 'translate(0, 0)' },
                            }
                        } : {}}>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                部署类型
                                {isEditing && <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>}
                            </Typography>
                            {isEditing ? (
                                <FormControl fullWidth size="small" error={formErrors.deploymentType}>
                                    <Select
                                        value={formData.deploymentType}
                                        onChange={(e) => {
                                            setFormData(prev => prev ? { ...prev, deploymentType: e.target.value as string } : null);
                                            clearError('deploymentType');
                                        }}
                                        sx={formErrors.deploymentType ? { '& .MuiOutlinedInput-notchedOutline': { borderColor: theme.palette.error.main } } : {}}
                                    >
                                        {projectDeploymentTypes.map(status => (
                                            <MenuItem key={status.codeValue} value={status.codeValue}>{status.codeLabel}</MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            ) : (
                                <TextField
                                    fullWidth
                                    variant="outlined"
                                    size="small"
                                    value={projectDeploymentTypes.find(s => s.codeValue === formData.deploymentType)?.codeLabel || (formData.deploymentType === 'network' ? '网络版' : '单机版')}
                                    InputProps={{ readOnly: true }}
                                    sx={getCommonTextFieldStyles(false, theme)}
                                />
                            )}
                        </Box>
                    </Grid>
                </Grid>
                <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                    <DetailField label="项目描述" value={formData.description} isEditing={isEditing} isMultiline={true} name="description" onChange={handleFormChange} sx={{ flexGrow: 1 }} />
                </Box>
            </Box>

            <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ mt: 2, flexShrink: 0 }}>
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
    );
};

export default ProjectDetailContent;
