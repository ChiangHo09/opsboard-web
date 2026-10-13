import { EnvironmentInjector } from '@angular/core';
import { PERMISSIONS } from '../auth/permissions';
import { stripHtml } from '../../shared/utils/strip-html';
import { ChangelogApiService, ChangelogRow } from '../../features/changelog/changelog-api.service';
import { MaintenanceApiService, MaintenanceRow } from '../../features/maintenance/maintenance-api.service';
import { TicketApiService, TicketRow } from '../../features/tickets/ticket-api.service';
import { TodosApiService, TodoRow } from '../../features/todos/todos-api.service';
import { CustomersApiService, CustomerRow } from '../../features/customers/customers-api.service';
import { ProjectsApiService, ProjectRow } from '../../features/projects/projects-api.service';
import { ServersApiService, ServerRow } from '../../features/servers/servers-api.service';

export const GLOBAL_SEARCH_PAGE_SIZE = 5;

export interface GlobalSearchItem {
  id: string;
  title: string;
  subtitle: string;
}

export interface GlobalSearchGroup {
  moduleId: string;
  label: string;
  route: string;
  total: number;
  items: GlobalSearchItem[];
}

export interface GlobalSearchModuleDef {
  moduleId: string;
  label: string;
  route: string;
  permission: string;
  fetch(keyword: string, injector?: EnvironmentInjector): Promise<{ data: unknown[]; total: number }>;
  toItem(row: never): GlobalSearchItem;
}

export function createGlobalSearchRegistry(injector?: EnvironmentInjector): GlobalSearchModuleDef[] {
  return [
    {
      moduleId: 'changelog',
      label: '更新日志',
      route: '/app/changelog',
      permission: PERMISSIONS.CHANGELOG_VIEW,
      fetch: (keyword, fetchInjector) => {
        const changelogApi = (fetchInjector ?? injector)!.get(ChangelogApiService);
        return changelogApi.fetchAll(1, GLOBAL_SEARCH_PAGE_SIZE, {
          customerName: '',
          updateType: '',
          status: '',
          startTime: '',
          endTime: '',
          updateContent: '',
          keyword
        });
      },
      toItem: (row: ChangelogRow) => ({
        id: row.id,
        title: row.customerName,
        subtitle: stripHtml(row.updateContent)
      })
    },
    {
      moduleId: 'maintenance',
      label: '维护任务',
      route: '/app/maintenance',
      permission: PERMISSIONS.MAINTENANCE_VIEW,
      fetch: (keyword, fetchInjector) => {
        const maintenanceApi = (fetchInjector ?? injector)!.get(MaintenanceApiService);
        return maintenanceApi.fetchAll(1, GLOBAL_SEARCH_PAGE_SIZE, {
          target: '',
          type: '',
          status: '',
          startTime: '',
          endTime: '',
          keyword
        });
      },
      toItem: (row: MaintenanceRow) => ({
        id: row.id,
        title: row.taskName || row.target,
        subtitle: row.customerName
      })
    },
    {
      moduleId: 'tickets',
      label: '工单',
      route: '/app/tickets',
      permission: PERMISSIONS.TICKET_VIEW,
      fetch: (keyword, fetchInjector) => {
        const ticketApi = (fetchInjector ?? injector)!.get(TicketApiService);
        return ticketApi.fetchAll(1, GLOBAL_SEARCH_PAGE_SIZE, {
          customerName: '',
          ticketType: '',
          status: '',
          startTime: '',
          endTime: '',
          keyword
        });
      },
      toItem: (row: TicketRow) => ({
        id: row.id,
        title: row.customerName,
        subtitle: stripHtml(row.operationContent)
      })
    },
    {
      moduleId: 'todos',
      label: '待办事项',
      route: '/app/todos',
      permission: PERMISSIONS.TODO_VIEW,
      fetch: (keyword, fetchInjector) => {
        const todosApi = (fetchInjector ?? injector)!.get(TodosApiService);
        return todosApi.fetchAll(1, GLOBAL_SEARCH_PAGE_SIZE, {
          customerName: '',
          status: '',
          keyword
        });
      },
      toItem: (row: TodoRow) => ({
        id: row.id,
        title: row.customerName,
        subtitle: stripHtml(row.content)
      })
    },
    {
      moduleId: 'customers',
      label: '客户',
      route: '/app/customers',
      permission: PERMISSIONS.CUSTOMER_VIEW,
      fetch: (keyword, fetchInjector) => {
        const customersApi = (fetchInjector ?? injector)!.get(CustomersApiService);
        return customersApi.fetchAll(1, GLOBAL_SEARCH_PAGE_SIZE, {
          regionName: '',
          customerName: '',
          contactPerson: '',
          keyword
        });
      },
      toItem: (row: CustomerRow) => ({
        id: row.id,
        title: row.customerName,
        subtitle: [row.regionName, row.contactPerson].filter(Boolean).join(' / ')
      })
    },
    {
      moduleId: 'projects',
      label: '项目',
      route: '/app/projects',
      permission: PERMISSIONS.PROJECT_VIEW,
      fetch: (keyword, fetchInjector) => {
        const projectsApi = (fetchInjector ?? injector)!.get(ProjectsApiService);
        return projectsApi.fetchAll(1, GLOBAL_SEARCH_PAGE_SIZE, {
          customerName: '',
          projectName: '',
          deploymentType: '',
          keyword
        });
      },
      toItem: (row: ProjectRow) => ({
        id: row.id,
        title: row.projectName,
        subtitle: row.customerName
      })
    },
    {
      moduleId: 'servers',
      label: '服务器',
      route: '/app/servers',
      permission: PERMISSIONS.SERVER_VIEW,
      fetch: (keyword, fetchInjector) => {
        const serversApi = (fetchInjector ?? injector)!.get(ServersApiService);
        return serversApi.fetchAll(1, GLOBAL_SEARCH_PAGE_SIZE, {
          customerName: '',
          serverName: '',
          ip: '',
          role: '',
          status: '',
          keyword
        });
      },
      toItem: (row: ServerRow) => ({
        id: row.id,
        title: row.serverName,
        subtitle: [row.ip, row.customerName].filter(Boolean).join(' / ')
      })
    }
  ];
}
