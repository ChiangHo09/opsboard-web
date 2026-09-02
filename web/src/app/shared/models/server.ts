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

export interface ServerDetail {
  id: number;
  customerId: number;
  customerIds: number[];
  customerName: string;
  serverName: string;
  ipAddress: string;
  role: string;
  usageNote: string;
  status: string;
  processorModel?: string;
  memory?: UnitValue;
  diskCapacity?: {
    total: UnitValue;
    partitions: Partition[];
  };
  hasHardware?: boolean;
  hasDisks?: boolean;
  createdAt: string;
  updatedAt: string;
  version?: number;
}
