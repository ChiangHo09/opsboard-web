/**
 * @file src/utils/__tests__/formatters.test.ts
 * @description 日期格式化工具函数的单元测试。
 */

import { formatDateTime, formatDate } from '../formatters';
import { type GoNullString } from '@/api';

describe('formatters', () => {
    describe('formatDateTime', () => {
        test('formats standard ISO string correctly', () => {
            const input = '2023-10-27T10:20:30Z';
            // 注意：new Date() 会根据本地时区解析。为了测试稳定性，我们检查部分内容
            const result = formatDateTime(input);
            expect(result).toMatch(/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}$/);
            expect(result).toContain('2023/10/27');
        });

        test('formats valid GoNullString correctly', () => {
            // 使用中午时间避免时区跨天干扰
            const input: GoNullString = { String: '2023-12-31T12:00:00Z', Valid: true };
            const result = formatDateTime(input);
            expect(result).toContain('2023/12/31');
            expect(result).toContain('20:00:00'); // UTC 12:00 + 8h
        });

        test('returns placeholder for invalid GoNullString', () => {
            const input: GoNullString = { String: '', Valid: false };
            expect(formatDateTime(input)).toBe('-');
            expect(formatDateTime(input, 'N/A')).toBe('N/A');
        });

        test('returns placeholder for null or undefined', () => {
            expect(formatDateTime(null)).toBe('-');
            expect(formatDateTime(undefined)).toBe('-');
        });

        test('returns placeholder for invalid date string', () => {
            expect(formatDateTime('not-a-date')).toBe('-');
        });
    });

    describe('formatDate', () => {
        test('formats only date part correctly', () => {
            const input = '2023-10-27T10:20:30Z';
            const result = formatDate(input);
            expect(result).toBe('2023/10/27');
        });

        test('formats valid GoNullString correctly', () => {
            const input: GoNullString = { String: '2024-01-01', Valid: true };
            expect(formatDate(input)).toBe('2024/01/01');
        });

        test('returns placeholder for invalid inputs', () => {
            expect(formatDate(null)).toBe('-');
            expect(formatDate({ String: '', Valid: false })).toBe('-');
        });
    });
});
