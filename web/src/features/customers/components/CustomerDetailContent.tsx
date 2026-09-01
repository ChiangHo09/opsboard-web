/**
 * @file CustomerDetailContent.tsx
 * @description 客户详情内容组件，支持查看、编辑和创建功能，使用行政区划代码 (regionCode) 进行关联。
 * @modification
 * - [Refactor]: 迁移关联逻辑，全面使用 regionCode 代替 regionId。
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

    type Theme,
    type SxProps,
    Chip
} from '@mui/material';
import CommonButton from '@/components/ui/CommonButton';
import EditIcon from '@mui/icons-material/Edit';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import type { ReactNode } from 'react';
import React, { useEffect, useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { customersApi, type CustomerDetail, type Region } from '@/api/customersApi';
import { useNotification } from '@/contexts/NotificationContext';
import { handleAsyncError } from '@/utils/errorHandler';
import DetailLoading from '@/components/ui/DetailLoading';
import { useLayoutDispatch } from '@/contexts/LayoutContext';
import { useFormValidation } from '@/hooks/useFormValidation';
import { useAuth } from '@/hooks/useAuth';
import RegionCascader from '@/components/ui/RegionCascader';

export interface CustomerDetailContentProps {
    customerId: string;
    onClose?: () => void;
}

interface CustomerFormData {
    customerName: string;
    contactPerson: string;
    contactPhone: string;
    note: string;
    regionName: string;
    regionCode: string;
    version?: number;
}

interface DetailFieldProps {
    label: string;
    value: ReactNode;
    isEditing: boolean;
    isMultiline?: boolean;
    name?: keyof CustomerFormData;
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
                {isEditing && required && <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>}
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
                        '& .MuiInputBase-root': {
                            height: '100%',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'stretch'
                        },
                        '& .MuiInputBase-input': {
                            height: '100% !important',
                            overflow: 'auto !important'
                        }
                    })
                }}
            />
        </Box>
    );
};

const CustomerDetailContent: React.FC<CustomerDetailContentProps> = ({ customerId: id, onClose }) => {
    const theme = useTheme();
    const queryClient = useQueryClient();
    const showNotification = useNotification();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const isNew = id === 'new';

    const { hasPermission } = useAuth();
    const canEdit = hasPermission('customer:update');

    const { data, isLoading, isError, error } = useQuery<CustomerDetail, Error>({
        queryKey: ['customer', id],
        queryFn: () => customersApi.fetchById(id),
        enabled: !isNew && !!id,
    });

    const { data: regions = [], isLoading: isRegionsLoading } = useQuery<Region[]>({
        queryKey: ['regions'],
        queryFn: customersApi.fetchRegions,
    });

    const [isEditing, setIsEditing] = useState(isNew);
    const [provinceId, setProvinceId] = useState<string>('');
    const [cityId, setCityId] = useState<string>('');
    const [districtId, setDistrictId] = useState<string>('');
    const { setUnsavedChanges } = useLayoutDispatch();

    // 必填项校验 hook
    const { errors: formErrors, shakeKey, validate, clearError } = useFormValidation(
        { customerName: false, regionId: false } as Record<string, boolean>
    );

    useEffect(() => {
        setUnsavedChanges(isEditing);
        return () => setUnsavedChanges(false);
    }, [isEditing, setUnsavedChanges]);

    const generateInitialFormData = useCallback((sourceData?: CustomerDetail): CustomerFormData => {
        if (!sourceData) {
            return {
                customerName: '',
                contactPerson: '',
                contactPhone: '',
                note: '',
                regionName: '',
                regionCode: '',
                version: undefined,
            };
        }
        return {
            customerName: sourceData.customerName,
            contactPerson: sourceData.contactPerson,
            contactPhone: sourceData.contactPhone,
            note: sourceData.note,
            regionName: sourceData.regionName,
            regionCode: sourceData.regionCode,
            version: sourceData.version,
        };
    }, []);

    const [formData, setFormData] = useState<CustomerFormData | null>(() => {
        if (isNew) {
            return generateInitialFormData();
        }
        return null;
    });

    // 为级联选择器初始化省市区 ID (基于 regionCode)
    useEffect(() => {
        if (formData?.regionCode && regions.length > 0) {
            const current = regions.find(r => r.regionCode === formData.regionCode);
            if (current) {
                if (current.regionLevel === 1) {
                    setProvinceId(current.regionCode);
                    setCityId('');
                    setDistrictId('');
                } else if (current.regionLevel === 2) {
                    setProvinceId(current.parentCode || '');
                    setCityId(current.regionCode);
                    setDistrictId('');
                } else if (current.regionLevel === 3) {
                    const parent = regions.find(r => r.regionCode === current.parentCode);
                    setDistrictId(current.regionCode);
                    setCityId(current.parentCode || '');
                    if (parent) {
                        setProvinceId(parent.parentCode || '');
                    }
                }
            }
        }
    }, [formData?.regionCode, regions]);

    const updateMutation = useMutation({
        mutationFn: (updates: Partial<CustomerDetail>) => customersApi.updateById(id, updates),
        onSuccess: (res, variables) => {
            showNotification('客户信息修改成功', 'success');

            if (data && variables) {
                const newRegionCode = (variables as Record<string, unknown>).regionCode as string | undefined;
                const matchedRegion = newRegionCode ? regions.find(r => r.regionCode === newRegionCode) : undefined;
                const updatedCache = {
                    ...data,
                    ...variables,
                    regionName: matchedRegion?.regionName || data.regionName,
                    // 用后端返回的新版本号覆盖本地旧值，否则再次保存会误报数据被他人修改
                    version: res.version ?? data.version,
                } as CustomerDetail;
                queryClient.setQueryData(['customer', id], updatedCache);
            }

            void queryClient.invalidateQueries({ queryKey: ['customers'] });
            setIsEditing(false);
        },
        onError: (err) => {
            handleAsyncError(err, showNotification);
        }
    });

    const createMutation = useMutation({
        mutationFn: (data: Partial<CustomerDetail>) => customersApi.create(data),
        onSuccess: () => {
            showNotification('客户添加成功', 'success');
            void queryClient.invalidateQueries({ queryKey: ['customers'] });
            const params = new URLSearchParams(searchParams.toString());
            params.delete('customerId');
            router.replace(`${pathname}?${params.toString()}`, { scroll: false });
        },
        onError: (err) => {
            handleAsyncError(err, showNotification);
        }
    });

    useEffect(() => {
        if (data && !isNew) {
            setFormData(generateInitialFormData(data));
        }
    }, [data, isNew, generateInitialFormData]);

    const handleFormChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        setFormData(prev => prev ? { ...prev, [name]: value } : null);
        if (name === 'customerName') clearError('customerName');
    };

    const handleSave = () => {
        if (!formData) return;

        // 前端必填项校验
        const hasSubRegions = (pCode: string) => pCode && regions.some(r => r.parentCode === pCode);
        const isRegionIncomplete = !!(!formData.regionCode ||
            (provinceId && hasSubRegions(provinceId) && !cityId));

        const isValid = validate({
            customerName: !formData.customerName?.trim(),
            regionId: isRegionIncomplete, // 校验 key 保持为 regionId 以对齐 formErrors 初始化
        });

        if (!isValid) {
            showNotification('请检查必填项是否填写完整', 'error');
            return;
        }

        const payload: Record<string, unknown> = {
            customerName: formData.customerName,
            regionCode: formData.regionCode,
            contactPerson: formData.contactPerson,
            contactPhone: formData.contactPhone,
            note: formData.note,
            version: formData.version,
        };

        if (isNew) {
            createMutation.mutate(payload as unknown as Partial<CustomerDetail>);
        } else {
            updateMutation.mutate(payload as unknown as Partial<CustomerDetail>);
        }
    };

    const handleCancel = () => {
        if (isNew) {
            const params = new URLSearchParams(searchParams.toString());
            params.delete('customerId');
            router.replace(`${pathname}?${params.toString()}`, { scroll: false });
            if (onClose) onClose();
        } else {
            setIsEditing(false);
            // [修复]: 取消编辑时，将表单数据重置为原始数据
            if (data) {
                setFormData(generateInitialFormData(data));
            }
        }
    };

    const isDataNotReady = !isNew && (isLoading || isRegionsLoading || (!!data && !formData));
    const isFormNotReady = isNew && (isRegionsLoading || !formData);

    if (isDataNotReady || isFormNotReady) {
        return <DetailLoading />;
    }

    if (isError && !isNew) {
        const errorMessage = error instanceof Error ? error.message : '加载失败，请稍后重试';
        return <Box sx={{ p: 3, height: '100%' }}><Alert severity="error">加载客户详情失败: {errorMessage}</Alert></Box>;
    }

    if (!isNew && !data) {
        return <Box sx={{ p: 3, height: '100%' }}><Alert severity="info">未找到客户数据。</Alert></Box>;
    }

    if (!formData) {
        return <DetailLoading />;
    }

    return (
        <Box sx={{ p: 5, display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3, flexShrink: 0 }}>
                <Typography variant="h6" component="h2" sx={{ display: 'flex', alignItems: 'center', fontWeight: 500 }}>
                    {isNew ? "添加客户" : "客户详情"}
                    {isEditing && !isNew && (
                        <Chip label="编辑" size="small" color="primary" sx={{ ml: 1.5, height: 24, '& .MuiChip-label': { mt: '2px' } }} />
                    )}
                </Typography>
            </Stack>

            <Box sx={{
                flexGrow: 1,
                display: 'flex',
                flexDirection: 'column',
                overflowY: 'auto',
                overflowX: 'hidden',
                border: `1px solid ${alpha(theme.palette.divider, 0.1)}`,
                borderRadius: '16px',
                p: 4,
                my: 2
            }}>
                <Grid container spacing={2} sx={{ flexShrink: 0, mb: 3 }}>
                    <Grid item xs={12} md={6}>
                        <DetailField
                            label="客户名称"
                            value={formData.customerName}
                            isEditing={isEditing}
                            name="customerName"
                            onChange={handleFormChange}
                            required
                            error={formErrors.customerName}
                            shakeKey={shakeKey}
                        />
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <Box>
                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                地区
                                {isEditing && <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>}
                            </Typography>
                            {isEditing ? (
                                <RegionCascader
                                    regions={regions}
                                    provinceId={provinceId}
                                    cityId={cityId}
                                    districtId={districtId}
                                    error={!!formErrors.regionId}
                                    shakeKey={shakeKey}
                                    onChange={(ids: { provinceId: string; cityId: string; districtId: string; regionId: string }) => {
                                        setProvinceId(ids.provinceId);
                                        setCityId(ids.cityId);
                                        setDistrictId(ids.districtId);
                                        setFormData(prev => prev ? { ...prev, regionCode: ids.regionId } : null);
                                        clearError('regionId');
                                    }}
                                />
                            ) : (
                                <TextField
                                    fullWidth
                                    variant="outlined"
                                    size="small"
                                    value={formData.regionName ? `${formData.regionName} (${formData.regionCode})` : '-'}
                                    InputProps={{ readOnly: true }}
                                    sx={getCommonTextFieldStyles(false, theme)}
                                />
                            )}
                        </Box>
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <DetailField
                            label="联系人"
                            value={formData.contactPerson}
                            isEditing={isEditing}
                            name="contactPerson"
                            onChange={handleFormChange}
                        />
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <DetailField
                            label="联系电话"
                            value={formData.contactPhone}
                            isEditing={isEditing}
                            name="contactPhone"
                            onChange={handleFormChange}
                        />
                    </Grid>
                </Grid>

                <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                    <DetailField
                        label="备注"
                        value={formData.note}
                        isEditing={isEditing}
                        isMultiline={true}
                        name="note"
                        onChange={handleFormChange}
                        sx={{ flexGrow: 1 }}
                    />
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

export default CustomerDetailContent;
