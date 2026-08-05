/**
 * @file src/api/securityApi.ts
 * @description 安全管理相关的 API 封装，提供密钥轮转等操作。
 */
'use client';

import api from './index';

/** 密钥轮转结果 */
export interface RotateResult {
    /** 扫描的数据总数 */
    total: number;
    /** 成功迁移到新密钥的数量 */
    migrated: number;
    /** 已经是当前主密钥加密的数量 */
    alreadyCurrent: number;
    /** 迁移失败的数量 */
    failed: number;
    /** 操作结果提示信息 */
    message: string;
}

export const securityApi = {
    /** 执行密钥轮转，将所有旧密钥加密的数据迁移到当前主密钥 */
    rotateKeys: async (): Promise<RotateResult> => {
        return api<RotateResult>('/security/rotate-keys', {
            method: 'POST',
        });
    },
};
