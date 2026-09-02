/**
 * @file RoleDetailContent.tsx
 * @description 角色详情与创建组件，复用应用中公用的详情页布局规范。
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
    type SxProps
} from '@mui/material';
import CommonButton from '@/components/ui/CommonButton';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import type { JSX, ReactNode } from 'react';
import React, { useEffect, useState, useCallback } from "react";
import { permissionApi } from '@/api/permission';
import { useNotification } from '@/contexts/NotificationContext';
import { useLayoutDispatch } from '@/contexts/LayoutContext';

export interface RoleDetailContentProps {
    roleId?: string; // 如果为空或者是 'new' 则为创建模式
    onSuccess?: () => void;
    onClose: () => void;
}

interface RoleFormData {
    name: string;
    code: string;
}

interface DetailFieldProps {
    label: string;
    value: ReactNode;
    isEditing: boolean;
    name?: keyof RoleFormData;
    onChange?: (_event: React.ChangeEvent<HTMLInputElement>) => void;
    helperText?: string;
    sx?: SxProps<Theme>;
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

const DetailField = ({ label, value, isEditing, name, onChange, helperText, sx }: DetailFieldProps) => {
    const theme = useTheme();
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', ...sx }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                {label}
            </Typography>
            <TextField
                fullWidth
                variant="outlined"
                size="small"
                name={isEditing ? name : undefined}
                value={value}
                onChange={onChange}
                InputProps={{ readOnly: !isEditing }}
                sx={getCommonTextFieldStyles(isEditing, theme)}
                helperText={isEditing ? helperText : undefined}
            />
        </Box>
    );
};

const RoleDetailContent = ({ roleId, onSuccess, onClose }: RoleDetailContentProps): JSX.Element => {
    const theme = useTheme();
    const showNotification = useNotification();
    const { setUnsavedChanges, setIsModalOpen, setModalConfig } = useLayoutDispatch();

    const isNew = !roleId || roleId === 'new';

    // 当前业务中其实只需要处理新建角色，为了组件的完整性采用统一逻辑设计
    // 强制是新增/编辑状态
    const [isEditing, setIsEditing] = useState(isNew);
    const [isSaving, setIsSaving] = useState(false);

    const [formData, setFormData] = useState<RoleFormData>({
        name: '',
        code: ''
    });

    const hasChanges = isNew && (formData.name.trim() !== '' || formData.code.trim() !== '');

    // 同步到 LayoutContext 供未保存拦截
    useEffect(() => {
        setUnsavedChanges(hasChanges);
        return () => setUnsavedChanges(false);
    }, [hasChanges, setUnsavedChanges]);

    const handleFieldChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: name === 'code' ? value.toUpperCase() : value
        }));
    }, []);

    const handleSave = async () => {
        if (!formData.name.trim() || !formData.code.trim()) {
            showNotification('请填写完整的角色信息', 'warning');
            return;
        }

        setIsSaving(true);
        try {
            if (isNew) {
                await permissionApi.createRole(formData);
                showNotification('角色创建成功', 'success');
            } else {
                // 如果后续有更新角色名称的 API 在这里补充
                // await permissionApi.updateRole(roleId, formData);
                showNotification('角色更新暂不支持', 'warning');
                return;
            }

            setUnsavedChanges(false);

            if (onSuccess) {
                onSuccess();
            }

            // 关闭全局 Modal
            setIsModalOpen(false);
            setModalConfig({ content: null, onClose: null });
        } catch (error) {
            const message = error instanceof Error ? error.message : '保存失败';
            showNotification(message, 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleCancel = useCallback(() => {
        if (isNew) {
            onClose();
        } else {
            setIsEditing(false);
            // reset form data
        }
    }, [isNew, onClose]);

    return (
        <Box sx={{ p: 5, display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Header */}
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3, flexShrink: 0 }}>
                <Typography variant="h6" component="h2" sx={{ display: 'flex', alignItems: 'center', fontWeight: 500 }}>
                    {isNew ? '添加系统角色' : '角色详情'}
                </Typography>
            </Stack>

            {/* Form Content wrapped in unified Card */}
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
                {isNew && (
                    <Alert severity="info" sx={{ mb: 3, borderRadius: '12px' }}>
                        新建的角色默认没有任何权限，您可以在创建成功后于角色列表中选中该角色，并在右侧权限树为其分配相应菜单与操作权限。
                    </Alert>
                )}

                <Grid container spacing={4} sx={{ mb: 3 }}>
                    <Grid item xs={12}>
                        <DetailField
                            label="角色名称"
                            name="name"
                            value={formData.name}
                            isEditing={isEditing}
                            onChange={handleFieldChange}
                        />
                    </Grid>
                    <Grid item xs={12}>
                        <DetailField
                            label="角色编码"
                            name="code"
                            value={formData.code}
                            isEditing={isEditing}
                            onChange={handleFieldChange}
                            helperText="建议使用大写英文字母和下划线，例如：PLATFORM_OPERATOR"
                        />
                    </Grid>
                </Grid>

            </Box>

            <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ mt: 2, flexShrink: 0 }}>
                {isEditing ? (
                    <>
                        <CommonButton variant="secondary" label="取消" onClick={handleCancel} icon={<CancelIcon />} disabled={isSaving} />
                        <CommonButton label="保存" onClick={handleSave} icon={<SaveIcon />} loading={isSaving} loadingText="保存中..." />
                    </>
                ) : null}
            </Stack>
        </Box>
    );
};

export default RoleDetailContent;
