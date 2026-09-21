import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ClrInputModule } from '@clr/angular/forms/input';
import { ClrSelectModule } from '@clr/angular/forms/select';
import { ClrFormsModule } from '@clr/angular/forms';
import { ProjectSearchParams } from './projects-api.service';
import { SysCodeApiService, SysCodeRow } from '../settings/sys-code-api.service';

@Component({
  selector: 'app-projects-search-form',
  standalone: true,
  imports: [FormsModule, ClrInputModule, ClrSelectModule, ClrFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .search-form { display: flex; flex-direction: column; gap: .5rem; }
      ::ng-deep .search-form clr-input-container,
      ::ng-deep .search-form clr-select-container,
      ::ng-deep .search-form .clr-form-control {
        margin-top: 0 !important;
        width: 100%;
        max-width: 100%;
      }
      ::ng-deep .search-form .clr-control-container,
      ::ng-deep .search-form .clr-input-wrapper,
      ::ng-deep .search-form .clr-select-wrapper {
        width: 100% !important;
        max-width: 100% !important;
      }
      ::ng-deep .search-form .clr-input,
      ::ng-deep .search-form .clr-select {
        width: 100% !important;
        max-width: 100% !important;
      }
      ::ng-deep .search-form clr-input-container,
      ::ng-deep .search-form clr-select-container {
        display: flex;
        flex-direction: column;
      }
      ::ng-deep .search-form .clr-input,
      ::ng-deep .search-form .clr-select,
      ::ng-deep .search-form input[type='date'] {
        display: flex;
      }
    `
  ],
  template: `
    <div class="search-form">
      <clr-input-container>
        <label>客户名称</label>
        <input clrInput [ngModel]="values().customerName" (ngModelChange)="updateField('customerName', $event)" placeholder="请输入客户名称" />
      </clr-input-container>
      <clr-input-container>
        <label>项目名称</label>
        <input clrInput [ngModel]="values().projectName" (ngModelChange)="updateField('projectName', $event)" placeholder="请输入项目名称" />
      </clr-input-container>
      <clr-select-container>
        <label>部署类型</label>
        <select clrSelect [ngModel]="values().deploymentType" (ngModelChange)="updateField('deploymentType', $event)">
          <option value="">全部</option>
          @for (type of deploymentTypes(); track type.codeValue) {
            <option [value]="type.codeValue">{{ type.codeLabel }}</option>
          }
        </select>
      </clr-select-container>
    </div>
  `
})
export class ProjectsSearchFormComponent implements OnInit {
  readonly values = input.required<ProjectSearchParams>();
  readonly onChange = input.required<(v: ProjectSearchParams) => void>();
  readonly deploymentTypes = signal<SysCodeRow[]>([]);

  private readonly sysCodeApi = inject(SysCodeApiService);

  async ngOnInit(): Promise<void> {
    this.deploymentTypes.set(await this.sysCodeApi.getByType('project_deployment_type'));
  }

  updateField(field: keyof ProjectSearchParams, value: string): void {
    this.onChange()({ ...this.values(), [field]: value });
  }
}
