/**
 * @file src/types/customer.ts
 * @description 定义了客户（Customer）相关的业务数据结构。
 * @modification
 * - [Refactor]: 移除 regionId，改用 regionCode (行政区划代码) 进行关联展示。
 */

export interface CustomerRow {
    id: string;
    customerName: string;
    contactPerson: string;
    contactPhone: string;
    note: string;
    createdAt: string;
    regionCode: string;
    regionName: string;
}
