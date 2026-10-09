import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  afterNextRender,
  viewChild,
  ElementRef
} from '@angular/core';

interface Cell {
  x: number;
  y: number;
  size: number;
  baseOpacity: number;
  opacity: number;
  phase: number;
  pulseSpeed: number;
  color: string;
  isNode: boolean;
  isDataFlow: boolean;
  clusterId: number;
  flowX: number;
  flowY: number;
}

interface Cluster {
  cx: number;
  cy: number;
  radius: number;
}

const CELL_COLORS = [
  'rgba(150, 155, 162, 0.85)',
  'rgba(155, 160, 168, 0.7)',
  'rgba(140, 146, 154, 0.75)',
  'rgba(135, 141, 149, 0.8)',
  'rgba(120, 126, 134, 0.7)',
  'rgba(175, 180, 188, 0.55)',
];

const NODE_COLORS = [
  'rgba(120, 126, 134, 0.95)',
  'rgba(150, 155, 162, 0.9)',
  'rgba(135, 141, 149, 0.95)',
];

const GRID_SIZE = 28;

@Component({
  selector: 'app-dot-background',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'position:absolute;inset:0;z-index:0;overflow:hidden' },
  template: `
    <canvas
      #canvas
      style="width:100%;height:100%;background:linear-gradient(135deg,#fcfcfd 0%,#f6f6f8 50%,#efeff2 100%)"
    ></canvas>
  `
})
export class DotBackgroundComponent implements OnDestroy {
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  private animationId = 0;
  private cells: Cell[] = [];
  private clusters: Cluster[] = [];
  private width = 0;
  private height = 0;
  private ctx: CanvasRenderingContext2D | null = null;
  private time = 0;
  private gridCols = 0;
  private gridRows = 0;
  /** 系统开启「减弱动态效果」时不启动 rAF 动画循环，仅绘制静态帧（01-H） */
  private reducedMotion = false;

  constructor() {
    afterNextRender(() => {
      this.init();
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.animationId);
    window.removeEventListener('resize', this.onResize);
  }

  private init(): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return;

    this.ctx = canvas.getContext('2d');
    if (!this.ctx) return;

    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize();
    if (this.reducedMotion) {
      this.drawFrame();
    } else {
      this.animate();
    }
    window.addEventListener('resize', this.onResize);
  }

  private readonly onResize = (): void => {
    this.resize();
    if (this.reducedMotion) {
      // 静态模式下重随机后需重绘一帧
      this.drawFrame();
    }
  };

