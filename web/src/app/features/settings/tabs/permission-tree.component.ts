import { ChangeDetectorRef, inject, 
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
} from '@angular/core';
import { ClrIcon } from '@clr/angular';
import { ClrTreeViewModule, ClrSelectedState } from '@clr/angular/data/tree-view';
import { PermissionRow } from '../permission-api.service';

export interface TreeNode {
  id: string;
  isGroup: boolean;
  name: string;
  code?: string;
  children: TreeNode[];
  originalPermission?: PermissionRow;
  selected: ClrSelectedState;
  expanded: boolean;
}

@Component({
  selector: 'app-permission-tree',
  standalone: true,
  imports: [ClrIcon, ClrTreeViewModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="permission-tree-container" [class.disabled]="disabled()">
      <clr-tree>
        <ng-container *clrRecursiveFor="let node of treeData(); getChildren: getChildren">
          <clr-tree-node
            [(clrSelected)]="node.selected"
            [(clrExpanded)]="node.expanded"
            [clrExpandable]="node.isGroup ? false : undefined"
            (clrSelectedChange)="onSelectionChange(node, $event)">
            <div class="node-content">
              @if (node.isGroup) {
                <cds-icon shape="folder" size="16" solid class="group-icon"></cds-icon>
              }
              <div class="node-label">
                <span class="node-name">{{ node.name }}</span>
                @if (!node.isGroup) {
                  <span class="node-code">{{ node.code }}</span>
                }
              </div>
            </div>
          </clr-tree-node>
        </ng-container>
      </clr-tree>
    </div>
  `,
  styles: [`
    .permission-tree-container {
      width: 100%;
    }
    .permission-tree-container.disabled {
      opacity: 0.6;
      pointer-events: none;
    }
    .node-content {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .group-icon {
      color: var(--cds-global-color-blue-500, #0072a3);
    }
    .node-label {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .node-name {
      font-size: var(--app-p2-font-size, 0.65rem);
      font-weight: 500;
      color: var(--cds-global-color-gray-800, #222222);
    }
    .node-code {
      font-size: var(--app-caption-font-size, 0.55rem);
      color: var(--cds-global-color-gray-500, #6a6a6a);
    }
  `],
})
export class PermissionTreeComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  readonly permissions = input.required<PermissionRow[]>();
  readonly checkedIds = input.required<Set<string>>();
  readonly disabled = input(false);

  readonly checkedIdsChange = output<Set<string>>();

  readonly treeData = computed(() => {
    const perms = this.permissions();
    const nodeMap = new Map<string, TreeNode>();
    
    // First pass: create nodes for all permissions
    for (const p of perms) {
      nodeMap.set(p.permissionId, {
        id: p.permissionId,
        isGroup: false,
        name: p.name,
        code: p.code,
        children: [],
        originalPermission: p,
        selected: ClrSelectedState.UNSELECTED,
        expanded: false
      });
    }

    // Second pass: build hierarchy for permissions
    for (const p of perms) {
      if (p.parentId && nodeMap.has(p.parentId)) {
        nodeMap.get(p.parentId)!.children.push(nodeMap.get(p.permissionId)!);
      }
    }

    // Find roots (permissions without a valid parentId)
    const permRoots = perms
      .filter((p) => !p.parentId || !nodeMap.has(p.parentId))
      .map((p) => nodeMap.get(p.permissionId)!);

    // Group roots by groupId
    const groupMap = new Map<string, TreeNode>();
    for (const root of permRoots) {
      const gId = root.originalPermission!.groupId;
      if (!groupMap.has(gId)) {
        groupMap.set(gId, {
          id: 'group_' + gId,
          isGroup: true,
          name: root.originalPermission!.groupName,
          children: [],
          selected: ClrSelectedState.UNSELECTED,
          expanded: true
        });
      }
      groupMap.get(gId)!.children.push(root);
    }

    return Array.from(groupMap.values()).sort((a, b) => a.id.localeCompare(b.id));
  });

  constructor() {
    effect(() => {
      const checked = this.checkedIds();
      const roots = this.treeData();
      
      const traverse = (node: TreeNode): ClrSelectedState => {
        if (node.children.length === 0) {
          const state = !node.isGroup && checked.has(node.id) 
            ? ClrSelectedState.SELECTED 
            : ClrSelectedState.UNSELECTED;
          node.selected = state;
          return state;
        }
        
        let allSelected = true;
        let someSelected = false;
        let indeterminate = false;
        
        for (const child of node.children) {
          const childState = traverse(child);
          if (childState === ClrSelectedState.SELECTED) someSelected = true;
          else if (childState === ClrSelectedState.UNSELECTED) allSelected = false;
          else if (childState === ClrSelectedState.INDETERMINATE) {
             someSelected = true;
             allSelected = false;
             indeterminate = true;
          }
        }
        
        let state = ClrSelectedState.UNSELECTED;
        if (allSelected) state = ClrSelectedState.SELECTED;
        else if (someSelected || indeterminate) state = ClrSelectedState.INDETERMINATE;
        
        node.selected = state;
        return state;
      };
      
      for (const root of roots) traverse(root);
      this.cdr.markForCheck();
    });
  }

  onSelectionChange(node: TreeNode, state: ClrSelectedState): void {
    if (this.disabled()) return;
    
    const isChecked = state === ClrSelectedState.SELECTED;
    const checked = new Set(this.checkedIds());
    
    const toggleNodeAndDescendants = (n: TreeNode, check: boolean) => {
      if (!n.isGroup) {
        if (check) checked.add(n.id);
        else checked.delete(n.id);
      }
      for (const child of n.children) toggleNodeAndDescendants(child, check);
    };

    toggleNodeAndDescendants(node, isChecked);
    this.checkedIdsChange.emit(checked);
  }

  getChildren = (node: TreeNode): TreeNode[] => {
    return node.children;
  };
}
