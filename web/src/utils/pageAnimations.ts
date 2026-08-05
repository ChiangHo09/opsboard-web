/**
 * @file src/utils/pageAnimations.ts
 * @description 定义应用程序中用于页面和面板切换的动画变体（Variants）和过渡（Transition）配置。
 * @modification
 * - [Refactor]: 确认并加固动画配置的正确性与可读性。
 * - [2026-03-10] [Cleanup]: 按照规范补全 JSDoc 头部注释并对齐路径。
 */

// 从 'framer-motion' 库中导入所需的类型。
// - Variants: 用于定义组件在不同动画状态（如 initial, animate, exit）下的样式集合。
// - Transition: 用于定义动画的过渡属性，如持续时间、缓动函数等。
import { type Variants, type Transition } from 'framer-motion';

/**
 * pageVariants 常量:
 * 定义了页面或面板在不同生命周期阶段（初始、动画中、退出）的视觉状态。
 * 这些变体将应用于 Framer Motion 的 `motion` 组件，以控制其动画行为。
 *
 * @type {Variants}
 */
export const pageVariants: Variants = {
    /**
     * initial 状态:
     * 定义组件在动画开始前的初始视觉状态。
     * - 当组件首次挂载或进入视图时，它将从这个状态开始动画。
     */
    initial: {
        opacity: 0, // 设置初始透明度为 0，表示组件是完全透明的（不可见）。
        y: 20       // 设置初始 Y 轴位置向下偏移 20 像素。这会使得组件从下方“滑入”。
    },
    /**
     * animate 状态:
     * 定义组件在动画进行中的目标视觉状态。
     * - 当组件进入视图或动画开始时，它将从 `initial` 状态过渡到这个状态。
     */
    animate: {
        opacity: 1, // 设置目标透明度为 1，表示组件是完全不透明的（完全可见）。
        y: 0        // 设置目标 Y 轴位置为 0，表示组件回到其原始的垂直位置。
    },
    /**
     * exit 状态:
     * 定义组件在动画退出（卸载）时的最终视觉状态。
     * - 当组件即将从 DOM 中移除时（通常需要被 `AnimatePresence` 包裹），它将从当前状态过渡到这个状态。
     */
    exit: {
        opacity: 0, // 设置退出时的透明度为 0，表示组件将逐渐消失。
        y: -20      // 设置退出时的 Y 轴位置向上偏移 20 像素。这会使得组件向上方“滑出”。
    },
};

/**
 * pageTransition 常量:
 * 定义了 `pageVariants` 之间过渡的动画属性，如持续时间（duration）和缓动函数（ease）。
 *
 * @type {Transition}
 */
export const pageTransition: Transition = {
    duration: 0.28, // 动画持续时间，单位为秒。
    // 0.28 秒是一个相对较快的过渡，既能显示动画效果，又不会让用户等待过久。
    ease: [0.4, 0, 0.2, 1], // 缓动函数，使用一个四点贝塞尔曲线（cubic-bezier）来定义动画的速度曲线。
    // 这个特定的曲线 [0.4, 0, 0.2, 1] 是 Material Design 中常用的“减速曲线”或“标准曲线”。
    // 它表示动画开始时速度较快，然后逐渐减速，在结束时达到最慢，给人一种自然、流畅的感觉。
};