  private resize(): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas || !this.ctx) return;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;

    canvas.width = this.width * dpr;
    canvas.height = this.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.gridCols = Math.ceil(this.width / GRID_SIZE);
    this.gridRows = Math.ceil(this.height / GRID_SIZE);
    this.initCells();
  }

  private initCells(): void {
    this.cells = [];
    const cellCount = Math.floor((this.gridCols * this.gridRows) * 0.42);

    const clusterCount = Math.max(5, Math.floor(cellCount / 20));
    this.clusters = [];
    for (let i = 0; i < clusterCount; i++) {
      this.clusters.push({
        cx: Math.random() * this.width,
        cy: Math.random() * this.height,
        radius: 90 + Math.random() * 140,
      });
    }

    for (let i = 0; i < cellCount; i++) {
      this.cells.push(this.createCell(i % clusterCount));
    }
  }

  private createCell(clusterId: number): Cell {
    const cluster = this.clusters[clusterId];
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.abs(this.gaussianRandom()) * cluster.radius;
    const cx = cluster.cx + Math.cos(angle) * dist;
    const cy = cluster.cy + Math.sin(angle) * dist;

    const gridX = Math.max(0, Math.min(this.gridCols - 1, Math.round(cx / GRID_SIZE)));
    const gridY = Math.max(0, Math.min(this.gridRows - 1, Math.round(cy / GRID_SIZE)));

    const isNode = Math.random() < 0.1;
    const isDataFlow = !isNode && Math.random() < 0.2;
    const baseOpacity = isNode
      ? Math.random() * 0.3 + 0.6
      : isDataFlow
        ? Math.random() * 0.4 + 0.5
        : Math.random() * 0.3 + 0.25;

    const direction = Math.random() < 0.5 ? 'h' : 'v';
    const speed = isDataFlow
      ? 0.3 + Math.random() * 0.5
      : isNode
        ? 0.05 + Math.random() * 0.1
        : 0.1 + Math.random() * 0.2;

    return {
      x: gridX * GRID_SIZE,
      y: gridY * GRID_SIZE,
      size: isNode ? 8 + Math.random() * 4 : 3 + Math.random() * 4,
      baseOpacity,
      opacity: baseOpacity,
      phase: Math.random() * Math.PI * 2,
      pulseSpeed: isDataFlow ? 0.03 + Math.random() * 0.05 : 0.006 + Math.random() * 0.01,
      color: isNode
        ? NODE_COLORS[Math.floor(Math.random() * NODE_COLORS.length)]
        : CELL_COLORS[Math.floor(Math.random() * CELL_COLORS.length)],
      isNode,
      isDataFlow,
      clusterId,
      flowX: direction === 'h' ? speed : 0,
      flowY: direction === 'v' ? speed : 0,
    };
  }

  private gaussianRandom(): number {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  /** 绘制一帧（静态渲染与动画共用） */
  private drawFrame = (): void => {
    const ctx = this.ctx;
    if (!ctx) return;

    this.time++;
    ctx.clearRect(0, 0, this.width, this.height);

    this.drawGridLines(ctx);

    for (const c of this.cells) {
      this.updateCell(c);
      this.drawCell(ctx, c);
    }

    this.drawConnections(ctx);
    ctx.globalAlpha = 1;
  };

  /** 动画循环：绘制并续帧（reduced-motion 模式下不调用） */
  private animate = (): void => {
    this.drawFrame();
    this.animationId = requestAnimationFrame(this.animate);
  };

  private drawGridLines(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = 'rgba(29, 115, 166, 0.05)';
    ctx.lineWidth = 0.5;
    ctx.globalAlpha = 1;

    for (let x = 0; x <= this.width; x += GRID_SIZE) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = 0; y <= this.height; y += GRID_SIZE) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }
  }

  private updateCell(c: Cell): void {
    c.phase += c.pulseSpeed;

    if (c.isDataFlow) {
      c.opacity = c.baseOpacity * (0.5 + 0.5 * Math.sin(c.phase * 3));
    } else {
      c.opacity = c.baseOpacity * (0.7 + 0.3 * Math.sin(c.phase));
    }

    c.x += c.flowX;
    c.y += c.flowY;

    if (c.x > this.width + GRID_SIZE) c.x = -GRID_SIZE;
    if (c.x < -GRID_SIZE) c.x = this.width + GRID_SIZE;
    if (c.y > this.height + GRID_SIZE) c.y = -GRID_SIZE;
    if (c.y < -GRID_SIZE) c.y = this.height + GRID_SIZE;
  }

  private drawCell(ctx: CanvasRenderingContext2D, c: Cell): void {
    const half = c.size / 2;
    const cx = c.x + GRID_SIZE / 2;
    const cy = c.y + GRID_SIZE / 2;

    if (c.isNode) {
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, c.size * 2.5);
      gradient.addColorStop(0, c.color);
      gradient.addColorStop(1, 'rgba(150, 155, 162, 0)');
      ctx.fillStyle = gradient;
      ctx.globalAlpha = c.opacity * 0.25;
      ctx.fillRect(cx - c.size * 2.5, cy - c.size * 2.5, c.size * 5, c.size * 5);
    }

    ctx.fillStyle = c.color;
    ctx.globalAlpha = c.opacity;
    ctx.fillRect(cx - half, cy - half, c.size, c.size);
  }

  private drawConnections(ctx: CanvasRenderingContext2D): void {
    const maxDist = GRID_SIZE * 4;
    for (let i = 0; i < this.cells.length; i++) {
      for (let j = i + 1; j < this.cells.length; j++) {
        const a = this.cells[i];
        const b = this.cells[j];
        if (a.clusterId !== b.clusterId) continue;

        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > maxDist) continue;

        const strength = 1 - dist / maxDist;
        const ax = a.x + GRID_SIZE / 2;
        const ay = a.y + GRID_SIZE / 2;
        const bx = b.x + GRID_SIZE / 2;
        const by = b.y + GRID_SIZE / 2;

        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, ay);
        ctx.lineTo(bx, by);
        ctx.lineWidth = 0.4 + strength * 1.0;
        ctx.strokeStyle = `rgba(125, 145, 163, ${strength * 0.4})`;
        ctx.globalAlpha = 1;
        ctx.stroke();
      }
    }
  }
}
