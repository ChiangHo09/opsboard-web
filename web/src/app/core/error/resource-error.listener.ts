import { sendErrorReport } from './error-report.service';

const RESOURCE_TAGS = new Set(['SCRIPT', 'LINK', 'IMG', 'AUDIO', 'VIDEO', 'SOURCE', 'TRACK']);

let installed = false;
let warnReporter: ((message: string) => void) | undefined;

/**
 * 资源加载错误监听（capture 阶段）：
 * - 资源加载失败不冒泡，须在 capture 阶段于 window 收齐（chunk/字体/图片 404 留证）
 * - 运行时 JS 异常（ErrorEvent 且 target 为 window）交由 GlobalErrorHandler，避免重复上报
 * - 仅 warning 上报、不弹 toast（资源 404 不打扰用户）
 * - 可选传入 warn 回调记录上报失败（与 ErrorReportService 的 warn 通道一致）
 */
export function installResourceErrorListener(warn?: (message: string) => void): void {
  if (installed) return;
  installed = true;
  warnReporter = warn;
  window.addEventListener('error', handleResourceError, true);
}

function handleResourceError(event: Event): void {
  if (event instanceof ErrorEvent && event.target === window) return;
  const target = event.target;
  if (!(target instanceof Element)) return;
  const tagName = target.tagName;
  if (!RESOURCE_TAGS.has(tagName)) return;
  const url = resolveResourceUrl(target);
  if (!url) return;
  sendErrorReport({
    level: 'warning',
    message: `资源加载失败: ${tagName} ${url}`,
    apiPath: url,
    context: JSON.stringify({ url, tagName, type: event.type }),
  }, warnReporter ? { warn: warnReporter } : undefined);
}

function resolveResourceUrl(target: Element): string {
  if (target instanceof HTMLLinkElement) return target.href;
  if ('src' in target && typeof target.src === 'string') return target.src;
  return '';
}
