/**
 * @file MaintenanceDetailContent.tsx
 * @description 维护任务详情内容组件，支持查看、编辑和创建功能，使用行政区划代码 (regionCode) 进行关联。
 * @modification
 * - 补全 useEffect 依赖项 allProjects 以通过 ESLint 检查。
 */
'use client';

import {
    Box,
    Button,
    Stack,
    Typography,
    MenuItem,
    Select,
    FormControl,
    type Theme,
    TextField,
    Grid,
    alpha,
    useTheme,
    Autocomplete,
    Chip,
    IconButton,
    Collapse,
    Alert
} from '@mui/material';
import CommonButton from '@/components/ui/CommonButton';
import EditIcon from '@mui/icons-material/Edit';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import type { JSX, ReactNode } from 'react';
import React, { useEffect, useState, useCallback, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { maintenanceApi, type MaintenanceTaskRow, type MaintenanceTarget } from '@/api/maintenanceApi';
import { serversApi, type ServerRow } from '@/api/serversApi';
import { customersApi, type CustomerRow, type Region } from '@/api/customersApi';
import { sysCodeApi, type SysCodeRow } from '@/api/sysCodeApi';
import { projectsApi, type ProjectRow } from '@/api/projectsApi';
import { useNotification } from '@/contexts/NotificationContext';
import { handleAsyncError } from '@/utils/errorHandler';
import dynamic from 'next/dynamic';
import DetailLoading from '@/components/ui/DetailLoading';

const RichTextEditor = dynamic(() => import('@/components/editor/RichTextEditor'), {
    ssr: false,
    loading: () => <DetailLoading />
});
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import dayjs, { type Dayjs } from 'dayjs';
import { useLayoutDispatch } from '@/contexts/LayoutContext';
import { useFormValidation } from '@/hooks/useFormValidation';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import RegionCascader from '@/components/ui/RegionCascader';
import { useAuth } from '@/hooks/useAuth';

const EMPTY_ARRAY: never[] = [];

export interface MaintenanceDetailContentProps {
    taskId: string;
    onClose?: () => void;
    embedMode?: boolean; // 新增：是否处于嵌入只读模式
}

interface TargetRowGroup {
    _key: number;
    provinceId: string;
    cityId: string;
    districtId: string;
    regionCode: string;
    customerId: string;
    serverIds: number[];
    projectIds: string[];
    // 用于展示的缓存名称
    regionName?: string;
    customerName?: string;
}

interface MaintenanceFormData {
    taskName: string;
    type: string;
    status: '完成' | '挂起';
    taskDetail: string;
    publicationTime: Dayjs | null;
    completionTime: string;
    targetGroups: TargetRowGroup[];
    backupStartDate: Dayjs | null;
    backupEndDate: Dayjs | null;
    backupPath: string;
    updatedAt?: string;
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

const DetailField = ({ label, value, isEditing, isMultiline = false, name, onChange, required = false, error = false, shakeKey }: {
    label: string;
    value: ReactNode;
    isEditing: boolean;
    isMultiline?: boolean;
    name?: string;
    required?: boolean;
    error?: boolean;
    shakeKey?: number;
    onChange?: (_event: React.ChangeEvent<HTMLInputElement>) => void;
}) => {
    const detailTheme = useTheme();
    return (
    <Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
            {label}
            {isEditing && required && <span style={{ color: detailTheme.palette.error.main, marginLeft: '4px' }}>*</span>}
        </Typography>
        <TextField
            fullWidth
            multiline={isMultiline}
            minRows={isMultiline ? 3 : 1}
            variant="outlined"
            size="small"
            name={isEditing ? name : undefined}
            value={value || ''}
            onChange={onChange}
            error={error}
            InputProps={{ readOnly: !isEditing }}
            sx={(theme: Theme) => ({
                ...getCommonTextFieldStyles(isEditing, theme),
                ...(error && shakeKey ? {
                    animation: `shake-${shakeKey} 0.4s 1 linear`,
                    [`@keyframes shake-${shakeKey}`]: {
                        '0%': { transform: 'translate(3px, 0)' },
                        '25%': { transform: 'translate(-3px, 0)' },
                        '50%': { transform: 'translate(3px, 0)' },
                        '75%': { transform: 'translate(-3px, 0)' },
                        '100%': { transform: 'translate(0, 0)' },
                    }
                } : {})
            })}
        />
    </Box>
    );
};

type MaintenanceFormErrors = {
    taskName: boolean;
    type: boolean;
    publicationTime: boolean;
    backupStartDate: boolean;
    backupEndDate: boolean;
    backupPath: boolean;
    targetGroups: boolean;
};

const MaintenanceDetailContent = ({ taskId, onClose, embedMode = false }: MaintenanceDetailContentProps): JSX.Element => {
    const theme = useTheme();
    const queryClient = useQueryClient();
    const showNotification = useNotification();
    const router = useRouter();
    const searchParams = useSearchParams();
    const pathname = usePathname();

    const id = taskId;
    const isNew = id === 'new';
    const initializedRef = useRef(false);

    const { hasPermission } = useAuth();
    const canEdit = hasPermission('maintenance:update');

    const { errors: formErrors, shakeKey, validate, clearError } = useFormValidation<MaintenanceFormErrors>({
        taskName: false,
        type: false,
        publicationTime: false,
        backupStartDate: false,
        backupEndDate: false,
        backupPath: false,
        targetGroups: false,
    });

    const { data: task, isLoading: isTaskLoading, isError: isTaskError } = useQuery({
        queryKey: ['maintenance', 'detail', id],
        queryFn: () => maintenanceApi.fetchById(id as string),
        enabled: !isNew && !!id && id !== 'undefined',
    });

    const { data: regions = EMPTY_ARRAY as Region[], isLoading: isRegionsLoading } = useQuery<Region[]>({
        queryKey: ['regions'],
        queryFn: customersApi.fetchRegions,
    });

    const { data: allCustomers = EMPTY_ARRAY as CustomerRow[], isLoading: isAllCustomersLoading } = useQuery<CustomerRow[]>({
        queryKey: ['customers', 'all'],
        queryFn: async () => {
            const res = await customersApi.fetchAll(1, 1000);
            return res.data;
        },
    });

    const { data: allServers = EMPTY_ARRAY as ServerRow[], isLoading: isAllServersLoading } = useQuery<ServerRow[]>({
        queryKey: ['servers', 'all'],
        queryFn: async () => {
            const res = await serversApi.fetchAll(1, 1000);
            return res.data;
        },
    });

    const { data: allProjects = EMPTY_ARRAY as ProjectRow[], isLoading: isAllProjectsLoading } = useQuery<ProjectRow[]>({
        queryKey: ['projects', 'all'],
        queryFn: async () => {
            const res = await projectsApi.fetchAll(1, 1000);
            return res.data;
        },
    });

    const { data: taskTypes = EMPTY_ARRAY as SysCodeRow[], isLoading: isTaskTypesLoading } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'maintenance_type'],
        queryFn: () => sysCodeApi.fetchByType('maintenance_type'),
    });

    const { data: taskStatuses = EMPTY_ARRAY as SysCodeRow[], isLoading: isTaskStatusesLoading } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'task_status'],
        queryFn: () => sysCodeApi.fetchByType('task_status'),
    });


    const [isEditing, setIsEditing] = useState(isNew);
    const { setUnsavedChanges } = useLayoutDispatch();

    useEffect(() => {
        setUnsavedChanges(isEditing);
        return () => setUnsavedChanges(false);
    }, [isEditing, setUnsavedChanges]);

    const [formData, setFormData] = useState<MaintenanceFormData | null>(null);

    const generateInitialFormData = useCallback((sourceData?: MaintenanceTaskRow, fallbackType?: string): MaintenanceFormData => {
        if (!sourceData) {
            return {
                taskName: '',
                type: fallbackType || '',
                status: '挂起',
                taskDetail: '',
                publicationTime: dayjs(),
                completionTime: '-',
                targetGroups: [{ _key: Date.now(), provinceId: '', cityId: '', districtId: '', regionCode: '', customerId: '', serverIds: [], projectIds: [] }],
                backupStartDate: null,
                backupEndDate: null,
                backupPath: '',
                updatedAt: undefined,
            };
        }
        return {
            taskName: sourceData.taskName,
            type: sourceData.type || fallbackType || '',
            status: sourceData.status,
            taskDetail: sourceData.taskDetail || '',
            publicationTime: sourceData.publicationTime ? dayjs(sourceData.publicationTime) : null,
            completionTime: sourceData.completionTime?.Valid ? dayjs(sourceData.completionTime.Time).format('YYYY-MM-DD') : '-',
            targetGroups: [],
            backupStartDate: sourceData.backupStartDate ? dayjs(sourceData.backupStartDate) : null,
            backupEndDate: sourceData.backupEndDate ? dayjs(sourceData.backupEndDate) : null,
            backupPath: sourceData.backupPath || '',
            updatedAt: sourceData.updatedAt,
        };
    }, []);

    const isRefDataLoading = isRegionsLoading || isAllCustomersLoading || isAllServersLoading || isAllProjectsLoading || isTaskTypesLoading || isTaskStatusesLoading;

    useEffect(() => {
        if (isEditing && initializedRef.current) {
            return;
        }

        // 增加兜底保护，防止 taskTypes 为空时访问 undefined
        const defaultType = (taskTypes && taskTypes.length > 0)
            ? (taskTypes.find(t => t.listClass === 'primary' || t.sort === 1)?.codeValue || taskTypes[0]?.codeValue || '')
            : '';

        if (isNew) {
            // 新建时类型默认为空，由用户手动选择
            setFormData(generateInitialFormData(undefined, ''));
            initializedRef.current = true;
        } else if (task) {
            // [Optimization]: 即使 regions/customers 还未完全加载或为空，也允许进入初始化
            // 只要基础参考数据加载状态完成 (isRefDataLoading 为 false)，就执行一次
            if (isRefDataLoading && !initializedRef.current) return;

            const initial = generateInitialFormData(task, defaultType || task.type);
            const existingTargets: MaintenanceTarget[] = task.targets || [];

            // 将扁平化的 targets 重新聚合为 UI 分组 (按 customerId 分组)
            const groups: TargetRowGroup[] = [];
            let groupKeyCounter = 0;
            const selectedServerIds = existingTargets
                .filter(t => t.targetType === 'SERVER')
                .map(t => Number(t.targetId));
            const selectedProjectIds = existingTargets
                .filter(t => t.targetType === 'PROJECT')
                .map(t => String(t.targetId));

            const selectedServers = allServers.filter(s => selectedServerIds.includes(Number(s.id)));
            const selectedProjects = allProjects.filter(p => selectedProjectIds.includes(String(p.id)));

            const customerIds = Array.from(new Set([
                ...selectedServers.map(s => String(s.customerId)),
                ...selectedProjects.map(p => String(p.customerId))
            ]));

            customerIds.forEach(cId => {
                const customer = allCustomers.find(c => String(c.id) === cId);
                // 修正崩溃点: 如果找到客户才进行后续地区推导
                if (customer) {
                    const current = regions.find(r => r.regionCode === customer.regionCode);

                    let provinceId = '';
                    let cityId = '';
                    let districtId = '';

                    // 修正崩溃点: 增加对 current 的判空保护
                    if (current) {
                        if (current.regionLevel === 1) {
                            provinceId = current.regionCode;
                        } else if (current.regionLevel === 2) {
                            provinceId = current.parentCode || '';
                            cityId = current.regionCode;
                        } else if (current.regionLevel === 3) {
                            const parent = regions.find(r => r.regionCode === current.parentCode);
                            if (parent) {
                                provinceId = parent.parentCode || '';
                                cityId = parent.regionCode;
                                districtId = current.regionCode;
                            }
                        }
                    }

                    groups.push({
                        _key: groupKeyCounter++,
                        provinceId,
                        cityId,
                        districtId,
                        regionCode: customer.regionCode || '',
                        regionName: current?.regionName || '未知地区',
                        customerId: String(customer.id),
                        customerName: customer.customerName,
                        serverIds: selectedServers.filter(s => String(s.customerId) === cId).map(s => Number(s.id)),
                        projectIds: selectedProjects.filter(p => String(p.customerId) === cId).map(p => String(p.id))
                    });
                }
            });

            // 补充 CUSTOMER 类型的直接目标
            existingTargets
                .filter(t => t.targetType === 'CUSTOMER')
                .forEach(t => {
                    const cId = String(t.targetId);
                    if (groups.some(g => String(g.customerId) === cId)) return;

                    const customer = allCustomers.find(c => String(c.id) === cId);
                    if (customer) {
                        const current = regions.find(r => r.regionCode === customer.regionCode);
                        groups.push({
                            _key: groupKeyCounter++,
                            provinceId: '', cityId: '', districtId: '',
                            regionCode: customer.regionCode || '',
                            regionName: current?.regionName || '未知地区',
                            customerId: String(customer.id),
                            customerName: customer.customerName,
                            serverIds: [],
                            projectIds: []
                        });
                    }
                });

            if (groups.length === 0) {
                groups.push({ _key: groupKeyCounter++, provinceId: '', cityId: '', districtId: '', regionCode: '', customerId: '', serverIds: [], projectIds: [] });
            }

            setFormData({ ...initial, targetGroups: groups });
            initializedRef.current = true;
        }
    }, [isNew, id, task, taskTypes, allServers, allProjects, allCustomers, regions, generateInitialFormData, isEditing, isRefDataLoading]);

    const handleAddGroup = () => {
        setFormData(prev => {
            if (!prev) return null;
            return {
                ...prev,
                targetGroups: [...prev.targetGroups, { _key: Date.now(), provinceId: '', cityId: '', districtId: '', regionCode: '', customerId: '', serverIds: [], projectIds: [] }]
            };
        });
        clearError('targetGroups');
    };

    const handleRemoveGroup = (index: number) => {
        setFormData(prev => {
            if (!prev) return null;
            const newGroups = [...prev.targetGroups];
            newGroups.splice(index, 1);
            return { ...prev, targetGroups: newGroups };
        });
        clearError('targetGroups');
    };



    // 辅助函数：获取选中区域及其所有子区域 Code
    const getDescendantRegionIds = useCallback((selectedCode: string, allRegions: Region[]): string[] => {
        if (!selectedCode) return [];
        const result = [selectedCode];
        const findChildren = (pCode: string) => {
            allRegions.forEach(r => {
                if (r.parentCode === pCode) {
                    result.push(r.regionCode);
                    findChildren(r.regionCode);
                }
            });
        };
        findChildren(selectedCode);
        return result;
    }, []);

    // 辅助函数：根据客户 regionCode 溯源完整路径
    const getRegionPath = useCallback((targetRegionCode: string, allRegions: Region[]) => {
        const current = allRegions.find(r => r.regionCode === targetRegionCode);
        if (!current) return { provinceId: '', cityId: '', districtId: '', regionId: '' };

        let provinceId = '';
        let cityId = '';
        let districtId = '';

        if (current.regionLevel === 1) {
            provinceId = current.regionCode;
        } else if (current.regionLevel === 2) {
            provinceId = current.parentCode || '';
            cityId = current.regionCode;
        } else if (current.regionLevel === 3) {
            const parent = allRegions.find(r => r.regionCode === current.parentCode);
            districtId = current.regionCode;
            cityId = current.parentCode || '';
            if (parent) {
                provinceId = parent.parentCode || '';
            }
        }

        return { provinceId, cityId, districtId, regionId: targetRegionCode };
    }, []);

    const handleCustomerChange = (index: number, customer: CustomerRow | null) => {
        setFormData(prev => {
            if (!prev) return null;
            const newGroups = [...prev.targetGroups];

            // 核心逻辑：如果选中了客户，自动回填其所在的行政区划路径
            let regionUpdates = {};
            if (customer && customer.regionCode) {
                regionUpdates = getRegionPath(customer.regionCode, regions);
            }

            newGroups[index] = {
                ...newGroups[index],
                ...regionUpdates,
                customerId: customer ? customer.id : '',
                customerName: customer ? customer.customerName : '',
                serverIds: [],
                projectIds: []
            };
            return { ...prev, targetGroups: newGroups };
        });
        clearError('targetGroups');
    };

    const handleServersChange = (index: number, servers: ServerRow[]) => {
        setFormData(prev => {
            if (!prev) return null;
            const newGroups = [...prev.targetGroups];
            newGroups[index].serverIds = servers.map(s => Number(s.id));
            return { ...prev, targetGroups: newGroups };
        });
        clearError('targetGroups');
    };

    const handleProjectsChange = (index: number, projects: ProjectRow[]) => {
        setFormData(prev => {
            if (!prev) return null;
            const newGroups = [...prev.targetGroups];
            newGroups[index].projectIds = projects.map(p => String(p.id));
            return { ...prev, targetGroups: newGroups };
        });
        clearError('targetGroups');
    };

    const mutation = useMutation({
        mutationFn: (data: MaintenanceFormData) => {
            const targets: MaintenanceTarget[] = data.targetGroups.flatMap(g => {
                const results: MaintenanceTarget[] = [];
                if (data.type === '巡检' && g.serverIds && g.serverIds.length > 0) {
                    g.serverIds.forEach(sid => {
                        const server = allServers.find(s => Number(s.id) === sid);
                        results.push({
                            targetType: 'SERVER',
                            targetId: String(sid),
                            targetName: server?.serverName || `Server ${sid}`,
                        });
                    });
                } else if (data.type === '备份' && g.projectIds && g.projectIds.length > 0) {
                    g.projectIds.forEach(pid => {
                        const project = allProjects.find(p => String(p.id) === pid);
                        results.push({
                            targetType: 'PROJECT',
                            targetId: String(pid),
                            targetName: project?.projectName || `Project ${pid}`,
                        });
                    });
                } else if (!g.serverIds?.length && !g.projectIds?.length && g.customerId) {
                    // Fallback to CUSTOMER only if no specific sub-targets are somehow selected
                    results.push({
                        targetType: 'CUSTOMER',
                        targetId: String(g.customerId),
                        targetName: g.customerName || `Customer ${g.customerId}`,
                    });
                }
                return results;
            });

            const payload: Partial<MaintenanceTaskRow> = {
                taskName: data.taskName,
                type: data.type,
                status: data.status,
                taskDetail: data.taskDetail,
                publicationTime: data.publicationTime ? data.publicationTime.format('YYYY-MM-DD HH:mm:ss') : undefined,
                targets,
                backupStartDate: data.backupStartDate ? data.backupStartDate.format('YYYY-MM-DD HH:mm:ss') : undefined,
                backupEndDate: data.backupEndDate ? data.backupEndDate.format('YYYY-MM-DD HH:mm:ss') : undefined,
                backupPath: data.backupPath,
                updatedAt: data.updatedAt,
            };
            return isNew ? maintenanceApi.create(payload) : maintenanceApi.update(id, payload);
        },
        onSuccess: () => {
            showNotification(isNew ? '任务创建成功' : '任务更新成功', 'success');

            // [Optimization]: 立即同步更新详情缓存，防止因 refetch 延迟导致的“旧数据回退”闪烁
            if (!isNew && task && formData) {
                const updatedCacheData: MaintenanceTaskRow = {
                    ...task,
                    taskName: formData.taskName,
                    type: formData.type,
                    status: formData.status,
                    taskDetail: formData.taskDetail,
                    publicationTime: formData.publicationTime ? formData.publicationTime.format('YYYY-MM-DD HH:mm:ss') : task.publicationTime,
                    backupStartDate: formData.backupStartDate ? formData.backupStartDate.format('YYYY-MM-DD HH:mm:ss') : undefined,
                    backupEndDate: formData.backupEndDate ? formData.backupEndDate.format('YYYY-MM-DD HH:mm:ss') : undefined,
                    backupPath: formData.backupPath,
                    // 注意：targets 在保存后会被后端重新计算，这里我们先用提交的数据占位以消除视觉差
                    targets: formData.targetGroups.flatMap(g => {
                        const results: MaintenanceTarget[] = [];
                        if (formData.type === '巡检' && g.serverIds && g.serverIds.length > 0) {
                            g.serverIds.forEach(sid => {
                                results.push({
                                    targetType: 'SERVER',
                                    targetId: String(sid),
                                    targetName: allServers.find(s => Number(s.id) === sid)?.serverName || `Server ${sid}`
                                });
                            });
                        } else if (formData.type === '备份' && g.projectIds && g.projectIds.length > 0) {
                            g.projectIds.forEach(pid => {
                                results.push({
                                    targetType: 'PROJECT',
                                    targetId: String(pid),
                                    targetName: allProjects.find(p => String(p.id) === pid)?.projectName || `Project ${pid}`
                                });
                            });
                        } else if (g.customerId) {
                            results.push({
                                targetType: 'CUSTOMER',
                                targetId: String(g.customerId),
                                targetName: g.customerName || `Customer ${g.customerId}`
                            });
                        }
                        return results;
                    })
                };
                queryClient.setQueryData(['maintenance', 'detail', id], updatedCacheData);
            }

            void queryClient.invalidateQueries({ queryKey: ['maintenance'] });
            setIsEditing(false);
            if (isNew && onClose) onClose();
        },
        onError: (err) => handleAsyncError(err, showNotification),
    });

    const handleSave = () => {
        if (!formData) return;
        const isBackup = formData.type === '备份';
        const isInspection = formData.type === '巡检';

        const newErrors = {
            taskName: !formData.taskName?.trim(),
            type: !formData.type,
            publicationTime: !formData.publicationTime,
            backupStartDate: isBackup ? !formData.backupStartDate : false,
            backupEndDate: isBackup ? !formData.backupEndDate : false,
            backupPath: isBackup ? !formData.backupPath?.trim() : false,
            targetGroups: formData.targetGroups.length === 0 || formData.targetGroups.some(g => {
                const isBaseMissing = !g.provinceId || !g.customerId;
                if (isInspection) {
                    return isBaseMissing || g.serverIds.length === 0;
                } else if (isBackup) {
                    return isBaseMissing || g.projectIds.length === 0;
                }
                return isBaseMissing;
            }),
        };

        if (!validate(newErrors)) {
            showNotification('请检查必填项是否填写完整', 'error');
            return;
        }

        mutation.mutate(formData);
    };


    if (isTaskError && !isNew) {
        return (
            <Box sx={{ p: 4, textAlign: 'center' }}>
                <Alert severity="error" sx={{ mb: 2 }}>无法加载维护任务详情，请稍后再试。</Alert>
                <CommonButton label="返回" onClick={() => router.back()} />
            </Box>
        );
    }

    if (isTaskLoading || isRefDataLoading || (!formData && !isTaskError)) {
        return <DetailLoading />;
    }

    if (!formData) return <></>;

    return (
        <Box sx={{ p: embedMode ? 0 : 5, display: 'flex', flexDirection: 'column', height: '100%' }}>
            {!embedMode && (
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3, flexShrink: 0 }}>
                    <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', fontWeight: 500 }}>
                        {isNew ? "新建维护任务" : "任务详情"}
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
                <Grid container spacing={2} sx={{ mb: 4, flexShrink: 0 }}>
                    <Grid item xs={12} md={6}>
                        <DetailField
                            label="任务名称"
                            required
                            error={formErrors.taskName}
                            shakeKey={shakeKey}
                            value={formData.taskName}
                            isEditing={isEditing}
                            onChange={(e) => {
                                setFormData(prev => prev ? { ...prev, taskName: e.target.value } : null);
                                clearError('taskName');
                            }}
                        />
                    </Grid>
                    <Grid item xs={12} md={3}>
                        {isEditing ? (
                            <FormControl fullWidth size="small" error={formErrors.type} sx={formErrors.type ? {
                                animation: `shake-${shakeKey} 0.4s 1 linear`,
                                [`@keyframes shake-${shakeKey}`]: {
                                    '0%': { transform: 'translate(3px, 0)' },
                                    '25%': { transform: 'translate(-3px, 0)' },
                                    '50%': { transform: 'translate(3px, 0)' },
                                    '75%': { transform: 'translate(-3px, 0)' },
                                    '100%': { transform: 'translate(0, 0)' },
                                }
                            } : {}}>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                    类型
                                    <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                </Typography>
                                <Select
                                    value={formData.type}
                                    onChange={(e) => {
                                        setFormData(prev => prev ? { ...prev, type: e.target.value as string } : null);
                                        clearError('type');
                                    }}
                                >
                                    {taskTypes.map(type => (
                                        <MenuItem key={type.codeValue} value={type.codeValue}>{type.codeLabel}</MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        ) : (
                            <DetailField label="类型" value={formData.type} isEditing={false} />
                        )}
                    </Grid>
                    <Grid item xs={12} md={3}>
                        {isEditing ? (
                            <FormControl fullWidth size="small">
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>状态</Typography>
                                <Select
                                    value={formData.status}
                                    onChange={(e) => {
                                        const newValue = e.target.value as '完成' | '挂起';
                                        setFormData(prev => prev ? { ...prev, status: newValue } : null);
                                    }}
                                >
                                    {taskStatuses.map(status => (
                                        <MenuItem key={status.codeValue} value={status.codeValue}>{status.codeLabel}</MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        ) : (
                            <DetailField label="状态" value={formData.status} isEditing={false} />
                        )}
                    </Grid>
                    <Grid item xs={12} md={6}>
                        {isEditing ? (
                            <Box>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                    发布时间
                                    <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                </Typography>
                                <DatePicker
                                    value={formData.publicationTime}
                                    onChange={(val) => {
                                        setFormData(prev => prev ? { ...prev, publicationTime: val } : null);
                                        clearError('publicationTime');
                                    }}
                                    format="YYYY-MM-DD"
                                    slotProps={{
                                        textField: {
                                            size: 'small', fullWidth: true, error: formErrors.publicationTime,
                                            sx: formErrors.publicationTime ? {
                                                animation: `shake-${shakeKey} 0.4s 1 linear`,
                                                [`@keyframes shake-${shakeKey}`]: {
                                                    '0%': { transform: 'translate(3px, 0)' },
                                                    '25%': { transform: 'translate(-3px, 0)' },
                                                    '50%': { transform: 'translate(3px, 0)' },
                                                    '75%': { transform: 'translate(-3px, 0)' },
                                                    '100%': { transform: 'translate(0, 0)' },
                                                }
                                            } : {}
                                        }
                                    }}
                                />
                            </Box>
                        ) : (
                            <DetailField label="发布时间" value={formData.publicationTime ? formData.publicationTime.format('YYYY-MM-DD') : '-'} isEditing={false} />
                        )}
                    </Grid>
                    <Grid item xs={12} md={6}>
                        <DetailField label="完成时间" value={formData.completionTime} isEditing={false} />
                    </Grid>

                </Grid>

                <Box sx={{
                    mb: 4,
                    flexShrink: 0,
                    ...(isEditing && formErrors.targetGroups && {
                        animation: `shake-${shakeKey} 0.4s 1 linear`,
                        [`@keyframes shake-${shakeKey}`]: {
                            '0%': { transform: 'translate(3px, 0)' },
                            '25%': { transform: 'translate(-3px, 0)' },
                            '50%': { transform: 'translate(3px, 0)' },
                            '75%': { transform: 'translate(-3px, 0)' },
                            '100%': { transform: 'translate(0, 0)' },
                        }
                    })
                }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>
                            涉及对象
                            {isEditing && <span style={{ color: theme.palette.error.main, marginLeft: '4px', fontSize: '12px' }}>*</span>}
                        </Typography>
                        {isEditing && (
                            <Button startIcon={<AddIcon />} size="small" onClick={handleAddGroup}>
                                添加客户
                            </Button>
                        )}
                    </Stack>

                    <Stack spacing={2}>
                        {formData.targetGroups.map((group, index) => (
                            <Box
                                key={group._key}
                                sx={{
                                    p: isEditing ? 2 : 0,
                                    border: isEditing ? (formErrors.targetGroups ? `1px dashed ${theme.palette.error.main}` : '1px dashed') : 'none',
                                    borderColor: isEditing ? (formErrors.targetGroups ? theme.palette.error.main : theme.palette.divider) : 'transparent',
                                    borderRadius: 1,
                                    transition: theme.transitions.create(['padding', 'border-color', 'margin'], {
                                        duration: theme.transitions.duration.short,
                                    }),
                                    m: isEditing ? 0 : '-1px',
                                    ...(isEditing && formErrors.targetGroups && {
                                        animation: `shake-${shakeKey} 0.4s 1 linear`,
                                        [`@keyframes shake-${shakeKey}`]: {
                                            '0%': { transform: 'translate(3px, 0)' },
                                            '25%': { transform: 'translate(-3px, 0)' },
                                            '50%': { transform: 'translate(3px, 0)' },
                                            '75%': { transform: 'translate(-3px, 0)' },
                                            '100%': { transform: 'translate(0, 0)' },
                                        }
                                    })
                                }}
                            >
                                <Grid container spacing={2}>
                                    {/* 第一行：地区级联选择 */}
                                    <Grid item xs={12}>
                                        {isEditing ? (
                                            <Box>
                                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>所属地区</Typography>
                                                <RegionCascader
                                                    regions={regions}
                                                    provinceId={group.provinceId}
                                                    cityId={group.cityId}
                                                    districtId={group.districtId}
                                                    error={formErrors.targetGroups && !group.provinceId}
                                                    shakeKey={shakeKey}
                                                    onChange={(ids: { provinceId: string; cityId: string; districtId: string; regionId: string }) => {
                                                        setFormData(prev => {
                                                            if (!prev) return null;
                                                            const newGroups = [...prev.targetGroups];
                                                            newGroups[index] = {
                                                                ...newGroups[index],
                                                                provinceId: ids.provinceId,
                                                                cityId: ids.cityId,
                                                                districtId: ids.districtId,
                                                                regionCode: ids.regionId // 通用组件传回的 regionId 实际是选中的那个 code
                                                            };
                                                            return { ...prev, targetGroups: newGroups };
                                                        });
                                                        clearError('targetGroups');
                                                    }}
                                                />
                                            </Box>
                                        ) : (
                                            <DetailField label="所属地区" value={group.regionName} isEditing={false} />
                                        )}
                                    </Grid>

                                    {/* 第二行：客户 + 服务器 + 删除 */}
                                    <Grid item xs={12} md={4}>
                                        {isEditing ? (
                                            <FormControl fullWidth size="small" error={formErrors.targetGroups && !group.customerId} sx={{
                                                ...(formErrors.targetGroups && !group.customerId && {
                                                    animation: `shake-${shakeKey} 0.4s 1 linear`,
                                                    [`@keyframes shake-${shakeKey}`]: {
                                                        '0%': { transform: 'translate(3px, 0)' },
                                                        '25%': { transform: 'translate(-3px, 0)' },
                                                        '50%': { transform: 'translate(3px, 0)' },
                                                        '75%': { transform: 'translate(-3px, 0)' },
                                                        '100%': { transform: 'translate(0, 0)' },
                                                    }
                                                })
                                            }}>
                                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                                    客户
                                                    <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                                </Typography>
                                                <Autocomplete
                                                    size="small"
                                                    disabled={!group.provinceId}
                                                    options={(() => {
                                                        const activeRegionCode = group.districtId || group.cityId || group.provinceId;
                                                        if (!activeRegionCode) return allCustomers; // 未选地区时显示全部客户

                                                        // 优化点：支持包含关系
                                                        const descendantCodes = getDescendantRegionIds(activeRegionCode, regions);
                                                        return allCustomers.filter(c => descendantCodes.includes(c.regionCode));
                                                    })()}
                                                    getOptionLabel={(option) => option.customerName}
                                                    value={allCustomers.find(c => c.id === group.customerId) || null}
                                                    onChange={(_, val) => handleCustomerChange(index, val)}
                                                    renderInput={(params) => <TextField {...params} variant="outlined"
                                                        placeholder={!group.provinceId ? "请先选择地区" : "选择客户"}
                                                        error={formErrors.targetGroups && !group.customerId}
                                                        sx={(formErrors.targetGroups && !group.customerId) ? {
                                                            "& .MuiOutlinedInput-root": {
                                                                "& fieldset": { borderColor: 'error.main' },
                                                                "&:hover fieldset": { borderColor: 'error.main' },
                                                                "&.Mui-focused fieldset": { borderColor: 'error.main' },
                                                                "&.Mui-disabled fieldset": { borderColor: 'error.main' },
                                                            }
                                                        } : undefined}
                                                    />}
                                                />
                                            </FormControl>
                                        ) : (
                                            <DetailField label="客户" value={group.customerName} isEditing={false} />
                                        )}
                                    </Grid>

                                    <Grid item xs={12} md={7}>
                                        {formData.type === '巡检' ? (
                                            isEditing ? (
                                                <FormControl fullWidth size="small" error={formErrors.targetGroups && group.serverIds.length === 0} sx={{
                                                    ...(formErrors.targetGroups && group.serverIds.length === 0 && {
                                                        animation: `shake-${shakeKey} 0.4s 1 linear`,
                                                        [`@keyframes shake-${shakeKey}`]: {
                                                            '0%': { transform: 'translate(3px, 0)' },
                                                            '25%': { transform: 'translate(-3px, 0)' },
                                                            '50%': { transform: 'translate(3px, 0)' },
                                                            '75%': { transform: 'translate(-3px, 0)' },
                                                            '100%': { transform: 'translate(0, 0)' },
                                                        }
                                                    })
                                                }}>
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                                        服务器
                                                        <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                                    </Typography>
                                                    <Autocomplete
                                                        multiple
                                                        size="small"
                                                        disabled={!group.customerId}
                                                        options={allServers.filter(s => s.customerId === group.customerId)}
                                                        getOptionLabel={(option) => `${option.serverName} (${option.ip})`}
                                                        value={allServers.filter(s => group.serverIds.includes(Number(s.id)))}
                                                        onChange={(_, val) => handleServersChange(index, val)}
                                                        renderInput={(params) => <TextField {...params} variant="outlined"
                                                            placeholder={!group.customerId ? "请先选择客户" : ""}
                                                            error={formErrors.targetGroups && group.serverIds.length === 0}
                                                            sx={(formErrors.targetGroups && group.serverIds.length === 0) ? {
                                                                "& .MuiOutlinedInput-root": {
                                                                    "& fieldset": { borderColor: 'error.main' },
                                                                    "&:hover fieldset": { borderColor: 'error.main' },
                                                                    "&.Mui-focused fieldset": { borderColor: 'error.main' },
                                                                    "&.Mui-disabled fieldset": { borderColor: 'error.main' },
                                                                }
                                                            } : undefined}
                                                        />}
                                                        renderTags={(value, getTagProps) =>
                                                            value.map((option, index) => (
                                                                <Chip label={option.serverName} size="small" {...getTagProps({ index })} key={option.id} />
                                                            ))
                                                        }
                                                    />
                                                </FormControl>
                                            ) : (
                                                <DetailField
                                                    label="服务器"
                                                    value={allServers.filter(s => group.serverIds.includes(Number(s.id))).map(s => s.serverName).join(', ')}
                                                    isEditing={false}
                                                />
                                            )
                                        ) : formData.type === '备份' ? (
                                            isEditing ? (
                                                <FormControl fullWidth size="small" error={formErrors.targetGroups && group.projectIds.length === 0} sx={{
                                                    ...(formErrors.targetGroups && group.projectIds.length === 0 && {
                                                        animation: `shake-${shakeKey} 0.4s 1 linear`,
                                                        [`@keyframes shake-${shakeKey}`]: {
                                                            '0%': { transform: 'translate(3px, 0)' },
                                                            '25%': { transform: 'translate(-3px, 0)' },
                                                            '50%': { transform: 'translate(3px, 0)' },
                                                            '75%': { transform: 'translate(-3px, 0)' },
                                                            '100%': { transform: 'translate(0, 0)' },
                                                        }
                                                    })
                                                }}>
                                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                                        项目
                                                        <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                                    </Typography>
                                                    <Autocomplete
                                                        multiple
                                                        size="small"
                                                        disabled={!group.customerId}
                                                        options={allProjects.filter(p => p.customerId === group.customerId)}
                                                        getOptionLabel={(option) => option.projectName}
                                                        value={allProjects.filter(p => group.projectIds.includes(String(p.id)))}
                                                        onChange={(_, val) => handleProjectsChange(index, val)}
                                                        renderInput={(params) => <TextField {...params} variant="outlined"
                                                            placeholder={!group.customerId ? "请先选择客户" : ""}
                                                            error={formErrors.targetGroups && group.projectIds.length === 0}
                                                            sx={(formErrors.targetGroups && group.projectIds.length === 0) ? {
                                                                "& .MuiOutlinedInput-root": {
                                                                    "& fieldset": { borderColor: 'error.main' },
                                                                    "&:hover fieldset": { borderColor: 'error.main' },
                                                                    "&.Mui-focused fieldset": { borderColor: 'error.main' },
                                                                    "&.Mui-disabled fieldset": { borderColor: 'error.main' },
                                                                }
                                                            } : undefined}
                                                        />}
                                                        renderTags={(value, getTagProps) =>
                                                            value.map((option, index) => (
                                                                <Chip label={option.projectName} size="small" {...getTagProps({ index })} key={option.id} />
                                                            ))
                                                        }
                                                    />
                                                </FormControl>
                                            ) : (
                                                <DetailField
                                                    label="项目"
                                                    value={allProjects.filter(p => group.projectIds.includes(String(p.id))).map(p => p.projectName).join(', ')}
                                                    isEditing={false}
                                                />
                                            )
                                        ) : null}
                                    </Grid>

                                    <Grid item xs={12} md={1} sx={{ display: 'flex', alignItems: 'flex-end' }}>
                                        {isEditing && (
                                            <IconButton color="error" onClick={() => handleRemoveGroup(index)}>
                                                <DeleteIcon />
                                            </IconButton>
                                        )}
                                    </Grid>
                                </Grid>
                            </Box>
                        ))}
                        {formData.targetGroups.length === 0 && !isEditing && (
                            <Typography variant="body2" color="text.secondary">无关联项目或服务器信息</Typography>
                        )}

                    </Stack>
                </Box>

                {/* 备份信息 - 仅备份类型任务显示 */}
                <Box sx={{ flexShrink: 0 }}>
                    <Collapse in={formData.type === '备份'} timeout="auto" unmountOnExit>
                        <Box sx={{ mb: 4 }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 'bold', mb: 2 }}>备份信息</Typography>
                            <Grid container spacing={2}>
                                <Grid item xs={12} md={3}>
                                    {isEditing ? (
                                        <Box>
                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                                备份起始日期
                                                <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                            </Typography>
                                            <DatePicker
                                                value={formData.backupStartDate}
                                                onChange={(val) => {
                                                    setFormData(prev => prev ? { ...prev, backupStartDate: val } : null);
                                                    clearError('backupStartDate');
                                                }}
                                                format="YYYY-MM-DD"
                                                slotProps={{
                                                    textField: {
                                                        size: 'small', fullWidth: true, error: formErrors.backupStartDate,
                                                        sx: formErrors.backupStartDate ? {
                                                            animation: `shake-${shakeKey} 0.4s 1 linear`,
                                                            [`@keyframes shake-${shakeKey}`]: {
                                                                '0%': { transform: 'translate(3px, 0)' },
                                                                '25%': { transform: 'translate(-3px, 0)' },
                                                                '50%': { transform: 'translate(3px, 0)' },
                                                                '75%': { transform: 'translate(-3px, 0)' },
                                                                '100%': { transform: 'translate(0, 0)' },
                                                            }
                                                        } : {}
                                                    }
                                                }}
                                            />
                                        </Box>
                                    ) : (
                                        <DetailField label="备份起始日期" value={formData.backupStartDate ? formData.backupStartDate.format('YYYY-MM-DD') : '-'} isEditing={false} />
                                    )}
                                </Grid>
                                <Grid item xs={12} md={3}>
                                    {isEditing ? (
                                        <Box>
                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                                备份截止日期
                                                <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                            </Typography>
                                            <DatePicker
                                                value={formData.backupEndDate}
                                                onChange={(val) => {
                                                    setFormData(prev => prev ? { ...prev, backupEndDate: val } : null);
                                                    clearError('backupEndDate');
                                                }}
                                                format="YYYY-MM-DD"
                                                slotProps={{
                                                    textField: {
                                                        size: 'small', fullWidth: true, error: formErrors.backupEndDate,
                                                        sx: formErrors.backupEndDate ? {
                                                            animation: `shake-${shakeKey} 0.4s 1 linear`,
                                                            [`@keyframes shake-${shakeKey}`]: {
                                                                '0%': { transform: 'translate(3px, 0)' },
                                                                '25%': { transform: 'translate(-3px, 0)' },
                                                                '50%': { transform: 'translate(3px, 0)' },
                                                                '75%': { transform: 'translate(-3px, 0)' },
                                                                '100%': { transform: 'translate(0, 0)' },
                                                            }
                                                        } : {}
                                                    }
                                                }}
                                            />
                                        </Box>
                                    ) : (
                                        <DetailField label="备份截止日期" value={formData.backupEndDate ? formData.backupEndDate.format('YYYY-MM-DD') : '-'} isEditing={false} />
                                    )}
                                </Grid>
                                <Grid item xs={12} md={6}>
                                    <DetailField
                                        label="电子档案目录"
                                        required
                                        error={formErrors.backupPath}
                                        shakeKey={shakeKey}
                                        value={formData.backupPath}
                                        isEditing={isEditing}
                                        onChange={(e) => {
                                            setFormData(prev => prev ? { ...prev, backupPath: e.target.value } : null);
                                            clearError('backupPath');
                                        }}
                                    />
                                </Grid>
                            </Grid>
                        </Box>
                    </Collapse>
                </Box>

                {/* 详情 - 富文本编辑器区域 */}
                <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', minHeight: '300px', flexShrink: 0 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>详情</Typography>
                    <Box sx={{ position: 'relative', flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                        <RichTextEditor
                            content={formData.taskDetail}
                            onChange={(content) => setFormData(prev => prev ? { ...prev, taskDetail: content } : null)}
                            placeholder="请输入任务详情..."
                            minHeight="240px"
                            readOnly={!isEditing}
                            hideToolbar={!isEditing}
                            sx={isEditing ? {
                                border: `1px solid ${theme.palette.divider}`,
                                borderRadius: '8px',
                                overflow: 'hidden',
                                bgcolor: 'transparent',
                                flexGrow: 1,
                                '&:hover': { borderColor: theme.palette.text.primary },
                                '&:focus-within': { borderColor: theme.palette.primary.main, borderWidth: '2px', m: '-1px' }
                            } : { flexGrow: 1 }}
                        />
                    </Box>
                </Box>
            </Box>

            {!embedMode && (
                <Box sx={{
                    mt: 3,
                    flexShrink: 0,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center', // 改为 center 以与按钮对齐
                }}>
                    {/* 左侧：发布信息 (更轻量化的展示样式) */}
                    <Stack direction="row" spacing={3} sx={{ opacity: 0.8 }}>
                        {!isNew && task && (
                            <>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                                    <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 400 }}>发布人:</Typography>
                                    <Typography variant="caption" sx={{ color: 'text.primary', mt: '1px' }}>{task.publisherName || '-'}</Typography>
                                </Box>
                                {task.status === '完成' && (
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                                        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 400 }}>操作人:</Typography>
                                        <Typography variant="caption" sx={{ color: 'text.primary', mt: '1px' }}>{task.operatorName || '-'}</Typography>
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
                                    <CommonButton
                                        variant="secondary"
                                        label="取消"
                                        onClick={() => {
                                            if (isNew) {
                                                const params = new URLSearchParams(searchParams.toString());
                                                params.delete('maintenanceId');
                                                router.replace(`${pathname}?${params.toString()}`, { scroll: false });
                                                if (onClose) onClose();
                                            } else {
                                                setIsEditing(false);
                                                if (task) {
                                                    queryClient.invalidateQueries({ queryKey: ['maintenance', 'detail', taskId] });
                                                }
                                            }
                                        }}
                                        icon={<CancelIcon />}
                                        disabled={mutation.isPending}
                                    />
                                    <CommonButton label="保存" onClick={handleSave} icon={<SaveIcon />} loading={mutation.isPending} loadingText="保存中..." />
                                </>
                            )
                        )}
                    </Stack>
                </Box>
            )}
        </Box>
    );
};

export default MaintenanceDetailContent;
