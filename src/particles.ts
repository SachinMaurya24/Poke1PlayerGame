export type ExplosionElement = 'fire' | 'water' | 'grass' | 'fighting';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  glow?: boolean;
  additive?: boolean;
  type?: 'fire' | 'water' | 'smoke' | 'spark' | 'ring' | 'slash' | 'leaf' | 'aura' | 'streak';
  ringRadius?: number;
  ringMaxRadius?: number;
  length?: number;
}

export interface GroundMark {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface SlashArc {
  x: number;
  y: number;
  angle: number;
  color: string;
  radius: number;
  arcLength: number;
  life: number;
  maxLife: number;
}

export class ParticleSystem {
  private particles: Particle[] = [];
  private groundMarks: GroundMark[] = [];
  private slashArcs: SlashArc[] = [];

  public clear() {
    this.particles = [];
    this.groundMarks = [];
    this.slashArcs = [];
  }

  public update(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.type === 'smoke') {
        p.vy -= 14 * dt;
        p.radius += 6 * dt;
        p.vx *= 0.94;
      } else if (p.type === 'fire') {
        p.vy -= 24 * dt;
        p.radius = Math.max(0.8, p.radius - 12 * dt);
        p.vx *= 0.94;
      } else if (p.type === 'water') {
        p.vy += 45 * dt;
        p.vx *= 0.92;
        p.radius = Math.max(0.8, p.radius - 6 * dt);
      } else if (p.type === 'streak' || p.type === 'spark') {
        p.vx *= 0.9;
        p.vy *= 0.9;
      } else if (p.type === 'ring') {
        if (p.ringRadius !== undefined && p.ringMaxRadius !== undefined) {
          p.ringRadius += (p.ringMaxRadius - p.ringRadius) * Math.min(1, dt * 10);
        }
      }

      p.alpha = Math.max(0, p.life / p.maxLife);
    }

