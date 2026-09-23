import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { ClrIcon } from '@clr/angular';
import { ClrTreeViewModule, ClrSelectedState } from '@clr/angular/data/tree-view';
import { PermissionRow } from '../permission-api.service';

export interface PermissionNode extends PermissionRow {
  children: PermissionNode[];
}

@Component({
  selector: 'app-permission-tree',
  standalone: true,
  imports: [ClrIcon, ClrTreeViewModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="permission-tree" [class.disabled]="disabled()">
      @for (group of groupedTrees(); track group.groupId) {
        <div class="tree-group">
          <div class="group-header">
            <cds-icon shape="folder" size="16"></cds-icon>
            <span class="group-name">{{ group.groupName }}</span>
          </div>
          <clr-tree>
            <ng-container *clrRecursiveFor="let node of group.nodes; getChildren: getChildren; let level = level; trackBy: trackByNode">
              <clr-tree-node
                [clrSelected]="getSelectionState(node)"
                (clrSelectedChange)="onSelectionChange(node, $event)">
                <div class="node-content">
                  <div class="node-label">
                    <span class="node-name">{{ node.name }}</span>
                    <span class="node-code">{{ node.code }}</span>
                  </div>
                </div>
              </clr-tree-node>
            </ng-container>
          </clr-tree>
        </div>
      }
    </div>
  `,
  styles: [`
    .permission-tree {
      display: flex;
      flex-direction: column;
      gap: var(--app-spacing-5, 1.25rem);
    }

    .permission-tree.disabled {
      opacity: 0.6;
      pointer-events: none;
    }

    .tree-group {
      border: 1px solid var(--cds-global-color-gray-200, #e0e0e0);
      border-radius: var(--clr-basemap-border-radius, 0.25rem);
      overflow: hidden;
    }

    .group-header {
      display: flex;
      align-items: center;
      gap: var(--app-spacing-3, 0.75rem);
      padding: var(--app-spacing-3, 0.75rem) var(--app-spacing-4, 1rem);
      background: var(--cds-global-color-gray-50, #f5f5f5);
      border-bottom: 1px solid var(--cds-global-color-gray-200, #e0e0e0);
      font-weight: 600;
      font-size: var(--app-p3-font-size, 0.65rem);
      color: var(--cds-global-color-gray-700, #333333);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .group-name {
      line-height: 1;
    }

    .node-content {
      display: flex;
      align-items: center;
      gap: var(--app-spacing-3, 0.75rem);
      padding: var(--app-spacing-1, 0.25rem) 0;
    }

    .node-label {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .node-name {
      font-size: var(--app-p2-font-size, 0.6rem);
      font-weight: 500;
      color: var(--cds-global-color-gray-800, #222222);
      line-height: 1.3;
    }

    .node-code {
      font-size: var(--app-caption-font-size, 0.55rem);
      color: var(--cds-global-color-gray-500, #6a6a6a);
      line-height: 1.3;
    }
  `],
})
export class PermissionTreeComponent {
  readonly permissions = input.required<PermissionRow[]>();
  readonly checkedIds = input.required<Set<string>>();
  readonly disabled = input(false);

  readonly checkedIdsChange = output<Set<string>>();

  private readonly _indeterminateMap = signal<Map<string, boolean>>(new Map());

  readonly indeterminateMap = this._indeterminateMap.asReadonly();

  readonly groupedTrees = computed(() => {
    const perms = this.permissions();
    const nodeMap = new Map<string, PermissionNode>();
    for (const p of perms) {
      nodeMap.set(p.permissionId, { ...p, children: [] });
    }
    for (const p of perms) {
      if (p.parentId && nodeMap.has(p.parentId)) {
        nodeMap.get(p.parentId)!.children.push(nodeMap.get(p.permissionId)!);
      }
    }
    const roots = perms
      .filter((p) => !p.parentId || !nodeMap.has(p.parentId))
      .map((p) => nodeMap.get(p.permissionId)!);

    const groupMap = new Map<string, { groupName: string; groupId: string; nodes: PermissionNode[] }>();
    for (const root of roots) {
      const existing = groupMap.get(root.groupId);
      if (existing) {
        existing.nodes.push(root);
      } else {
        groupMap.set(root.groupId, {
          groupName: root.groupName,
          groupId: root.groupId,
          nodes: [root],
        });
      }
    }
    return Array.from(groupMap.values()).sort((a, b) => a.groupId.localeCompare(b.groupId));
  });

  constructor() {
    effect(() => {
      const checked = this.checkedIds();
      const map = new Map<string, boolean>();
      const groups = this.groupedTrees();
      for (const group of groups) {
        for (const root of group.nodes) {
          this.computeIndeterminate(root, checked, map);
        }
      }
      this._indeterminateMap.set(map);
    });
  }

  getSelectionState(node: PermissionNode): ClrSelectedState {
    const isIndeterminate = this.indeterminateMap().get(node.permissionId);
    if (isIndeterminate) {
      return ClrSelectedState.INDETERMINATE;
    }
    return this.checkedIds().has(node.permissionId) ? ClrSelectedState.SELECTED : ClrSelectedState.UNSELECTED;
  }

  onSelectionChange(node: PermissionNode, state: ClrSelectedState): void {
    if (this.disabled()) return;
    
    const isChecked = state === ClrSelectedState.SELECTED;
    const checked = this.checkedIds();
    const childIds = this.getAllChildIds(node);
    const newSet = new Set<string>(checked);

    if (!isChecked) {
      newSet.delete(node.permissionId);
      for (const id of childIds) {
        newSet.delete(id);
      }
    } else {
      newSet.add(node.permissionId);
      for (const id of childIds) {
        newSet.add(id);
      }
    }
    this.checkedIdsChange.emit(newSet);
  }

  trackByNode(_index: number, node: PermissionNode): string {
    return node.permissionId;
  }

  getChildren = (node: PermissionNode): PermissionNode[] => {
    return node.children;
  };

  private getAllChildIds(node: PermissionNode): string[] {
    const ids: string[] = [];
    for (const child of node.children) {
      ids.push(child.permissionId);
      ids.push(...this.getAllChildIds(child));
    }
    return ids;
  }

  private computeIndeterminate(
    node: PermissionNode,
    checked: Set<string>,
    map: Map<string, boolean>
  ): void {
    const childIds = this.getAllChildIds(node);
    if (childIds.length === 0) {
      return;
    }
    const allChecked = childIds.every((id) => checked.has(id));
    const someChecked = childIds.some((id) => checked.has(id)) || checked.has(node.permissionId);
    if (someChecked && !allChecked) {
      map.set(node.permissionId, true);
    }
    for (const child of node.children) {
      this.computeIndeterminate(child, checked, map);
    }
  }
}
