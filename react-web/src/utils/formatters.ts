/**
 * @file src/utils/formatters.ts
 * @description 提供全应用范围内可复用的数据格式化工具函数。
 * @modification
 *   - [Refactor]: 提取 `parseDate` 辅助函数以复用逻辑。
 *   - [Feature]: 新增 `formatDate` 函数，用于仅格式化日期 (YYYY/MM/DD)，适用于数据库字段为 DATE 类型的场景。
 */
import { type GoNullString } from '@/api';

/**
 * 内部辅助函数：尝试将输入解析为有效的 Date 对象
 */
const parseDate = (input: string | GoNullString | null | undefined): Date | null => {
    if (typeof input === 'object' && input !== null) {
        if (!input.Valid || !input.String) {
            return null;
        }
        input = input.String;
    }

    if (!input || typeof input !== 'string') {
        return null;
    }

    const date = new Date(input);
    if (isNaN(date.getTime())) {
        return null;
    }
    return date;
};

/**
 * 将输入格式化为 "YYYY/MM/DD HH:mm:ss"
 */
export const formatDateTime = (dateTimeInput: string | GoNullString | null | undefined, placeholder: string = '-'): string => {
    const date = parseDate(dateTimeInput);
    if (!date) return placeholder;

    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const seconds = date.getSeconds().toString().padStart(2, '0');

    return `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
};

/**
 * 将输入格式化为 "YYYY/MM/DD" (仅日期)
 */
export const formatDate = (dateInput: string | GoNullString | null | undefined, placeholder: string = '-'): string => {
    const date = parseDate(dateInput);
    if (!date) return placeholder;

    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');

    return `${year}/${month}/${day}`;
};
