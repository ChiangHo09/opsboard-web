import {
  Directive,
  InjectionToken,
  OnDestroy,
  OnInit,
  TemplateRef,
  inject,
} from '@angular/core';

/**
 * 「tab 内容把操作按钮提升到页面页头」通用机制（Action Hoisting）。
 *
 * 用法：外层 tabs 页面组件在页面页头放 `<app-page-header-actions>`，并提供
 * `TAB_ACTIONS_CONTEXT`（实现把已注册模板渲染到页头右侧）。各 tab 组件在自己模板中
 * 声明 `<ng-template appTabActions> …按钮… </ng-template>`，指令自动完成注册/注销，
 * 切 tab 销毁时按钮随之移除，无需手写 viewChild/effect/ngOnDestroy 样板。
 */
export interface TabActionsContext {
  registerActionsTemplate: (template: TemplateRef<unknown>) => void;
  unregisterActionsTemplate: (template: TemplateRef<unknown>) => void;
}

export const TAB_ACTIONS_CONTEXT = new InjectionToken<TabActionsContext>(
  'TAB_ACTIONS_CONTEXT'
);

@Directive({
  selector: 'ng-template[appTabActions]',
  standalone: true,
})
export class TabActionsDirective implements OnInit, OnDestroy {
  private readonly template = inject(TemplateRef) as TemplateRef<unknown>;
  private readonly context = inject(TAB_ACTIONS_CONTEXT, { optional: true });
  private registered = false;

  ngOnInit(): void {
    if (this.context) {
      this.context.registerActionsTemplate(this.template);
      this.registered = true;
    }
  }

  ngOnDestroy(): void {
    if (this.registered && this.context) {
      this.context.unregisterActionsTemplate(this.template);
      this.registered = false;
    }
  }
}
