import React from 'react';
import { Box, Typography, Stack, TextField, IconButton, LinearProgress, Button, type Theme } from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import { getCommonTextFieldStyles } from './DetailField';
import UnitSelectField from './UnitSelectField';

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

interface DiskCapacityFieldProps {
    isEditing: boolean;
    data: {
        total: UnitValue;
        partitions: Partition[];
    };
    onChangePartition: (index: number, field: keyof Omit<Partition, 'id'>, value: string | UnitValue) => void;
    onAddPartition: () => void;
    onRemovePartition: (index: number) => void;
}

const getProgressBarColor = (percentage: number): 'primary' | 'warning' | 'error' => {
    if (percentage > 90) return 'error';
    if (percentage > 65) return 'warning';
    return 'primary';
};

const normalizeSize = (size: UnitValue): number => {
    const value = typeof size.value === 'string' ? parseFloat(size.value) || 0 : size.value;
    return size.unit === 'TB' ? value * 1024 : value;
};

/**
 * 磁盘分区详情字段（优化：部分重绘控制）
 */
const DiskCapacityField = ({
    isEditing,
    data,
    onChangePartition,
    onAddPartition,
    onRemovePartition,
}: DiskCapacityFieldProps) => {
    return (
        <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2, mb: 1, pl: '14px' }}>
                分区详情
            </Typography>
            <Stack spacing={2}>
                {data.partitions.map((partition, index) => {
                    const usedGB = normalizeSize(partition.usedSpace);
                    const totalGB = normalizeSize(partition.totalSpace);
                    const percentage = totalGB > 0 ? (usedGB / totalGB) * 100 : 0;
                    const barColor = getProgressBarColor(percentage);

                    return (
                        <Box
                            key={partition.id}
                            sx={(theme: Theme) => ({
                                p: 2,
                                borderRadius: 1,
                                backgroundColor: isEditing ? theme.palette.action.hover : 'transparent',
                                transition: theme.transitions.create('background-color', {
                                    duration: theme.transitions.duration.short,
                                }),
                            })}
                        >
                            <Stack direction="row" spacing={2} alignItems="flex-start">
                                <Box sx={{ flex: 1 }}>
                                    <Typography variant="caption" color="text.secondary"
                                        sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                                        盘符
                                    </Typography>
                                    <TextField
                                        fullWidth
                                        variant="outlined"
                                        size="small"
                                        value={partition.path}
                                        onChange={(e) => onChangePartition(index, 'path', e.target.value)}
                                        InputProps={{ readOnly: !isEditing }}
                                        sx={(theme: Theme) => getCommonTextFieldStyles(isEditing, theme)}
                                    />
                                </Box>
                                <Box sx={{ flex: 1 }}>
                                    <UnitSelectField
                                        label="已用空间"
                                        isEditing={isEditing}
                                        value={partition.usedSpace.value}
                                        unit={partition.usedSpace.unit}
                                        onValueChange={(e) => onChangePartition(index, 'usedSpace', {
                                            ...partition.usedSpace,
                                            value: e.target.value
                                        })}
                                        onUnitChange={(_, nv) => onChangePartition(index, 'usedSpace', {
                                            ...partition.usedSpace,
                                            unit: nv as 'GB' | 'TB'
                                        })}
                                    />
                                </Box>
                                <Box sx={{ flex: 1 }}>
                                    <UnitSelectField
                                        label="分区容量"
                                        isEditing={isEditing}
                                        value={partition.totalSpace.value}
                                        unit={partition.totalSpace.unit}
                                        onValueChange={(e) => onChangePartition(index, 'totalSpace', {
                                            ...partition.totalSpace,
                                            value: e.target.value
                                        })}
                                        onUnitChange={(_, nv) => onChangePartition(index, 'totalSpace', {
                                            ...partition.totalSpace,
                                            unit: nv as 'GB' | 'TB'
                                        })}
                                    />
                                </Box>
                                <Box
                                    sx={(theme: Theme) => ({
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        width: isEditing ? 40 : 0,
                                        opacity: isEditing ? 1 : 0,
                                        overflow: 'hidden',
                                        height: 60,
                                        transition: theme.transitions.create(['width', 'opacity'], {
                                            duration: theme.transitions.duration.short,
                                        }),
                                    })}
                                >
                                    <IconButton onClick={() => onRemovePartition(index)} color="error"
                                        aria-label="删除分区">
                                        <DeleteIcon />
                                    </IconButton>
                                </Box>
                            </Stack>
                            <Box
                                sx={(theme: Theme) => ({
                                    mt: isEditing ? 1.5 : 0,
                                    transition: theme.transitions.create('margin-top', {
                                        duration: theme.transitions.duration.short,
                                    }),
                                })}
                            >
                                <Stack direction="row" spacing={1} alignItems="center">
                                    <LinearProgress variant="determinate" value={percentage} color={barColor}
                                        sx={{ flexGrow: 1, height: 8, borderRadius: 4 }} />
                                    <Typography variant="body2" sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}>
                                        {`${partition.usedSpace.value} ${partition.usedSpace.unit} / ${partition.totalSpace.value} ${partition.totalSpace.unit}`}
                                    </Typography>
                                </Stack>
                            </Box>
                        </Box>
                    );
                })}
            </Stack>
            {isEditing && (
                <Button startIcon={<AddIcon />} onClick={onAddPartition} sx={{ mt: 2 }}>
                    添加分区
                </Button>
            )}
        </Box>
    );
};

export default DiskCapacityField;
