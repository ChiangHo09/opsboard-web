/**
 * @file src/types/server.ts
 * @description 定义了服务器（Server）相关的业务数据结构，支持多客户关联与硬件信息展示。
 * @modification
 * - [Update]: 增加 customerIds 字段，支持多客户共用服务器。
 * - [2026-03-10] [Cleanup]: 规范化 JSDoc 头部路径与格式。
 */


export interface UnitValue {
    value: number | string;
    unit: 'GB' | 'TB';
}

export interface Partition {
    id: number;
    path: string;
    usedSpace: UnitValue;
    totalSpace: UnitValue;
}

export interface ServerRow {
    id: string;
    customerId: string;
    serverName: string;
    ip: string;
    role: string;
    note: string;
    status: string;
    createdAt: string;
    updatedAt: string;
    customerName: string;
}

/**
 * 单个服务器的完整详细信息类型。
 */
export interface ServerDetail {
    id: number;
    customerId: number;
    customerIds: number[]; // [New]: 支持多客户
    customerName: string;
    serverName: string;
    ipAddress: string;
    role: string;
    usageNote: string;
    status: string;
    processorModel?: string; // [New]: 硬件相关
    memory?: UnitValue;      // [New]: 硬件相关
    diskCapacity?: {         // [New]: 硬件相关
        total: UnitValue;
        partitions: Partition[];
    };
    hasHardware?: boolean;   // [New]: 后端是否存在硬件记录（用于缺失提示，不影响就地占位）
    hasDisks?: boolean;      // [New]: 后端是否存在磁盘分区记录（用于缺失提示）
    createdAt: string; // ISO 8601 date string
    updatedAt: string; // ISO 8601 date string or empty
    version?: number;
}
