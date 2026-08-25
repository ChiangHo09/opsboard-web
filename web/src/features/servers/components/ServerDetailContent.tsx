/**
 * @file ServerDetailContent.tsx
 * @description 服务器详情内容组件，支持查看和编辑模式，使用行政区划代码 (regionCode) 进行客户过滤。
 * @modification
 * - [Refactor]: 迁移关联逻辑，全面使用 regionCode 代替 regionId。
 */
'use client';

import {
    Alert,
    Box,
    Button,
    Stack,
    TextField,
    Typography,
    Grid,
    alpha,
    useTheme,
    MenuItem,
    FormControl,
    Chip,
    type ChipProps,
    Autocomplete,
    type Theme,
    Select,
    IconButton
} from '@mui/material';
import CommonButton from '@/components/ui/CommonButton';
import EditIcon from '@mui/icons-material/Edit';
import SaveIcon from '@mui/icons-material/Save';
import CancelIcon from '@mui/icons-material/Cancel';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { motion, AnimatePresence } from 'framer-motion';
import { useFormValidation } from '@/hooks/useFormValidation';
import type { JSX } from 'react';
import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { type ServerDetail, serversApi } from '@/api/serversApi';
import RegionCascader from '@/components/ui/RegionCascader';
import { customersApi, type CustomerRow, type Region } from '@/api/customersApi';
import { sysCodeApi, type SysCodeRow } from '@/api/sysCodeApi';
import { useNotification } from '@/contexts/NotificationContext';
import { handleAsyncError } from '@/utils/errorHandler';
import DetailLoading from '@/components/ui/DetailLoading';
import { useLayoutDispatch } from '@/contexts/LayoutContext';
import { useAuth } from '@/hooks/useAuth';

const EMPTY_ARRAY: never[] = [];

import DetailField, { getCommonTextFieldStyles } from './DetailField';
import UnitSelectField from './UnitSelectField';
import DiskCapacityField from './DiskCapacityField';

export interface ServerDetailContentProps {
    serverId: string;
    onClose?: () => void;
}

interface UnitValue {
    value: number | string;
    unit: 'GB' | 'TB';
}

interface Partition {
    id: number;
    path: string;
    usedSpace: UnitValue;
    totalSpace: UnitValue;
}

interface CustomerGroup {
    _key: number;
    provinceId: string;
    cityId: string;
    districtId: string;
    customerId: string;
    customerName?: string;
    regionCode?: string; // 行政区划代码
    regionName?: string;
}

interface ServerFormData {
    serverName: string;
    ipAddress: string;
    customerGroups: CustomerGroup[];
    role: string;
    status: string;
    usageNote: string;
    processorModel: string;
    memory: UnitValue;
    diskCapacity: {
        total: UnitValue;
        partitions: Partition[];
    };
    updatedAt?: string;
}