    for (let i = this.groundMarks.length - 1; i >= 0; i--) {
      const g = this.groundMarks[i];
      g.life -= dt;
      if (g.life <= 0) {
        this.groundMarks.splice(i, 1);
        continue;
      }
      g.alpha = Math.max(0, (g.life / g.maxLife) * 0.42);
    }

    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      const s = this.slashArcs[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.slashArcs.splice(i, 1);
        continue;
      }
    }
  }

  public emitFlame(x: number, y: number, vx: number, vy: number, scale: number = 1) {
    const colors = ['#fff3b0', '#facc15', '#fb923c', '#f97316', '#ef4444'];
    const count = Math.max(1, Math.floor(2 * scale));
    for (let i = 0; i < count; i++) {
      const angleOffset = (Math.random() - 0.5) * 0.45;
      const speed = Math.hypot(vx, vy) * (0.65 + Math.random() * 0.5) + 25;
      const baseAngle = Math.atan2(vy, vx) + angleOffset;
      const life = 0.16 + Math.random() * 0.16;

      this.particles.push({
        x: x + (Math.random() - 0.5) * 7,
        y: y + (Math.random() - 0.5) * 7,
        vx: Math.cos(baseAngle) * speed,
        vy: Math.sin(baseAngle) * speed,
        color: colors[Math.floor(Math.random() * colors.length)],
        radius: (2.2 + Math.random() * 2.8) * Math.min(scale, 1.4),
        alpha: 0.95,
        life,
        maxLife: life,
        glow: true,
        additive: true,
        type: Math.random() < 0.45 ? 'streak' : 'fire',
        length: 8 + Math.random() * 7,
      });
    }

    if (Math.random() < 0.18) {
      this.particles.push({
        x,
        y,
        vx: vx * 0.2 + (Math.random() - 0.5) * 16,
        vy: vy * 0.2 - 12,
        color: '#334155',
        radius: 3.5 * Math.min(scale, 1.3),
        alpha: 0.3,
        life: 0.35,
        maxLife: 0.35,
        type: 'smoke',
      });
    }
  }

  public emitWaterBurst(x: number, y: number, vx: number, vy: number, scale: number = 1) {
    const colors = ['#e0f2fe', '#7dd3fc', '#38bdf8', '#2563eb'];
    const count = Math.max(1, Math.floor(2 * scale));
    for (let i = 0; i < count; i++) {
      const angleOffset = (Math.random() - 0.5) * 0.65;
      const speed = Math.hypot(vx, vy) * (0.55 + Math.random() * 0.6) + 22;
      const baseAngle = Math.atan2(vy, vx) + angleOffset;
      const life = 0.16 + Math.random() * 0.18;

      this.particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(baseAngle) * speed,
        vy: Math.sin(baseAngle) * speed,
        color: colors[Math.floor(Math.random() * colors.length)],
        radius: (1.8 + Math.random() * 2.4) * Math.min(scale, 1.35),
        alpha: 0.9,
        life,
        maxLife: life,
        glow: true,
        additive: true,
        type: Math.random() < 0.55 ? 'streak' : 'water',
        length: 9 + Math.random() * 7,
      });
    }

    if (Math.random() < 0.16) {
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        color: '#7dd3fc',
        radius: 0,
        ringRadius: 4,
        ringMaxRadius: 18 * Math.min(scale, 1.4),
        alpha: 0.55,
        life: 0.24,
        maxLife: 0.24,
        additive: true,
        type: 'ring',
      });
    }
  }

  public emitLeafBurst(x: number, y: number, vx: number, vy: number, scale: number = 1) {
    const colors = ['#bbf7d0', '#4ade80', '#22c55e', '#facc15', '#f472b6'];
    const count = Math.max(1, Math.floor(2 * scale));
    for (let i = 0; i < count; i++) {
      const angleOffset = (Math.random() - 0.5) * 0.85;
      const speed = Math.hypot(vx, vy) * (0.55 + Math.random() * 0.6) + 20;
      const baseAngle = Math.atan2(vy, vx) + angleOffset;
      const life = 0.22 + Math.random() * 0.2;

      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(baseAngle) * speed,
        vy: Math.sin(baseAngle) * speed,
        color: colors[Math.floor(Math.random() * colors.length)],
        radius: (2.4 + Math.random() * 2.4) * Math.min(scale, 1.35),
        alpha: 0.92,
        life,
        maxLife: life,
        glow: true,
        type: 'leaf',
      });
    }
  }

  public emitAuraBurst(x: number, y: number, vx: number, vy: number, scale: number = 1) {
    const colors = ['#f0f9ff', '#7dd3fc', '#38bdf8', '#818cf8', '#a855f7'];
    const count = Math.max(1, Math.floor(2 * scale));
    for (let i = 0; i < count; i++) {
      const angleOffset = (Math.random() - 0.5) * 0.55;
      const speed = Math.hypot(vx, vy) * (0.65 + Math.random() * 0.55) + 30;
      const baseAngle = Math.atan2(vy, vx) + angleOffset;
      const life = 0.15 + Math.random() * 0.16;

      this.particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(baseAngle) * speed,
        vy: Math.sin(baseAngle) * speed,
        color: colors[Math.floor(Math.random() * colors.length)],
        radius: (1.8 + Math.random() * 2.2) * Math.min(scale, 1.35),
        alpha: 0.95,
        life,
        maxLife: life,
        glow: true,
        additive: true,
        type: 'streak',
        length: 10 + Math.random() * 8,
      });
    }
  }

  public emitSlashArc(x: number, y: number, angle: number, color: string = '#00ffff') {
    this.slashArcs.push({
      x,
      y,
      angle,
      color,
      radius: 46,
      arcLength: Math.PI * 0.78,
      life: 0.2,
      maxLife: 0.2,
    });

    for (let i = 0; i < 12; i++) {
      const sparkAngle = angle - Math.PI * 0.38 + (Math.PI * 0.76 * i) / 11;
      const dist = 34 + Math.random() * 14;
      const sx = x + Math.cos(sparkAngle) * dist;
      const sy = y + Math.sin(sparkAngle) * dist;

      this.particles.push({
        x: sx,
        y: sy,
        vx: Math.cos(sparkAngle) * (95 + Math.random() * 90),
        vy: Math.sin(sparkAngle) * (95 + Math.random() * 90),
        color: i % 2 === 0 ? '#ffffff' : color,
        radius: 2,
        alpha: 1,
        life: 0.18,
        maxLife: 0.18,
        glow: true,
        additive: true,
        type: 'streak',
        length: 12,
      });
    }
  }

  public emitExplosion(x: number, y: number, element: ExplosionElement = 'fire') {
    const palettes: Record<ExplosionElement, { colors: string[]; ring: string; mark: string; type: Particle['type'] }> = {
      fire: {
        colors: ['#ffffff', '#fef08a', '#fb923c', '#f97316', '#dc2626'],
        ring: '#facc15',
        mark: 'rgba(28, 12, 6, 0.58)',
        type: 'streak',
      },
      water: {
        colors: ['#ffffff', '#bae6fd', '#38bdf8', '#2563eb'],
        ring: '#7dd3fc',
        mark: 'rgba(14, 65, 110, 0.42)',
        type: 'streak',
      },
      grass: {
        colors: ['#fef9c3', '#bbf7d0', '#4ade80', '#16a34a', '#f472b6'],
        ring: '#86efac',
        mark: 'rgba(18, 68, 32, 0.48)',
        type: 'leaf',
      },
      fighting: {
        colors: ['#ffffff', '#e0f2fe', '#38bdf8', '#818cf8', '#c084fc'],
        ring: '#7dd3fc',
        mark: 'rgba(30, 41, 82, 0.48)',
        type: 'streak',
      },
    };

    const cfg = palettes[element] || palettes.fire;

    // Dual shockwave rings
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      color: cfg.ring,
      radius: 0,
      ringRadius: 8,
      ringMaxRadius: element === 'fire' ? 84 : 70,
      alpha: 1,
      life: 0.36,
      maxLife: 0.36,
      additive: true,
      type: 'ring',
    });

    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      color: '#ffffff',
      radius: 0,
      ringRadius: 4,
      ringMaxRadius: 44,
      alpha: 0.9,
      life: 0.22,
      maxLife: 0.22,
      additive: true,
      type: 'ring',
    });

    // Crisp radial sparks / leaves
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const speed = 90 + Math.random() * 210;
      const life = 0.22 + Math.random() * 0.28;

      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: cfg.colors[Math.floor(Math.random() * cfg.colors.length)],
        radius: 2.2 + Math.random() * 3.2,
        alpha: 1,
        life,
        maxLife: life,
        glow: true,
        additive: cfg.type !== 'leaf',
        type: cfg.type,
        length: 10 + Math.random() * 12,
      });
    }

    this.groundMarks.push({
      x,
      y,
      radius: 28 + Math.random() * 14,
      color: cfg.mark,
      alpha: 0.45,
      life: 5.5,
      maxLife: 5.5,
    });
  }

  public emitDashPuff(x: number, y: number, dirX: number, dirY: number, accentColor: string = '#38bdf8') {
    for (let i = 0; i < 9; i++) {
      const speed = 60 + Math.random() * 75;
      const angle = Math.atan2(-dirY, -dirX) + (Math.random() - 0.5) * 0.9;
      const life = 0.18 + Math.random() * 0.16;

      this.particles.push({
        x: x + (Math.random() - 0.5) * 12,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: i % 2 === 0 ? accentColor : '#f1f5f9',
        radius: 2.2,
        alpha: 0.85,
        life,
        maxLife: life,
        glow: true,
        additive: true,
        type: 'streak',
        length: 12 + Math.random() * 8,
      });
    }
  }

  public drawGroundMarks(ctx: CanvasRenderingContext2D) {
    for (const g of this.groundMarks) {
      ctx.save();
      ctx.globalAlpha = g.alpha;
      ctx.fillStyle = g.color;
      ctx.beginPath();
      ctx.ellipse(g.x, g.y, g.radius, g.radius * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  public draw(ctx: CanvasRenderingContext2D) {
    // Draw slash arcs with additive glow
    for (const s of this.slashArcs) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const progress = 1 - s.life / s.maxLife;
      const alpha = Math.sin((1 - progress) * Math.PI);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 7 * (1 - progress * 0.45);
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.arc(
        s.x,
        s.y,
        s.radius * (0.85 + progress * 0.35),
        s.angle - s.arcLength / 2,
        s.angle + s.arcLength / 2
      );
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // Draw particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      if (p.additive) {
        ctx.globalCompositeOperation = 'lighter';
      }

      if (p.type === 'ring' && p.ringRadius !== undefined) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.ringRadius, p.ringRadius * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.type === 'streak') {
        const angle = Math.atan2(p.vy, p.vx);
        const len = (p.length || 10) * (0.4 + p.alpha * 0.8);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.5, p.radius);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - Math.cos(angle) * len, p.y - Math.sin(angle) * len);
        ctx.stroke();
      } else if (p.type === 'leaf') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 12);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.radius * 1.6, p.radius * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        if (p.glow) {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }
}

export const particles = new ParticleSystem();
