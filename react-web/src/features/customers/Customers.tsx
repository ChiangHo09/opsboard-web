/**
 * @file src/features/customers/Customers.tsx
 * @description 客户信息页面。
 * @modification
 *   - [Refactor]: 使用 BaseListPage 重构，大幅简化代码。
 */
'use client';

import { type JSX, type ComponentType } from 'react';
import { customersApi, type CustomerRow } from '@/api';
import TooltipCell from '@/components/ui/TooltipCell';
import { type ColumnConfig } from '@/components/ui/ClickableTableRow';
import BaseListPage from '@/components/ui/BaseListPage';
import { useAuth } from '@/hooks/useAuth';

import CustomerSearchForm, { type CustomerSearchValues } from './components/CustomerSearchForm';
import CustomerDetailContent, { type CustomerDetailContentProps } from './components/CustomerDetailContent';

const desktopColumns: ColumnConfig<CustomerRow>[] = [
    { id: 'regionCode', label: '行政区域代码', sx: { width: '150px' }, renderCell: (r: CustomerRow) => <TooltipCell>{r.regionCode}</TooltipCell> },
    { id: 'regionName', label: '地区', sx: { width: '150px' }, renderCell: (r: CustomerRow) => <TooltipCell>{r.regionName}</TooltipCell> },
    { id: 'customerName', label: '客户名称', sx: { width: '250px' }, renderCell: (r: CustomerRow) => <TooltipCell>{r.customerName}</TooltipCell> },
    { id: 'contactPerson', label: '联系人', sx: { width: '150px' }, renderCell: (r: CustomerRow) => <TooltipCell>{r.contactPerson}</TooltipCell> },
    { id: 'note', label: '备注', renderCell: (r: CustomerRow) => <TooltipCell>{r.note}</TooltipCell> },
];

const mobileColumns: ColumnConfig<CustomerRow>[] = [
    { id: 'customerName', label: '客户名称', sx: { width: '150px' }, renderCell: (r: CustomerRow) => <TooltipCell>{r.customerName}</TooltipCell> },
    { id: 'contactPerson', label: '联系人', sx: { width: '130px' }, renderCell: (r: CustomerRow) => <TooltipCell>{r.contactPerson}</TooltipCell> },
];

const CUSTOMERS_QUERY_KEY_BASE = ['customers', 'list'];

const initialSearchParams: CustomerSearchValues = {
    customerName: '',
    regionName: '',
    contactPerson: '',
};

const Customers = (): JSX.Element => {
    const { hasPermission } = useAuth();

    return (
        <BaseListPage<CustomerRow, CustomerDetailContentProps, CustomerSearchValues, 'customerId'>
            title="客户"
            queryKeyBase={CUSTOMERS_QUERY_KEY_BASE}
            paramName="customerId"
            desktopColumns={desktopColumns}
            mobileColumns={mobileColumns}
            fetchData={customersApi.fetchAll}
            deleteItem={customersApi.deleteById}
            // 客户列表暂不支持导出
            canExport={false}
            SearchFormComponent={CustomerSearchForm}
            DetailContentComponent={CustomerDetailContent as unknown as ComponentType<CustomerDetailContentProps>}
            initialSearchParams={initialSearchParams}
            canAdd={hasPermission('customer:create')}
            canDelete={hasPermission('customer:delete')}
            canViewDetail={hasPermission('customer:view_detail')}
        />
    );
}

export default Customers;
