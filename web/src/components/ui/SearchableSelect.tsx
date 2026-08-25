/**
 * @file src/components/ui/SearchableSelect.tsx
 * @description 一个通用的、支持搜索的下拉选择组件。
 * @modification
 *   - [修复]: 移除 'use client' 指令。
 *     由于此组件仅被其他 Client Component (如 ServerDetailContent) 引用，
 *     移除 'use client' 可以避免 Next.js 将其视为 Client Entry，从而绕过对 props 序列化的严格检查。
 *     只要父组件是 Client Component，MUI 组件就能正常工作。
 *   - [修复]: 修正 ESLint 警告，将未使用的参数重命名为以 `_` 开头。
 */

import { Autocomplete, TextField, CircularProgress } from '@mui/material';
import type { JSX } from 'react';

interface SearchableSelectProps<T> {
    label: string;
    placeholder?: string;
    value: T | null;
    onChange: (_newValue: T | null) => void;
    options: T[];
    loading?: boolean;
    getOptionLabel: (_option: T) => string;
    isOptionEqualToValue: (_option: T, _value: T) => boolean;
    disabled?: boolean;
    error?: boolean;
    shakeKey?: number;
}

export const SearchableSelect = <T extends object>({
    label,
    placeholder,
    value,
    onChange,
    options,
    loading = false,
    getOptionLabel,
    isOptionEqualToValue,
    disabled = false,
    error = false,
    shakeKey,
}: SearchableSelectProps<T>): JSX.Element => {
    return (
        <Autocomplete
            fullWidth
            disabled={disabled}
            value={value}
            onChange={(_, newValue) => {
                onChange(newValue);
            }}
            options={options}
            loading={loading}
            getOptionLabel={getOptionLabel}
            isOptionEqualToValue={isOptionEqualToValue}
            sx={error && shakeKey ? {
                animation: `shake-${shakeKey} 0.4s 1 linear`,
                [`@keyframes shake-${shakeKey}`]: {
                    '0%': { transform: 'translate(3px, 0)' },
                    '25%': { transform: 'translate(-3px, 0)' },
                    '50%': { transform: 'translate(3px, 0)' },
                    '75%': { transform: 'translate(-3px, 0)' },
                    '100%': { transform: 'translate(0, 0)' },
                }
            } : undefined}
            renderInput={(params) => (
                <TextField
                    {...params}
                    label={label}
                    placeholder={placeholder}
                    variant="outlined"
                    size="small"
                    error={error}
                    sx={error ? {
                        '& .MuiOutlinedInput-root': {
                            '& fieldset': { borderColor: 'error.main !important' },
                            '&:hover fieldset': { borderColor: 'error.main !important' },
                            '&.Mui-focused fieldset': { borderColor: 'error.main !important' },
                        }
                    } : undefined}
                    InputProps={{
                        ...params.InputProps,
                        endAdornment: (
                            <>
                                {loading ? <CircularProgress color="inherit" size={20} /> : null}
                                {params.InputProps.endAdornment}
                            </>
                        ),
                    }}
                />
            )}
        />
    );
};
