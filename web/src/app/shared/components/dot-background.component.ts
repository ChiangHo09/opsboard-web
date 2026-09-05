import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  afterNextRender,
  viewChild,
  ElementRef
} from '@angular/core';

interface Particle {
  x: number;
  y: number;
  size: number;
  speedX: number;
  speedY: number;
  opacity: number;
  color: string;
}

const PARTICLE_COLORS = [
  'rgba(0, 114, 163, 0.6)',
  'rgba(0, 114, 163, 0.4)',
  'rgba(73, 175, 208, 0.5)',
  'rgba(29, 115, 166, 0.5)',
  'rgba(200, 230, 255, 0.5)',
  'rgba(255, 255, 255, 0.7)',
];

@Component({
  selector: 'app-dot-background',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'position:absolute;inset:0;z-index:0;overflow:hidden' },
  template: `
    <canvas
      #canvas
      style="width:100%;height:100%;background:linear-gradient(135deg,#f0f5fa 0%,#e4eef7 50%,#dce8f4 100%)"
    ></canvas>
  `
})
export class DotBackgroundComponent implements OnDestroy {
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  private animationId = 0;
  private particles: Particle[] = [];
  private width = 0;
  private height = 0;
  private ctx: CanvasRenderingContext2D | null = null;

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

    this.resize();
    this.animate();
    window.addEventListener('resize', this.onResize);
  }

  private readonly onResize = (): void => {
    this.resize();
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
    this.initParticles();
  }

  private initParticles(): void {
    this.particles = [];
    const count = Math.floor((this.width * this.height) / 3000);
    for (let i = 0; i < count; i++) {
      this.particles.push(this.createParticle());
    }
  }

  private createParticle(): Particle {
    return {
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      size: Math.random() * 3 + 1,
      speedX: (Math.random() - 0.5) * 0.3,
      speedY: (Math.random() - 0.5) * 0.3,
      opacity: Math.random() * 0.5 + 0.2,
      color: PARTICLE_COLORS[Math.floor(Math.random() * PARTICLE_COLORS.length)],
    };
  }

  private animate = (): void => {
    const ctx = this.ctx;
    if (!ctx) return;

    ctx.clearRect(0, 0, this.width, this.height);

    for (const p of this.particles) {
      p.x += p.speedX;
      p.y += p.speedY;
      if (p.x < 0) p.x = this.width;
      if (p.x > this.width) p.x = 0;
      if (p.y < 0) p.y = this.height;
      if (p.y > this.height) p.y = 0;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.opacity;
      ctx.fill();
    }

    this.drawConnections(ctx);
    ctx.globalAlpha = 1;

    this.animationId = requestAnimationFrame(this.animate);
  };

  private drawConnections(ctx: CanvasRenderingContext2D): void {
    const maxDist = 100;
    ctx.lineWidth = 0.5;
    for (let i = 0; i < this.particles.length; i++) {
      for (let j = i + 1; j < this.particles.length; j++) {
        const dx = this.particles[i].x - this.particles[j].x;
        const dy = this.particles[i].y - this.particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < maxDist) {
          ctx.beginPath();
          ctx.moveTo(this.particles[i].x, this.particles[i].y);
          ctx.lineTo(this.particles[j].x, this.particles[j].y);
          ctx.strokeStyle = `rgba(0, 114, 163, ${(1 - dist / maxDist) * 0.2})`;
          ctx.globalAlpha = 1;
          ctx.stroke();
        }
      }
    }
  }
}
