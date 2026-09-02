/**
 * @file src/contexts/LayoutContext.tsx
 * @description 提供全局布局相关的状态管理，包括面板、弹窗、响应式状态及未保存回退拦截。
 * @modification
 * - [Refactor]: 简化 isMobile 逻辑并移除服务端状态混合。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释。
 */
'use client';

import { createContext, useState, useContext, useMemo, useCallback, type ReactNode, useEffect, type JSX } from 'react';
import { useTheme } from '@mui/material/styles';
import { useMediaQuery } from '@mui/material';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { usePathname } from 'next/navigation';

// 1. 定义 Context 类型
interface LayoutStateContextType {
    isPanelOpen: boolean;
    panelContent: ReactNode | null;
    panelFooter: ReactNode | null;
    panelTitle: string;
    panelWidth: number;
    isMobile: boolean;
    isModalOpen: boolean;
    modalContent: ReactNode | null;
    onModalClose: (() => void) | null;
    modalMaxWidth?: number | string;
    modalMaxHeight?: number | string;
    unsavedChanges: boolean;
}

interface LayoutDispatchContextType {
    togglePanel: () => void;
    closePanel: () => void;
    setPanelContent: (content: ReactNode | null) => void;
    setPanelFooter: (footer: ReactNode | null) => void;
    setPanelTitle: (title: string) => void;
    setPanelWidth: (width: number) => void;
    setIsModalOpen: (isOpen: boolean) => void;
    setModalConfig: (config: {
        content: ReactNode | null;
        onClose: (() => void) | null;
        maxWidth?: number | string;
        maxHeight?: number | string;
    }) => void;
    setUnsavedChanges: (unsaved: boolean) => void;
    requireConfirmation: (action?: () => void) => Promise<boolean>;
}

// 2. 创建 Context
const LayoutStateContext = createContext<LayoutStateContextType | undefined>(undefined);
const LayoutDispatchContext = createContext<LayoutDispatchContextType | undefined>(undefined);

interface LayoutProviderProps {
    children: ReactNode;
    // initialIsMobile 属性已移除
}

// 具备搜索/筛选面板的模块前缀。仅在这些模块之间跳转时保留面板打开状态；
// 目标模块不具备面板能力时自动收起；源模块未打开时不主动展开。
const MODULES_WITH_SEARCH_PANEL: string[] = [
    '/app/changelog',
    '/app/tickets',
    '/app/projects',
    '/app/servers',
    '/app/maintenance',
    '/app/customers',
    '/app/settings',
];

