import React from 'react';
import { Box, Typography, TextField, InputAdornment, Autocomplete, type Theme } from '@mui/material';
import { getCommonTextFieldStyles } from './DetailField';

interface UnitSelectFieldProps {
    label: string;
    value: number | string;
    unit: 'GB' | 'TB';
    isEditing: boolean;
    onValueChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onUnitChange: (_: React.SyntheticEvent, newValue: 'GB' | 'TB') => void;
}

/**
 * 带单位选择的输入字段（优化：React.memo）
 */
const UnitSelectField = React.memo(({
    label,
    value,
    unit,
    isEditing,
    onValueChange,
    onUnitChange,
}: UnitSelectFieldProps) => {
    return (
        <Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, pl: '14px' }}>
                {label}
            </Typography>
            <TextField
                fullWidth
                variant="outlined"
                size="small"
                value={value}
                onChange={onValueChange}
                InputProps={{
                    readOnly: !isEditing,
                    endAdornment: (
                        <InputAdornment position="end">
                            {isEditing ? (
                                <Autocomplete
                                    size="small"
                                    options={['GB', 'TB'] as const}
                                    value={unit}
                                    disableClearable
                                    onChange={onUnitChange}
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            variant="standard"
                                            InputProps={{
                                                ...params.InputProps,
                                                disableUnderline: true,
                                                sx: {
                                                    py: 0,
                                                    fontSize: '0.875rem',
                                                    width: 60,
                                                    cursor: 'pointer'
                                                }
                                            }}
                                        />
                                    )}
                                />
                            ) : (
                                <Typography variant="body2" sx={{ mr: 1 }}>
                                    {unit}
                                </Typography>
                            )}
                        </InputAdornment>
                    )
                }}
                sx={(theme: Theme) => getCommonTextFieldStyles(isEditing, theme)}
            />
        </Box>
    );
});

UnitSelectField.displayName = 'UnitSelectField';

export default UnitSelectField;
