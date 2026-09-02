declare module '*.svg' {
    import * as React from 'react';
    export const ReactComponent: React.FunctionComponent<React.SVGProps<SVGSVGElement>>;
    const src: string;
    const exportObj = { src };
    export default exportObj;
}

// 移除 *.jpg 和 *.png 的 declare module，
// 因为 next-env.d.ts 已经引入了 next/image-types/global，
// 那里提供了完整的 StaticImageData 定义。
