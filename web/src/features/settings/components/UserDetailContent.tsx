/**
 * @file src/features/settings/components/UserDetailContent.tsx
 * @description 用户新建/编辑详情内容组件，支持只读查看和编辑模式切换，包含动效。
 * @modification
 *   - [Fix]: 修复 createUser 调用逻辑，确保密码字段正确传递。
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
    type SelectChangeEvent,
    FormControl,
    type Theme,
    Chip,
    Collapse
} from '@mui/material';
import CommonButton from '@/components/ui/CommonButton';
import EditIcon from '@mui/icons-material/Edit';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import type { JSX, ReactNode } from 'react';
import React, { useEffect, useState } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { createUser, updateUser, fetchUserById, getMe, updateMe } from '@/api/user';
import type { User } from '@/types/user';
import { useNotification } from '@/contexts/NotificationContext';
import { permissionApi } from '@/api/permission';
import { handleAsyncError } from '@/utils/errorHandler';
import DetailLoading from '@/components/ui/DetailLoading';
import { useAuth } from '@/hooks/useAuth';
import { useLayoutDispatch } from '@/contexts/LayoutContext'; // [New]
import { useFormValidation } from '@/hooks/useFormValidation';
import { useMemo } from 'react';

export interface UserDetailContentProps {
    userId: string; // 'new' or UUID
    onClose: () => void;
}

interface UserFormData {
    username: string;
    nickname: string;
    role: string;
    oldPassword?: string;
    password?: string;
    confirmPassword?: string;
    updatedAt?: string;
}

interface DetailFieldProps {
    label: string;
    value: ReactNode;
    isEditing: boolean;
    name?: keyof UserFormData;
    type?: string;
    onChange?: (event: React.ChangeEvent<HTMLInputElement>) => void;
    disabled?: boolean;
    required?: boolean; // [New]
    error?: boolean;    // [New]
    shakeKey?: number;  // [New]
}

const getCommonTextFieldStyles = (isEditing: boolean, theme: Theme, error: boolean = false, shakeKey: number = 0) => ({
    transition: theme.transitions.create(['background-color', 'border-color'], {
        duration: theme.transitions.duration.short,
    }),
    ...(error && isEditing && {
        animation: `shake-${shakeKey} 0.4s 1 linear, error-blink 1s infinite alternate ease-in-out`,
        '@keyframes shake-0': {
            '0%, 100%': { transform: 'translateX(0)' },
            '25%': { transform: 'translateX(-4px)' },
            '75%': { transform: 'translateX(4px)' },
        },
        '@keyframes shake-1': {
            '0%, 100%': { transform: 'translateX(0)' },
            '25%': { transform: 'translateX(4px)' },
            '75%': { transform: 'translateX(-4px)' },
        },
        '@keyframes error-blink': {
            '0%': {
                backgroundColor: alpha(theme.palette.error.main, 0.05),
                boxShadow: `0 0 0 1px ${theme.palette.error.main}`,
            },
            '100%': {
                backgroundColor: alpha(theme.palette.error.main, 0.15),
                boxShadow: `0 0 0 3px ${alpha(theme.palette.error.main, 0.3)}`,
            }
        },
        '& .MuiOutlinedInput-notchedOutline': {
            borderColor: theme.palette.error.main,
            borderWidth: '2px',
        },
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
    // [Fix]: 确保在只读或禁用状态下文字颜色一致
    '& .MuiInputBase-input.Mui-disabled, & .MuiInputBase-input[readonly]': {
        color: theme.palette.text.primary,
        WebkitTextFillColor: theme.palette.text.primary,
    },
});

const DetailField = ({
    label,
    value,
    isEditing,
    name,
    type = "text",
    onChange,
    disabled = false,
    required = false,
    error = false,
    shakeKey = 0
}: DetailFieldProps) => {
    const theme = useTheme();

    return (
        <Box sx={{
            display: 'flex',
            flexDirection: 'column',
            ...(error && isEditing && {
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
                {required && isEditing && <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>}
            </Typography>
            <TextField
                fullWidth
                variant="outlined"
                size="small"
                name={name}
                type={isEditing ? type : "text"} // 非编辑模式下不使用原生的 password type 以便正确渲染占位符
                value={!isEditing && type === 'password' ? '********' : (value || '')}
                onChange={onChange}
                disabled={disabled}
                error={isEditing && error}
                InputProps={{ readOnly: !isEditing }}
                sx={getCommonTextFieldStyles(isEditing, theme, error, shakeKey)}
            />
        </Box>
    );
};

const UserDetailContent = ({ userId: id, onClose }: UserDetailContentProps): JSX.Element => {
    const isNew = id === 'new';
    const isMe = id === 'me';
    const theme = useTheme();
    const showNotification = useNotification();
    const queryClient = useQueryClient();
    const { hasPermission } = useAuth(); // [New]
    const { setUnsavedChanges } = useLayoutDispatch();

    const [isEditing, setIsEditing] = useState(isNew);

    useEffect(() => {
        setUnsavedChanges(isEditing);
        return () => setUnsavedChanges(false);
    }, [isEditing, setUnsavedChanges]);

    // [Add]: 用于跟踪必填项是否缺失的红框高亮状态
    const initialFormErrors = useMemo(() => ({
        username: false,
        nickname: false,
        role: false,
        password: false,
        confirmPassword: false,
    }), []);

    const { errors: formErrors, shakeKey, validate, clearError } = useFormValidation(initialFormErrors);

    const [formData, setFormData] = useState<UserFormData>({
        username: '',
        nickname: '',
        role: 'ROLE_USER',
        password: '',
        confirmPassword: '',
        updatedAt: undefined,
    });

    // 异步获取用户详情
    const { data: user, isLoading, isError, error } = useQuery<User, Error>({
        queryKey: ['user', id],
        queryFn: () => isMe ? getMe() : fetchUserById(id),
        enabled: !isNew && !!id,
    });

    // 异步获取全量角色列表，用于下拉选择与展示映射。仅在有权限时请求，避免个人设置报权限错误
    const canManageRbac = hasPermission('settings:rbac');
    const { data: rolesData, isLoading: rolesLoading } = useQuery({
        queryKey: ['roles', 'all'],
        queryFn: permissionApi.getRoles,
        staleTime: 1000 * 60 * 15,
        enabled: canManageRbac,
    });
    const roles = rolesData?.list || [];

    // 处理数据库遗留的 'USER', 'ADMIN' 与新 'ROLE_USER', 'ROLE_ADMIN' 不匹配的问题
    const normalizeRoleCode = (role: string) => {
        if (!role) return '';
        if (role === 'ADMIN') return 'ROLE_ADMIN';
        if (role === 'USER') return 'ROLE_USER';
        return role;
    };

    const getRoleName = (code: string) => {
        const normalizedCode = normalizeRoleCode(code);
        const found = roles.find(r => r.code === normalizedCode);
        return found ? found.name : code;
    };

    useEffect(() => {
        if (user) {
            setFormData({
                username: user.username,
                nickname: user.nickname,
                role: user.role,
                oldPassword: '',
                password: '',
                confirmPassword: '',
                updatedAt: user.updatedAt,
            });
        }
    }, [user]);

    const mutation = useMutation<User, Error, UserFormData>({
        mutationFn: async (data: UserFormData) => {
            if (isNew) {
                // [Fix]: 补传 confirmPassword，满足后端 required 校验
                return await createUser({
                    username: data.username,
                    nickname: data.nickname,
                    role: normalizeRoleCode(data.role),
                    password: data.password,
                    confirmPassword: data.confirmPassword,
                });
            } else if (isMe) {
                // [Fix]: 补传 username，允许修改登录账号
                return await updateMe({
                    username: data.username,
                    nickname: data.nickname,
                    oldPassword: data.oldPassword,
                    password: data.password,
                });
            } else {
                return await updateUser(id, {
                    username: data.username,
                    nickname: data.nickname,
                    role: normalizeRoleCode(data.role),
                    password: data.password, // 如果为空，后端应忽略
                    updatedAt: data.updatedAt,
                });
            }
        },
        onSuccess: (updatedUser) => {
            showNotification(isNew ? '创建成功' : '更新成功', 'success');

            // [Optimization]: 立即同步更新详情缓存，防止视觉回退闪烁
            if (updatedUser) {
                if (isMe) {
                    queryClient.setQueryData(['user', 'me'], updatedUser);
                } else if (!isNew) {
                    queryClient.setQueryData(['user', id], updatedUser);
                }
            }

            void queryClient.invalidateQueries({ queryKey: ['users'] });
            if (isNew) {
                if (onClose) onClose();
            } else {
                setIsEditing(false);
            }
        },
        onError: (err) => handleAsyncError(err, showNotification),
    });

    const handleFormChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = event.target;
        setFormData(prev => ({ ...prev, [name]: value }));
        if (name) clearError(name as keyof typeof initialFormErrors);
    };

    const handleSave = () => {
        // [New]: 必填项逻辑校验
        const newErrors = {
            username: !formData.username?.trim(),
            nickname: !formData.nickname?.trim(),
            role: !formData.role,
            password: isNew ? !formData.password : false,
            confirmPassword: (isNew || !!formData.password) ? !formData.confirmPassword : false,
        };

        // 进一步检查密码一致性
        const isPasswordMismatch = !!formData.password && formData.password !== formData.confirmPassword;
        if (isPasswordMismatch) {
            newErrors.confirmPassword = true;
        }

        if (!validate(newErrors)) {
            if (isPasswordMismatch) {
                showNotification('两次输入的密码不一致', 'error');
            } else {
                showNotification('请检查必填项是否填写完整', 'error');
            }
            return;
        }

        // [Security]: 前端密码复杂度验证 (仅在新建或修改了密码时)
        if (formData.password) {
            // 至少 8 位，含大小写字母、数字、特殊字符中的至少三类
            const passwordRegex = /^(?:(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])|(?=.*[A-Z])(?=.*[a-z])(?=.*[^A-Za-z0-9])|(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9])|(?=.*[a-z])(?=.*[0-9])(?=.*[^A-Za-z0-9])).{8,30}$/;
            if (!passwordRegex.test(formData.password)) {
                showNotification('密码不符合要求：至少 8 位，需包含大写字母、小写字母、数字和特殊字符中的至少三类', 'error');
                validate({ ...newErrors, password: true });
                return;
            }
        }

        if (isMe && formData.password && !formData.oldPassword) {
            showNotification('修改密码必须输入旧密码', 'error');
            return;
        }

        mutation.mutate(formData);
    };

    const handleCancel = () => {
        if (isNew) {
            if (onClose) onClose();
        } else {
            setIsEditing(false);
            if (user) {
                setFormData({
                    username: user.username,
                    nickname: user.nickname,
                    role: user.role,
                    oldPassword: '',
                    password: '',
                    confirmPassword: '',
                    updatedAt: user.updatedAt,
                });
            }
        }
    };

    const isRefDataLoading = canManageRbac ? rolesLoading : false;
    if (!isNew && (isLoading || isRefDataLoading)) return <DetailLoading />;
    if (isRefDataLoading) return <DetailLoading />;
    if (!isNew && isError) return <Box sx={{ p: 3 }}><Alert severity="error">加载失败: {error.message}</Alert></Box>;

    return (
        <Box sx={{ p: 5, display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* 标题区域 */}
            <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 3, flexShrink: 0 }}>
                <Typography variant="h5" sx={{ display: 'flex', alignItems: 'center', fontWeight: 500 }}>
                    {isNew ? '新建用户' : (isMe ? '个人设置' : '用户详情')}
                    {isEditing && !isNew && (
                        <Chip label="编辑" size="small" color="primary" sx={{ ml: 1.5, height: 24, '& .MuiChip-label': { mt: '2px' } }} />
                    )}
                </Typography>
                {!isNew && (
                    <>
                        <Chip
                            label={getRoleName(formData.role)}
                            size="small"
                            color="primary"
                            variant="outlined"
                            sx={{ fontWeight: 500, '& .MuiChip-label': { mt: '2px' } }}
                        />
                    </>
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
                    {/* 编辑模式提示信息 - 使用 Collapse 实现展开动画 */}
                    <Collapse in={isEditing && !isNew}>
                        <Alert severity="info" sx={{ mb: 3 }}>
                            修改登录账号可能导致需要重新登录。如需修改密码，可点击上方的重置按钮或在下方直接输入新密码。
                        </Alert>
                    </Collapse>

                    <Grid container spacing={4}>
                        {/* 第一行：登录账号、显示名称、角色权限 */}
                        <Grid item xs={12} md={4}>
                            <DetailField
                                label="登录账号"
                                value={formData.username}
                                isEditing={isEditing}
                                name="username"
                                onChange={handleFormChange}
                                required={true}
                                error={formErrors.username}
                                shakeKey={shakeKey}
                            />
                        </Grid>
                        <Grid item xs={12} md={4}>
                            <DetailField
                                label="显示名称"
                                value={formData.nickname}
                                isEditing={isEditing}
                                name="nickname"
                                onChange={handleFormChange}
                                required={true}
                                error={formErrors.nickname}
                                shakeKey={shakeKey}
                            />
                        </Grid>
                        <Grid item xs={12} md={4}>
                            {isEditing && !isMe ? (
                                <Box sx={formErrors.role ? {
                                    animation: `shake-${shakeKey} 0.4s 1 linear`,
                                    [`@keyframes shake-${shakeKey}`]: {
                                        '0%': { transform: 'translate(3px, 0)' }, '25%': { transform: 'translate(-3px, 0)' },
                                        '50%': { transform: 'translate(3px, 0)' }, '75%': { transform: 'translate(-3px, 0)' },
                                        '100%': { transform: 'translate(0, 0)' },
                                    }
                                } : {}}>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                        角色权限
                                        {isEditing && <Box component="span" sx={{ color: 'error.main', ml: 0.5 }}>*</Box>}
                                    </Typography>
                                    <FormControl fullWidth size="small" error={formErrors.role}>
                                        <Select
                                            value={normalizeRoleCode(formData.role)}
                                            onChange={(e: SelectChangeEvent<string>) => {
                                                setFormData(prev => ({ ...prev, role: e.target.value as string }));
                                                clearError('role');
                                            }}
                                            sx={formErrors.role ? { '& .MuiOutlinedInput-notchedOutline': { borderColor: theme.palette.error.main } } : {}}
                                        >
                                            {roles.map((r) => (
                                                <MenuItem key={r.code} value={r.code}>
                                                    {r.name}
                                                    {r.status === 0 && (
                                                        <Typography component="span" variant="caption" color="text.disabled" sx={{ ml: 1 }}>
                                                            (已停用)
                                                        </Typography>
                                                    )}
                                                </MenuItem>
                                            ))}
                                        </Select>
                                    </FormControl>
                                </Box>
                            ) : (
                                <DetailField
                                    label="角色权限"
                                    value={getRoleName(formData.role)}
                                    isEditing={false}
                                />
                            )}
                        </Grid>

                        {/* 编辑模式下的密码修改区域 */}
                        {isEditing && (
                            <>
                                {isMe && (
                                    <Grid item xs={12}>
                                        <DetailField
                                            label="旧密码"
                                            value={formData.oldPassword}
                                            isEditing={isEditing}
                                            name="oldPassword"
                                            type="password"
                                            onChange={handleFormChange}
                                        />
                                    </Grid>
                                )}
                                <Grid item xs={12}>
                                    <DetailField
                                        label={isNew ? "初始密码" : "新密码"}
                                        value={formData.password}
                                        isEditing={isEditing}
                                        name="password"
                                        type="password"
                                        onChange={handleFormChange}
                                        required={isNew}
                                        error={formErrors.password}
                                        shakeKey={shakeKey}
                                    />
                                    {/* 密码规则说明 */}
                                    <Box sx={{ mt: 0.5, pl: '14px' }}>
                                        <Typography variant="caption" color="text.disabled">
                                            8–30 位，需包含大写字母、小写字母、数字、特殊字符中的至少三类
                                        </Typography>
                                    </Box>
                                </Grid>
                                <Grid item xs={12}>
                                    <DetailField
                                        label="确认密码"
                                        value={formData.confirmPassword}
                                        isEditing={isEditing}
                                        name="confirmPassword"
                                        type="password"
                                        onChange={handleFormChange}
                                        required={isNew || !!formData.password}
                                        error={formErrors.confirmPassword}
                                        shakeKey={shakeKey}
                                    />
                                </Grid>
                            </>
                        )}
                    </Grid>
                </Box>
            </Box>

            {/* 底部按钮区域 */}
            <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ mt: 4, flexShrink: 0 }}>
                {!isEditing ? (
                    <>
                        {(hasPermission('user:update') || isMe) && (
                            <CommonButton label="编辑" onClick={() => setIsEditing(true)} icon={<EditIcon />} />
                        )}
                    </>
                ) : (
                    (isNew || hasPermission('user:update') || isMe) && (
                        <>
                            <CommonButton variant="secondary" label="取消" onClick={handleCancel} icon={<CancelIcon />} disabled={mutation.isPending} />
                            <CommonButton label="保存" onClick={handleSave} icon={<SaveIcon />} loading={mutation.isPending} loadingText="保存中..." />
                        </>
                    )
                )}
            </Stack>
        </Box>
    );
};

export default UserDetailContent;
