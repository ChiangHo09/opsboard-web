/**
 * @file src/components/ui/RegionCascader.tsx
 * @description 通用地区级联选择组件，采用行政区划代码 (regionCode) 作为核心键进行层级过滤。
 * @modification
 * - [Refactor]: 将关联逻辑从 regionId 迁移至 regionCode，更新父级查找逻辑为 parentCode。
 */
'use client';

import React, { useMemo } from 'react';
import { Stack, FormControl, Autocomplete, TextField, Box } from '@mui/material';
import { Region } from '@/api/customersApi';

interface RegionCascaderProps {
    regions: Region[];
    provinceId: string; // 存储为 regionCode
    cityId: string;     // 存储为 regionCode
    districtId: string; // 存储为 regionCode
    onChange: (ids: { provinceId: string; cityId: string; districtId: string; regionId: string }) => void;
    error?: boolean;
    shakeKey?: string | number;
    required?: boolean;
    disabled?: boolean;
}

const RegionCascader: React.FC<RegionCascaderProps> = ({
    regions,
    provinceId,
    cityId,
    districtId,
    onChange,
    error,
    shakeKey,
    disabled = false
}) => {
    // 过滤出省份
    const provinces = useMemo(() => regions.filter(r => r.regionLevel === 1), [regions]);

    // 过滤出城市：若已选省份，则过滤该省下的市；否则展示全量市
    const cities = useMemo(() => {
        if (!provinceId) return regions.filter(r => r.regionLevel === 2);
        return regions.filter(r => r.parentCode === provinceId && r.regionLevel === 2);
    }, [regions, provinceId]);

    // 过滤出区县：若已选城市，则过滤该市下的区县；否则展示全量区县
    const districts = useMemo(() => {
        if (!cityId) return regions.filter(r => r.regionLevel === 3);
        return regions.filter(r => r.parentCode === cityId && r.regionLevel === 3);
    }, [regions, cityId]);

    // 核心逻辑：根据当前选中的地区 Code，自动推导所有的上级 Code
    const handleRegionChange = (level: number, selectedCode: string) => {
        if (!selectedCode) {
            // 清除逻辑：清除当前级及所有下级
            if (level === 1) onChange({ provinceId: '', cityId: '', districtId: '', regionId: '' });
            else if (level === 2) onChange({ provinceId, cityId: '', districtId: '', regionId: provinceId });
            else onChange({ provinceId, cityId, districtId: '', regionId: cityId });
            return;
        }

        const current = regions.find(r => r.regionCode === selectedCode);
        if (!current) return;

        let newProvinceId = provinceId;
        let newCityId = cityId;
        let newDistrictId = districtId;

        // 统一处理填充逻辑
        if (current.regionLevel === 1) {
            newProvinceId = current.regionCode;
            newCityId = '';
            newDistrictId = '';
        } else if (current.regionLevel === 2) {
            newProvinceId = current.parentCode || '';
            newCityId = current.regionCode;
            newDistrictId = '';
        } else if (current.regionLevel === 3) {
            newDistrictId = current.regionCode;
            newCityId = current.parentCode || '';
            const parentCity = regions.find(r => r.regionCode === current.parentCode);
            if (parentCity) {
                newProvinceId = parentCity.parentCode || '';
            }
        }

        onChange({
            provinceId: newProvinceId,
            cityId: newCityId,
            districtId: newDistrictId,
            regionId: selectedCode
        });
    };

    // 辅助函数：仅获取纯名称（用于输入框内显示）
    const getSimpleLabel = (option: Region) => option.regionName;

    // 辅助函数：获取带路径的名称（用于下拉列表搜索和展示）
    const getEnrichedLabel = (option: Region) => {
        if (option.regionLevel === 1) return option.regionName;
        if (option.regionLevel === 2) {
            const parent = regions.find(r => r.regionCode === option.parentCode);
            return parent ? `${option.regionName} [${parent.regionName}]` : option.regionName;
        }
        if (option.regionLevel === 3) {
            const parent = regions.find(r => r.regionCode === option.parentCode);
            if (parent) {
                const grandParent = regions.find(r => r.regionCode === parent.parentCode);
                return grandParent ? `${option.regionName} [${parent.regionName}, ${grandParent.regionName}]` : `${option.regionName} [${parent.regionName}]`;
            }
        }
        return option.regionName;
    };

    const shakeAnimation = error ? {
        animation: `shake-${shakeKey} 0.4s 1 linear`,
        [`@keyframes shake-${shakeKey}`]: {
            '0%': { transform: 'translate(3px, 0)' },
            '25%': { transform: 'translate(-3px, 0)' },
            '50%': { transform: 'translate(3px, 0)' },
            '75%': { transform: 'translate(-3px, 0)' },
            '100%': { transform: 'translate(0, 0)' },
        }
    } : {};

    return (
        <Stack direction="row" spacing={1} sx={shakeAnimation}>
            <FormControl fullWidth size="small" sx={{ flex: 1 }} error={error && !provinceId}>
                <Autocomplete
                    size="small"
                    disabled={disabled}
                    options={provinces}
                    getOptionLabel={getSimpleLabel}
                    value={provinces.find(p => p.regionCode === provinceId) || null}
                    onChange={(_, val) => handleRegionChange(1, val ? val.regionCode : '')}
                    isOptionEqualToValue={(option, value) => option.regionCode === value.regionCode}
                    renderInput={(params) => <TextField {...params} variant="outlined" placeholder="省份" error={error && !provinceId} />}
                />
            </FormControl>

            <FormControl fullWidth size="small" sx={{ flex: 1 }}>
                <Autocomplete
                    size="small"
                    disabled={disabled}
                    options={cities}
                    noOptionsText="无匹配结果"
                    getOptionLabel={getSimpleLabel}
                    value={cities.find(c => c.regionCode === cityId) || null}
                    onChange={(_, val) => handleRegionChange(2, val ? val.regionCode : '')}
                    isOptionEqualToValue={(option, value) => option.regionCode === value.regionCode}
                    renderOption={(props, option) => (
                        <Box component="li" {...props} key={option.regionCode}>
                            {getEnrichedLabel(option)}
                        </Box>
                    )}
                    renderInput={(params) => <TextField {...params} variant="outlined" placeholder="城市" />}
                />
            </FormControl>

            <FormControl fullWidth size="small" sx={{ flex: 1 }}>
                <Autocomplete
                    size="small"
                    disabled={disabled}
                    options={districts}
                    noOptionsText="无匹配结果"
                    getOptionLabel={getSimpleLabel}
                    value={districts.find(d => d.regionCode === districtId) || null}
                    onChange={(_, val) => handleRegionChange(3, val ? val.regionCode : '')}
                    isOptionEqualToValue={(option, value) => option.regionCode === value.regionCode}
                    renderOption={(props, option) => (
                        <Box component="li" {...props} key={option.regionCode}>
                            {getEnrichedLabel(option)}
                        </Box>
                    )}
                    renderInput={(params) => <TextField {...params} variant="outlined" placeholder="区县" />}
                />
            </FormControl>
        </Stack>
    );
};

export default RegionCascader;
