/**
 * @file src/utils/auditLogMapper.ts
 * @description 提供审计日志中 JSON 字段到中文标签的映射，支持业务模块（用户、服务器、客户等）的字段转换。
 * @modification
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释并对齐路径。
 */

const FIELD_MAP: Record<string, string> = {
    // 基础元数据
    ip_address: 'IP 地址',
    user_agent: '浏览器/客户端',
    method: '请求方法',
    path: '接口路径',
    status: '执行状态',
    error: '错误信息',
    queries: '查询参数',
    body: '请求主体',

    // 业务字段 - 用户模块
    username: '用户名',
    nickname: '昵称',
    password: '密码',
    oldPassword: '原密码',
    email: '电子邮箱',
    phoneNumber: '联系电话',

    // 业务字段 - 服务器模块
    serverName: '服务器名称',
    ipAddress: 'IP 地址',
    ip: 'IP 地址',
    role: '服务器角色',
    usageNote: '用途备注',
    processorModel: '处理器型号',
    memoryValue: '内存数值',
    memoryUnit: '内存单位',

    // 业务字段 - 客户模块
    customerName: '客户名称',
    contactPerson: '联系人',
    contactPhone: '联系电话',
    regionId: '区域编码',

    // 业务字段 - 项目模块
    projectName: '项目名称',
    description: '项目描述',
    deploymentType: '部署类型',

    // 业务字段 - 审计/日志
    action: '操作行为',
    details: '详情描述',
    createdAt: '创建时间',

    // 业务字段 - 系统代码
    codeType: '字典分类',
    codeLabel: '显示名称',
    codeValue: '键值',
    remark: '备注说明',

    // 其他通用
    id: 'ID',
    status_label: '状态',
};

/**
 * 根据 Key 获取中文标签，如果不存在映射则返回 Key 本身
 */
export const getFieldLabel = (key: string): string => {
    return FIELD_MAP[key] || key;
};

/**
 * 格式化复杂的 Value (如处理布尔值、空值等)
 */
export const formatValue = (value: unknown): string => {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'boolean') return value ? '是' : '否';
    if (typeof value === 'object') {
        try {
            return JSON.stringify(value, null, 2);
        } catch (_e) {
            return '[Object]';
        }
    }
    return String(value);
};
