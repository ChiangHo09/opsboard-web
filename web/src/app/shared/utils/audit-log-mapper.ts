const FIELD_MAP: Record<string, string> = {
  ip_address: 'IP 地址',
  user_agent: '浏览器/客户端',
  method: '请求方法',
  path: '接口路径',
  status: '执行状态',
  error: '错误信息',
  queries: '查询参数',
  body: '请求主体',
  username: '用户名',
  nickname: '昵称',
  password: '密码',
  oldPassword: '原密码',
  email: '电子邮箱',
  phoneNumber: '联系电话',
  serverName: '服务器名称',
  ipAddress: 'IP 地址',
  ip: 'IP 地址',
  role: '服务器角色',
  usageNote: '用途备注',
  processorModel: '处理器型号',
  memoryValue: '内存数值',
  memoryUnit: '内存单位',
  customerName: '客户名称',
  contactPerson: '联系人',
  contactPhone: '联系电话',
  regionId: '区域编码',
  projectName: '项目名称',
  description: '项目描述',
  deploymentType: '部署类型',
  action: '操作行为',
  details: '详情描述',
  createdAt: '创建时间',
  codeType: '字典分类',
  codeLabel: '显示名称',
  codeValue: '键值',
  remark: '备注说明',
  id: 'ID',
  status_label: '状态'
};

export const getFieldLabel = (key: string): string => {
  return FIELD_MAP[key] || key;
};

export const formatValue = (value: unknown): string => {
  if (value === null || value === undefined) return '-';
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return '[Object]';
    }
  }
  return String(value);
};
