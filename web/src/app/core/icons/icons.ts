import {
  ClarityIcons,
  IconShapeTuple,
  angleDoubleIcon,
  angleIcon,
  banIcon,
  barChartIcon,
  bellIcon,
  blockQuoteIcon,
  blocksGroupIcon,
  boldIcon,
  bulletListIcon,
  bundleIcon,
  calendarIcon,
  checkCircleIcon,
  clipboardIcon,
  codeIcon,
  cogIcon,
  computerIcon,
  connectIcon,
  downloadIcon,
  errorStandardIcon,
  exclamationCircleIcon,
  exclamationTriangleIcon,
  eyeIcon,
  filterIcon,
  flaskIcon,
  folderIcon,
  historyIcon,
  hostIcon,
  infoCircleIcon,
  infoStandardIcon,
  italicIcon,
  keyIcon,
  layersIcon,
  lockIcon,
  logoutIcon,
  minusCircleIcon,
  minusIcon,
  noteIcon,
  numberListIcon,
  pauseIcon,
  pencilIcon,
  playIcon,
  plusIcon,
  printerIcon,
  rackServerIcon,
  redoIcon,
  refreshIcon,
  scriptScheduleIcon,
  searchIcon,
  shieldIcon,
  stepForward2Icon,
  stopIcon,
  storageIcon,
  strikethroughIcon,
  successStandardIcon,
  tableIcon,
  tasksIcon,
  textIcon,
  timesIcon,
  trashIcon,
  undoIcon,
  userIcon,
  usersIcon,
  vmwAppIcon,
  warningStandardIcon,
} from '@clr/angular/icon';

/**
 * warning 图标在 Clarity 内部作为 exclamation-triangle 的别名。
 * 为满足按需加载并在 template 中直接使用 <cds-icon shape="warning">，
 * 此处显式构建以 'warning' 为名的 IconShapeTuple。
 */
export const warningIcon: IconShapeTuple = ['warning', exclamationTriangleIcon[1]];

/**
 * 全站按需图标定义列表（包含数据网格 overlay 行操作按钮所用的
 * note-edit / pencil / printer / pause / play / minus-circle / success-standard 等图标）
 */
export const APP_ICONS: IconShapeTuple[] = [
  angleIcon,
  angleDoubleIcon,
  banIcon,
  barChartIcon,
  bellIcon,
  blockQuoteIcon,
  blocksGroupIcon,
  boldIcon,
  bulletListIcon,
  bundleIcon,
  calendarIcon,
  checkCircleIcon,
  clipboardIcon,
  codeIcon,
  cogIcon,
  computerIcon,
  connectIcon,
  downloadIcon,
  errorStandardIcon,
  exclamationCircleIcon,
  eyeIcon,
  filterIcon,
  flaskIcon,
  folderIcon,
  historyIcon,
  hostIcon,
  infoCircleIcon,
  infoStandardIcon,
  italicIcon,
  keyIcon,
  layersIcon,
  lockIcon,
  logoutIcon,
  minusCircleIcon,
  minusIcon,
  noteIcon,
  numberListIcon,
  pauseIcon,
  pencilIcon,
  playIcon,
  plusIcon,
  printerIcon,
  rackServerIcon,
  redoIcon,
  refreshIcon,
  scriptScheduleIcon,
  searchIcon,
  shieldIcon,
  stepForward2Icon,
  stopIcon,
  storageIcon,
  strikethroughIcon,
  successStandardIcon,
  tableIcon,
  tasksIcon,
  textIcon,
  timesIcon,
  trashIcon,
  undoIcon,
  userIcon,
  usersIcon,
  vmwAppIcon,
  warningIcon,
  warningStandardIcon,
];

let iconsRegistered = false;

/**
 * 注册全站所需的 Clarity 图标。
 * 替代全量集合 loadCoreIconSet / loadEssentialIconSet / loadTechnologyIconSet / loadChartIconSet，
 * 实现真正的按需摇树与首屏减重。
 *
 * 注意：未注册的 shape 会回退到 Clarity 的 `unknown` 图标（三个跳动的圆点），
 * 视觉上等同于「一直加载中」，因此模板中新增 shape 时必须同步在此登记。
 */
export function registerAppIcons(): void {
  if (iconsRegistered) {
    return;
  }
  ClarityIcons.addIcons(...APP_ICONS);
  // 补齐 Clarity 官方别名映射：close 是 times 的别名（模板多处使用），
  // note-edit 是 note 的别名（数据网格 overlay 的编辑按钮使用）。
  // 另补业务侧沿用的语义名：database / format / edit 在 Clarity 中没有同名图标，
  // 分别映射到 storage / text / pencil，避免回退为 unknown 的加载态。
  ClarityIcons.addAliases(
    ['times', ['close']],
    ['note', ['note-edit']],
    ['storage', ['database']],
    ['text', ['format']],
    ['pencil', ['edit']],
  );
  iconsRegistered = true;
}