// 3. 导出 Provider 组件
export const LayoutProvider = ({ children }: LayoutProviderProps): JSX.Element => {
    const [isPanelOpen, setIsPanelOpen] = useState<boolean>(false);
    const [panelContent, setPanelContent] = useState<ReactNode | null>(null);
    const [panelFooter, setPanelFooter] = useState<ReactNode | null>(null);
    const [panelTitle, setPanelTitle] = useState<string>('');
    const [panelWidth, setPanelWidth] = useState<number>(360);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalContent, setModalContent] = useState<ReactNode | null>(null);
    const [onModalClose, setOnModalClose] = useState<(() => void) | null>(null);
    const [modalMaxWidth, setModalMaxWidth] = useState<number | string | undefined>(undefined);
    const [modalMaxHeight, setModalMaxHeight] = useState<number | string | undefined>(undefined);
    const [unsavedChanges, setUnsavedChanges] = useState<boolean>(false);

    // 全局防误触状态
    const [showUnsavedWarning, setShowUnsavedWarning] = useState<boolean>(false);
    const [pendingResolve, setPendingResolve] = useState<((value: boolean) => void) | null>(null);
    const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

    const theme = useTheme();
    // 客户端实时检测，默认值为 false (桌面端优先，或根据设计选择)
    // 注意：在静态导出中，首屏 HTML 不知道屏幕尺寸。
    // 为了避免 hydration mismatch，useMediaQuery 默认在服务端返回 false (或 defaultMatches)
    const isMobile = useMediaQuery(theme.breakpoints.down('md'), { noSsr: true });

    // 路由切换时维护搜索面板状态：
    // - 跳转到的目标模块具备搜索面板：保留面板打开/关闭状态，内容由新页面通过自身 effect 注入。
    // - 目标模块不具备搜索面板：自动收起面板。
    // 注意：不在此处清空 panelContent/panelTitle。旧页面的 cleanup 已经清空，
    // 新页面的 effect 会重新注入。若父组件在此处再清空，会因 effect 执行顺序（子先父后）
    // 覆盖新页面刚注入的内容，导致生产环境面板卡在加载态。
    const pathname = usePathname();
    useEffect(() => {
        const targetHasPanel = MODULES_WITH_SEARCH_PANEL.some(prefix => pathname?.startsWith(prefix));
        if (!targetHasPanel) {
            setIsPanelOpen(false);
        }
    }, [pathname]);

    useEffect(() => {
        try {
            const item = window.localStorage.getItem('panelOpen');
            if (item) {
                setIsPanelOpen(JSON.parse(item));
            }
        } catch (error) {
            console.error(error);
        }
    }, []);

    useEffect(() => {
        try {
            window.localStorage.setItem('panelOpen', JSON.stringify(isPanelOpen));
        } catch (error) {
            console.error(error);
        }
    }, [isPanelOpen]);

    const togglePanel = useCallback(() => {
        setIsPanelOpen(prev => !prev);
    }, []);
    const closePanel = useCallback(() => {
        setIsPanelOpen(false);
    }, []);
    const setModalConfig = useCallback((config: {
        content: ReactNode | null;
        onClose: (() => void) | null;
        maxWidth?: number | string;
        maxHeight?: number | string;
    }) => {
        setModalContent(config.content);
        setOnModalClose(() => config.onClose);
        setModalMaxWidth(config.maxWidth);
        setModalMaxHeight(config.maxHeight);
    }, []);

    // [Robustness]: 拦截浏览器级别的物理刷新与关闭操作
    useEffect(() => {
        if (!unsavedChanges) return;

        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            // 在大部分现代浏览器中，设置 returnValue 会导致浏览器显示默认的确认对话框
            e.returnValue = '';
        };

        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, [unsavedChanges]);

    const requireConfirmation = useCallback((action?: () => void): Promise<boolean> => {
        return new Promise((resolve) => {
            if (unsavedChanges) {
                if (action) setPendingAction(() => action);
                setPendingResolve(() => resolve);
                setShowUnsavedWarning(true);
            } else {
                if (action) action();
                resolve(true);
            }
        });
    }, [unsavedChanges]);

    const handleConfirmDiscard = useCallback(() => {
        setShowUnsavedWarning(false);
        setUnsavedChanges(false);
        if (pendingAction) {
            pendingAction();
            setPendingAction(null);
        }
        if (pendingResolve) {
            pendingResolve(true);
            setPendingResolve(null);
        }
    }, [pendingAction, pendingResolve]);

    const handleCancelDiscard = useCallback(() => {
        setShowUnsavedWarning(false);
        setPendingAction(null);
        if (pendingResolve) {
            pendingResolve(false);
            setPendingResolve(null);
        }
    }, [pendingResolve]);

    const stateValue = useMemo<LayoutStateContextType>(() => ({
        isPanelOpen, panelContent, panelFooter, panelTitle, panelWidth, isMobile,
        isModalOpen, modalContent, onModalClose, modalMaxWidth, modalMaxHeight, unsavedChanges
    }), [
        isPanelOpen, panelContent, panelFooter, panelTitle, panelWidth, isMobile,
        isModalOpen, modalContent, onModalClose, modalMaxWidth, modalMaxHeight, unsavedChanges
    ]);

    const dispatchValue = useMemo<LayoutDispatchContextType>(() => ({
        togglePanel,
        closePanel,
        setPanelContent,
        setPanelFooter,
        setPanelTitle,
        setPanelWidth,
        setIsModalOpen,
        setModalConfig,
        setUnsavedChanges,
        requireConfirmation,
    }), [togglePanel, closePanel, setModalConfig, setPanelContent, setPanelFooter, setPanelTitle, setPanelWidth, setIsModalOpen, requireConfirmation]);

    return (
        <LayoutStateContext.Provider value={stateValue}>
            <LayoutDispatchContext.Provider value={dispatchValue}>
                {children}
                <ConfirmDialog
                    open={showUnsavedWarning}
                    title="未保存的更改"
                    content="继续退出将丢失未保存的更改"
                    confirmText="退出"
                    cancelText="继续编辑"
                    severity="warning"
                    confirmColor="error"
                    onConfirm={handleConfirmDiscard}
                    onCancel={handleCancelDiscard}
                />
            </LayoutDispatchContext.Provider>
        </LayoutStateContext.Provider>
    );
};

// 4. 导出 Hooks
export const useLayoutState = (): LayoutStateContextType => {
    const context = useContext(LayoutStateContext);
    if (!context) {
        throw new Error('useLayoutState 必须在 LayoutProvider 内部使用');
    }
    return context;
};

export const useLayoutDispatch = (): LayoutDispatchContextType => {
    const context = useContext(LayoutDispatchContext);
    if (!context) {
        throw new Error('useLayoutDispatch 必须在 LayoutProvider 内部使用');
    }
    return context;
};

export const useLayout = (): LayoutStateContextType & LayoutDispatchContextType => {
    return {
        ...useLayoutState(),
        ...useLayoutDispatch(),
    };
};

/**
 * Hook: 获取未保存更改提示的 Promise 化调用
 * @returns (() => Promise<boolean>) 返回 true 表示用户执意要关闭/离开，返回 false 表示用户取消动作（留下来继续编辑）
 */
export const useUnsavedChangesWarning = () => {
    const { requireConfirmation } = useLayout();

    return useCallback((): Promise<boolean> => {
        return requireConfirmation();
    }, [requireConfirmation]);
};