const ServerDetailContent = ({ serverId, onClose }: ServerDetailContentProps): JSX.Element => {
    const theme = useTheme();
    const queryClient = useQueryClient();
    const showNotification = useNotification();
    const router = useRouter();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const isNew = serverId === 'new';
    const initializedRef = useRef(false);
    // [New]: 防止「硬件/磁盘缺失」提示 toast 在同一台服务器内重复弹出；切到另一台服务器时重新评估
    const missingHintRef = useRef<string | null>(null);

    const { hasPermission } = useAuth();
    const canEdit = hasPermission('server:update');

    const { data, isLoading, isError, error } = useQuery<ServerDetail, Error>({
        queryKey: ['server', serverId],
        queryFn: () => serversApi.fetchById(serverId),
        enabled: !!serverId && !isNew,
    });

    const { data: regions = EMPTY_ARRAY as Region[], isLoading: isRegionsLoading } = useQuery<Region[]>({
        queryKey: ['regions'],
        queryFn: customersApi.fetchRegions,
        staleTime: 1000 * 60 * 15,
    });

    const { data: allCustomers = EMPTY_ARRAY as CustomerRow[], isLoading: isAllCustomersLoading } = useQuery<CustomerRow[]>({
        queryKey: ['customers', 'all'],
        queryFn: async () => {
            const res = await customersApi.fetchAll(1, 1000);
            return res.data;
        },
        staleTime: 1000 * 60 * 15,
    });

    const { data: serverRoles = EMPTY_ARRAY as SysCodeRow[], isLoading: isServerRolesLoading } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'server_role'],
        queryFn: () => sysCodeApi.fetchByType('server_role'),
        staleTime: 1000 * 60 * 15,
    });



    const { data: sysStatusList = EMPTY_ARRAY as SysCodeRow[], isLoading: isSysStatusLoading } = useQuery<SysCodeRow[]>({
        queryKey: ['sysCodes', 'sys_status'],
        queryFn: () => sysCodeApi.fetchByType('sys_status'),
        staleTime: 1000 * 60 * 15,
    });


    const [isEditing, setIsEditing] = useState(isNew);
    const { setUnsavedChanges } = useLayoutDispatch();

    // [Add]: 用于跟踪必填项是否缺失的红框高亮状态
    const initialFormErrors = useMemo(() => ({
        serverName: false,
        ipAddress: false,
        role: false,
        customerGroups: false,
    }), []);

    const { errors: formErrors, shakeKey, validate, clearError } = useFormValidation(initialFormErrors);

    useEffect(() => {
        setUnsavedChanges(isEditing);
        return () => setUnsavedChanges(false);
    }, [isEditing, setUnsavedChanges]);

    const [formData, setFormData] = useState<ServerFormData | null>(null);

    const generateInitialFormData = useCallback((sourceData?: ServerDetail): ServerFormData => {
        if (!sourceData) {
            return {
                serverName: '',
                ipAddress: '',
                customerGroups: [{ _key: Date.now(), provinceId: '', cityId: '', districtId: '', customerId: '', customerName: '' }],
                role: '',
                status: '0',
                usageNote: '',
                processorModel: '',
                memory: { value: '', unit: 'GB' },
                diskCapacity: {
                    total: { value: '', unit: 'GB' },
                    partitions: [],
                },
                updatedAt: undefined,
            };
        }
        return {
            serverName: sourceData.serverName,
            ipAddress: sourceData.ipAddress,
            customerGroups: [], // 稍后在 useEffect 中填充
            role: sourceData.role || (serverRoles.length > 0 ? serverRoles[0].codeValue : ''),
            status: sourceData.status || '0',
            usageNote: sourceData.usageNote || '',
            processorModel: sourceData.processorModel || '',
            memory: sourceData.memory || { value: '', unit: 'GB' },
            diskCapacity: sourceData.diskCapacity || {
                total: { value: '', unit: 'GB' },
                partitions: [],
            },
            updatedAt: sourceData.updatedAt,
        };
    }, [serverRoles]);

    useEffect(() => {
        if (initializedRef.current) return;

        if (isNew) {
            setFormData(generateInitialFormData());
            initializedRef.current = true;
        } else if (data && allCustomers.length > 0 && regions.length > 0) {
            const initial = generateInitialFormData(data);
            const customerIds = data.customerIds || [];

            let groupKeyCounter = 0;
            const groups: CustomerGroup[] = customerIds.map(cId => {
                const customer = allCustomers.find(c => Number(c.id) === Number(cId));
                if (customer) {
                    const current = regions.find(r => r.regionCode === customer.regionCode);

                    let provinceId = '';
                    let cityId = '';
                    let districtId = '';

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

                    return {
                        _key: groupKeyCounter++,
                        provinceId,
                        cityId,
                        districtId,
                        customerId: String(cId),
                        customerName: customer.customerName,
                        regionCode: customer.regionCode,
                        regionName: current?.regionName || '未知地区'
                    };
                }
                return null;
            }).filter(Boolean) as CustomerGroup[];

            if (groups.length === 0) {
                groups.push({ _key: groupKeyCounter++, provinceId: '', cityId: '', districtId: '', customerId: '', customerName: '' });
            }

            setFormData({
                ...initial,
                customerGroups: groups,
            });
            initializedRef.current = true;
        }
    }, [data, isNew, allCustomers, regions, generateInitialFormData]);

    // [New] 详情加载完成后，若该服务器未录入硬件/磁盘信息，以 warning toast 提示（就地占位展示仍保留）
    useEffect(() => {
        if (isNew || !data) return;
        // 切换了服务器：重置提示记录，避免新服务器不评估
        if (missingHintRef.current !== serverId) {
            missingHintRef.current = serverId;
            if (data.hasHardware === false) {
                showNotification('该服务器尚未录入硬件信息', 'warning');
            }
            if (data.hasDisks === false) {
                showNotification('该服务器尚未录入磁盘分区信息', 'warning');
            }
        }
    }, [serverId, data, isNew, showNotification]);

    const handleAddGroup = () => {
        setFormData(prev => prev ? {
            ...prev,
            customerGroups: [...prev.customerGroups, { _key: Date.now(), provinceId: '', cityId: '', districtId: '', customerId: '', customerName: '' }]
        } : null);
    };

    const handleRemoveGroup = (index: number) => {
        setFormData(prev => {
            if (!prev) return null;
            const newGroups = [...prev.customerGroups];
            newGroups.splice(index, 1);
            return { ...prev, customerGroups: newGroups };
        });
        clearError('customerGroups');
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

    // 辅助函数：根据客户 regionCode 溯源完整路径及名称
    const getRegionPath = useCallback((targetRegionCode: string, allRegions: Region[]) => {
        const current = allRegions.find(r => r.regionCode === targetRegionCode);
        if (!current) return { provinceId: '', cityId: '', districtId: '', regionId: '', regionName: '' };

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

        return { provinceId, cityId, districtId, regionId: targetRegionCode, regionName: current.regionName };
    }, []);

    const handleCustomerChange = (index: number, customer: CustomerRow | null) => {
        setFormData(prev => {
            if (!prev) return null;
            const newGroups = [...prev.customerGroups];

            // 核心逻辑：如果选中了客户，自动回填其所在的行政区划路径
            let regionUpdates = {};
            if (customer && customer.regionCode) {
                regionUpdates = getRegionPath(customer.regionCode, regions);
            }

            newGroups[index] = {
                ...newGroups[index],
                ...regionUpdates,
                customerId: customer ? customer.id : '',
                customerName: customer ? customer.customerName : ''
            };
            return { ...prev, customerGroups: newGroups };
        });
        if (customer) clearError('customerGroups');
    };

    const updateMutation = useMutation({
        mutationFn: (updates: Partial<ServerDetail>) => serversApi.updateById(serverId, updates),
        onSuccess: (responseData, variables) => {
            showNotification('服务器信息更新成功', 'success');

            // [Optimization]: 立即同步更新详情缓存，从 variables (payload) 和初始数据合并
            // 同时必须包含后端返回的新 updatedAt，否则连续修改会触发乐观锁冲突
            if (data && variables) {
                const updatedCache = {
                    ...data,
                    ...variables,
                    updatedAt: responseData.updatedAt // 使用后端返回的最新时间戳
                } as ServerDetail;
                queryClient.setQueryData(['server', serverId], updatedCache);

                // 同步更新本地表单状态的时间戳
                setFormData(prev => prev ? { ...prev, updatedAt: responseData.updatedAt } : null);
            }

            // 重置初始化状态并强制刷新详情查询，确保元数据（如地区名称）重新计算
            initializedRef.current = false;
            void queryClient.invalidateQueries({ queryKey: ['server', serverId] });
            void queryClient.invalidateQueries({ queryKey: ['servers'] });
            setIsEditing(false);
        },
        onError: (err) => handleAsyncError(err, showNotification)
    });

    const createMutation = useMutation({
        mutationFn: (data: Partial<ServerDetail>) => serversApi.create(data),
        onSuccess: () => {
            showNotification('服务器添加成功', 'success');
            void queryClient.invalidateQueries({ queryKey: ['servers'] });
            const params = new URLSearchParams(searchParams.toString());
            params.delete('serverId');
            router.replace(`${pathname}?${params.toString()}`, { scroll: false });
        },
        onError: (err) => handleAsyncError(err, showNotification)
    });

    const handleSave = () => {
        if (!formData) return;

        const newErrors = {
            serverName: !formData.serverName?.trim(),
            ipAddress: !formData.ipAddress?.trim(),
            role: !formData.role,
            customerGroups: formData.customerGroups.length === 0 || formData.customerGroups.some(g => !g.provinceId || !g.customerId),
        };

        if (!validate(newErrors)) {
            showNotification('请检查必填项是否填写完整', 'error');
            return;
        }

        const payload: Partial<ServerDetail> = {
            serverName: formData.serverName,
            ipAddress: formData.ipAddress,
            customerIds: formData.customerGroups.map(g => Number(g.customerId)).filter(id => id > 0),
            role: formData.role || '',
            status: formData.status || '0',
            usageNote: formData.usageNote || '',
            processorModel: formData.processorModel,
            memory: formData.memory,
            diskCapacity: formData.diskCapacity,
            updatedAt: formData.updatedAt,
        };

        if (isNew) {
            createMutation.mutate(payload);
        } else {
            updateMutation.mutate(payload);
        }
    };

    const isRefDataLoading = isRegionsLoading || isAllCustomersLoading || isServerRolesLoading || isSysStatusLoading;
    if (!isNew && (isLoading || isRefDataLoading || (!!data && !formData))) return <DetailLoading />;
    if (isError && !isNew) return <Box sx={{ p: 3, height: '100%' }}><Alert severity="error">加载失败: {error.message}</Alert></Box>;
    if (isRefDataLoading || !formData) return <DetailLoading />;

    return (
        <Box sx={{ p: 5, display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3 }}>
                <Typography variant="h6" component="h2" sx={{ display: 'flex', alignItems: 'center', fontWeight: 500 }}>
                    {isNew ? "正在添加服务器" : data?.serverName}
                    {isEditing && !isNew && (
                        <Chip label="编辑" size="small" color="primary" sx={{ ml: 1.5, height: 24, '& .MuiChip-label': { mt: '2px' } }} />
                    )}
                </Typography>
                {!isNew && (
                    <Chip
                        label={sysStatusList.find(s => s.codeValue === formData.status)?.codeLabel || (formData.status === '1' ? '已停用' : '正常')}
                        size="small"
                        color={(() => {
                            const found = sysStatusList.find(s => s.codeValue === formData.status);
                            if (found?.listClass === 'danger') return 'error';
                            return (found?.listClass as ChipProps['color']) || (formData.status === '0' ? 'success' : 'default');
                        })()}
                        variant="outlined"
                        sx={{ fontWeight: 500, '& .MuiChip-label': { mt: '2px' } }}
                    />
                )}
            </Stack>

            <Box sx={{
                flexGrow: 1,
                overflowY: 'auto',
                overflowX: 'hidden',
                border: `1px solid ${alpha(theme.palette.divider, 0.1)}`,
                borderRadius: '16px',
                p: 4,
                my: 2
            }}>
                <Box sx={{ overflowX: 'hidden' }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 'bold', color: 'text.primary', mb: 2 }}>
                        基础信息
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', mx: -1.5 }}>
                        <Box sx={{ width: { xs: '100%', md: '40%' }, px: 1.5, mb: 3 }}>
                            <DetailField
                                label="服务器名称"
                                value={formData.serverName}
                                isEditing={isEditing}
                                required={true}
                                error={formErrors.serverName}
                                shakeKey={shakeKey}
                                name="serverName"
                                onChange={(e) => {
                                    setFormData(prev => prev ? { ...prev, serverName: e.target.value } : null);
                                    clearError('serverName');
                                }}
                            />
                        </Box>
                        <Box sx={{ width: { xs: '100%', md: '35%' }, px: 1.5, mb: 3 }}>
                            <DetailField
                                label="IP 地址"
                                value={formData.ipAddress}
                                isEditing={isEditing}
                                required={true}
                                error={formErrors.ipAddress}
                                shakeKey={shakeKey}
                                name="ipAddress"
                                onChange={(e) => {
                                    setFormData(prev => prev ? { ...prev, ipAddress: e.target.value } : null);
                                    clearError('ipAddress');
                                }}
                            />
                        </Box>
                        <Box sx={{ width: { xs: '100%', md: '25%' }, px: 1.5, mb: 3 }}>
                            <Box>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                    状态
                                </Typography>
                                {isEditing ? (
                                    <FormControl fullWidth size="small">
                                        <Select
                                            value={formData.status || '0'}
                                            onChange={(e) => {
                                                setFormData(prev => prev ? { ...prev, status: e.target.value } : null);
                                            }}
                                        >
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
                                        value={sysStatusList.find(s => s.codeValue === formData.status)?.codeLabel || (formData.status === '1' ? '停用' : '启用')}
                                        InputProps={{ readOnly: true }}
                                        sx={(theme: Theme) => getCommonTextFieldStyles(false, theme)}
                                    />
                                )}
                            </Box>
                        </Box>
                    </Box>
                </Box>

                <Box sx={{ mb: 4 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 'bold', color: 'text.primary' }}>
                            所属客户
                            {isEditing && <span style={{ color: theme.palette.error.main, marginLeft: '4px', fontSize: '12px' }}>*</span>}
                        </Typography>
                        {isEditing && (
                            <Button startIcon={<AddIcon />} size="small" onClick={() => {
                                handleAddGroup();
                                clearError('customerGroups');
                            }}>
                                追加更多客户
                            </Button>
                        )}
                    </Stack>

                    <Stack spacing={2}>
                        {formData.customerGroups.map((group, index) => (
                            <Box
                                key={group._key}
                                sx={{
                                    p: isEditing ? 2 : 0,
                                    border: isEditing ? (formErrors.customerGroups ? `1px dashed ${theme.palette.error.main}` : '1px dashed') : 'none',
                                    borderColor: isEditing ? (formErrors.customerGroups ? theme.palette.error.main : theme.palette.divider) : 'transparent',
                                    borderRadius: 1,
                                    transition: theme.transitions.create(['padding', 'border-color', 'margin'], {
                                        duration: theme.transitions.duration.short,
                                    }),
                                    m: isEditing ? 0 : '-1px',
                                    ...(isEditing && formErrors.customerGroups && {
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
                                <Grid container spacing={2} alignItems="flex-start">
                                    <Grid item xs={12} md={isEditing ? 7 : 4} sx={{ transition: 'all 0.3s ease-in-out' }}>
                                        <AnimatePresence mode="wait">
                                            {isEditing ? (
                                                <motion.div
                                                    key="edit-region"
                                                    initial={{ opacity: 0, x: -10 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    exit={{ opacity: 0, x: 10 }}
                                                    transition={{ duration: 0.2 }}
                                                >
                                                    <Box>
                                                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>所属地区</Typography>
                                                        <RegionCascader
                                                            regions={regions}
                                                            provinceId={group.provinceId}
                                                            cityId={group.cityId}
                                                            districtId={group.districtId}
                                                            error={formErrors.customerGroups && !group.provinceId}
                                                            shakeKey={shakeKey}
                                                            onChange={(ids: { provinceId: string; cityId: string; districtId: string; regionId: string }) => {
                                                                setFormData(prev => {
                                                                    if (!prev) return null;
                                                                    const newGroups = [...prev.customerGroups];
                                                                    const selectedRegion = regions.find(r => r.regionCode === ids.regionId);
                                                                    newGroups[index] = {
                                                                        ...newGroups[index],
                                                                        provinceId: ids.provinceId,
                                                                        cityId: ids.cityId,
                                                                        districtId: ids.districtId,
                                                                        regionCode: ids.regionId,
                                                                        regionName: selectedRegion?.regionName || '未知地区'
                                                                    };
                                                                    return { ...prev, customerGroups: newGroups };
                                                                });
                                                                clearError('customerGroups');
                                                            }}
                                                        />
                                                    </Box>
                                                </motion.div>
                                            ) : (
                                                <motion.div
                                                    key="view-region"
                                                    initial={{ opacity: 0, x: 10 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    exit={{ opacity: 0, x: -10 }}
                                                    transition={{ duration: 0.2 }}
                                                >
                                                    <DetailField label="所属地区" value={group.regionName} isEditing={false} />
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </Grid>

                                    <Grid item xs={12} md={isEditing ? 5 : 8} sx={{ transition: 'all 0.3s ease-in-out' }}>
                                        <AnimatePresence mode="wait">
                                            {isEditing ? (
                                                <motion.div
                                                    key="edit-customer"
                                                    initial={{ opacity: 0, x: -10 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    exit={{ opacity: 0, x: 10 }}
                                                    transition={{ duration: 0.2 }}
                                                >
                                                    <Box sx={{ display: 'flex', alignItems: 'flex-start' }}>
                                                        <Box sx={{ flexGrow: 1 }}>
                                                            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                                                关联客户
                                                                <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                                            </Typography>
                                                            <Autocomplete
                                                                size="small"
                                                                options={(() => {
                                                                    const activeRegionCode = group.districtId || group.cityId || group.provinceId;
                                                                    if (!activeRegionCode) return allCustomers; // 未选地区时显示全部客户以供搜索

                                                                    // 优化点：支持包含关系，即选择市时能搜到该市下的所有区属客户
                                                                    const descendantCodes = getDescendantRegionIds(activeRegionCode, regions);
                                                                    return allCustomers.filter(c => descendantCodes.includes(c.regionCode));
                                                                })()}
                                                                getOptionLabel={(option) => option.customerName}
                                                                value={allCustomers.find(c => c.id === group.customerId) || null}
                                                                onChange={(_, val) => handleCustomerChange(index, val)}
                                                                renderInput={(params) => <TextField {...params} error={formErrors.customerGroups && !group.customerId} variant="outlined" placeholder="搜索并关联客户" sx={{
                                                                    ...(formErrors.customerGroups && !group.customerId && {
                                                                        "& .MuiOutlinedInput-root": {
                                                                            "& fieldset": { borderColor: 'error.main' },
                                                                            "&:hover fieldset": { borderColor: 'error.main' },
                                                                            "&.Mui-focused fieldset": { borderColor: 'error.main' },
                                                                            animation: `shake-${shakeKey} 0.4s 1 linear`,
                                                                        }
                                                                    })
                                                                }} />}
                                                            />
                                                        </Box>
                                                        <Box sx={{ pt: '18px', pl: 1, display: 'flex', alignItems: 'center' }}>
                                                            <motion.div
                                                                initial={{ opacity: 0, scale: 0.5 }}
                                                                animate={{ opacity: 1, scale: 1 }}
                                                                transition={{ delay: 0.25, duration: 0.2 }}
                                                            >
                                                                <IconButton color="error" onClick={() => handleRemoveGroup(index)}>
                                                                    <DeleteIcon />
                                                                </IconButton>
                                                            </motion.div>
                                                        </Box>
                                                    </Box>
                                                </motion.div>
                                            ) : (
                                                <motion.div
                                                    key="view-customer"
                                                    initial={{ opacity: 0, x: 10 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    exit={{ opacity: 0, x: -10 }}
                                                    transition={{ duration: 0.2 }}
                                                >
                                                    <DetailField label="关联客户" value={group.customerName} isEditing={false} />
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </Grid>


                                </Grid>
                            </Box>
                        ))}
                    </Stack>
                </Box>

                <Box sx={{ mt: 3, overflowX: 'hidden' }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 'bold', color: 'text.primary', mb: 2 }}>
                        配置与备注
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', mx: -1.5 }}>
                        <Box sx={{ width: { xs: '100%', md: '50%' }, px: 1.5, mb: 3 }}>
                            {isEditing ? (
                                <FormControl fullWidth size="small" error={formErrors.role} sx={{
                                    ...(formErrors.role && {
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
                                        服务器角色
                                        <span style={{ color: theme.palette.error.main, marginLeft: '4px' }}>*</span>
                                    </Typography>
                                    <Autocomplete
                                        size="small"
                                        options={serverRoles}
                                        getOptionLabel={(option) => option.codeLabel}
                                        value={serverRoles.find(r => r.codeValue === formData.role) || null}
                                        onChange={(_, newValue) => {
                                            setFormData(prev => prev ? { ...prev, role: newValue ? newValue.codeValue : "" } : null);
                                            clearError('role');
                                        }}
                                        isOptionEqualToValue={(option, value) => option.codeValue === value.codeValue}
                                        renderInput={(params) => <TextField {...params} variant="outlined" placeholder="选择服务器角色"
                                            error={formErrors.role}
                                            sx={formErrors.role ? {
                                                '& .MuiOutlinedInput-notchedOutline': { borderColor: `${theme.palette.error.main} !important` },
                                                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: `${theme.palette.error.main} !important` },
                                            } : {}}
                                        />}
                                    />
                                </FormControl>
                            ) : (
                                <DetailField
                                    label="服务器角色"
                                    value={serverRoles.find(r => r.codeValue === formData.role)?.codeLabel || formData.role}
                                    isEditing={false}
                                    required={true}
                                />
                            )}
                        </Box>

                        <Box sx={{ width: '100%', px: 1.5, mb: 3 }}>
                            <DetailField label="使用备注" value={formData.usageNote} isEditing={isEditing} isMultiline={true} name="usageNote" onChange={(e) => setFormData(prev => prev ? { ...prev, usageNote: e.target.value } : null)} />
                        </Box>
                    </Box>
                </Box>

                <Box sx={{ mt: 3, overflowX: 'hidden' }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 'bold', color: 'text.primary', mb: 2 }}>
                        硬件信息
                    </Typography>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', mx: -1.5 }}>
                        <Box sx={{ width: { xs: '100%', md: '50%' }, px: 1.5, mb: 3 }}>
                            <DetailField label="处理器型号" value={formData.processorModel} isEditing={isEditing}
                                name="processorModel" onChange={(e) => setFormData(prev => prev ? { ...prev, processorModel: e.target.value } : null)} />
                        </Box>
                        <Box sx={{ width: { xs: '100%', md: '25%' }, px: 1.5, mb: 3 }}>
                            <UnitSelectField
                                label="内存"
                                isEditing={isEditing}
                                value={formData.memory.value}
                                unit={formData.memory.unit}
                                onValueChange={(e) => setFormData(prev => prev ? { ...prev, memory: { ...prev.memory, value: e.target.value } } : null)}
                                onUnitChange={(_, nv) => setFormData(prev => prev ? { ...prev, memory: { ...prev.memory, unit: nv as 'GB' | 'TB' } } : null)}
                            />
                        </Box>
                        <Box sx={{ width: { xs: '100%', md: '25%' }, px: 1.5, md: 3 }}>
                            <UnitSelectField
                                label="全部磁盘容量"
                                isEditing={isEditing}
                                value={formData.diskCapacity.total.value}
                                unit={formData.diskCapacity.total.unit}
                                onValueChange={(e) => setFormData(prev => prev ? { ...prev, diskCapacity: { ...prev.diskCapacity, total: { ...prev.diskCapacity.total, value: e.target.value } } } : null)}
                                onUnitChange={(_, nv) => setFormData(prev => prev ? { ...prev, diskCapacity: { ...prev.diskCapacity, total: { ...prev.diskCapacity.total, unit: nv as 'GB' | 'TB' } } } : null)}
                            />
                        </Box>
                        <Box sx={{ width: '100%', px: 1.5, mb: 3 }}>
                            <DiskCapacityField
                                isEditing={isEditing}
                                data={formData.diskCapacity}
                                onChangePartition={(index, field, value) => {
                                    setFormData(prev => {
                                        if (!prev) return null;
                                        const newPartitions = [...prev.diskCapacity.partitions];
                                        newPartitions[index] = { ...newPartitions[index], [field]: value };
                                        return { ...prev, diskCapacity: { ...prev.diskCapacity, partitions: newPartitions } };
                                    });
                                }}
                                onAddPartition={() => {
                                    setFormData(prev => {
                                        if (!prev) return null;
                                        const newPartition: Partition = {
                                            id: Date.now(),
                                            path: '',
                                            usedSpace: { value: '', unit: 'GB' },
                                            totalSpace: { value: '', unit: 'GB' },
                                        };
                                        return {
                                            ...prev,
                                            diskCapacity: { ...prev.diskCapacity, partitions: [...prev.diskCapacity.partitions, newPartition] }
                                        };
                                    });
                                }}
                                onRemovePartition={(indexToRemove) => {
                                    setFormData(prev => {
                                        if (!prev) return null;
                                        const newPartitions = prev.diskCapacity.partitions.filter((_, index) => index !== indexToRemove);
                                        return { ...prev, diskCapacity: { ...prev.diskCapacity, partitions: newPartitions } };
                                    });
                                }}
                            />
                        </Box>
                    </Box>
                </Box>
            </Box>

            <Stack direction="row" spacing={2} justifyContent="flex-end" sx={{ mt: 2, flexShrink: 0 }}>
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
                                        if (onClose) onClose();
                                    } else {
                                        setIsEditing(false);
                                        if (data) {
                                            initializedRef.current = false;
                                            queryClient.invalidateQueries({ queryKey: ['server', serverId] });
                                        }
                                    }
                                }}
                                icon={<CancelIcon />}
                                disabled={updateMutation.isPending || createMutation.isPending}
                            />
                            <CommonButton label="保存" onClick={handleSave} icon={<SaveIcon />} loading={updateMutation.isPending || createMutation.isPending} loadingText="保存中..." />
                        </>
                    )
                )}
            </Stack>
        </Box>
    );
};

export default ServerDetailContent;
