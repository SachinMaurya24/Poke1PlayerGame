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

interface DragonClawEffect {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
}

interface SkullBashEffect {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
}

interface VineWhipEffect {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
}

interface CloseCombatPunch {
  delay: number;
  duration: number;
  dist: number;
  lateral: number;
  size: number;
  angleOffset: number;
}

interface CloseCombatEffect {
  x: number;
  y: number;
  angle: number;
  age: number;
  maxAge: number;
  punches: CloseCombatPunch[];
}

export class ParticleSystem {
  private particles: Particle[] = [];
  private groundMarks: GroundMark[] = [];
  private slashArcs: SlashArc[] = [];
  private dragonClaws: DragonClawEffect[] = [];
  private skullBashes: SkullBashEffect[] = [];
  private vineWhips: VineWhipEffect[] = [];
  private closeCombats: CloseCombatEffect[] = [];

  public clear() {
    this.particles = [];
    this.groundMarks = [];
    this.slashArcs = [];
    this.dragonClaws = [];
    this.skullBashes = [];
    this.vineWhips = [];
    this.closeCombats = [];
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
      }
    }

    for (let i = this.dragonClaws.length - 1; i >= 0; i--) {
      this.dragonClaws[i].life -= dt;
      if (this.dragonClaws[i].life <= 0) {
        this.dragonClaws.splice(i, 1);
      }
    }

    for (let i = this.skullBashes.length - 1; i >= 0; i--) {
      this.skullBashes[i].life -= dt;
      if (this.skullBashes[i].life <= 0) {
        this.skullBashes.splice(i, 1);
      }
    }

    for (let i = this.vineWhips.length - 1; i >= 0; i--) {
      this.vineWhips[i].life -= dt;
      if (this.vineWhips[i].life <= 0) {
        this.vineWhips.splice(i, 1);
      }
    }

    for (let i = this.closeCombats.length - 1; i >= 0; i--) {
      this.closeCombats[i].age += dt;
      if (this.closeCombats[i].age >= this.closeCombats[i].maxAge) {
        this.closeCombats.splice(i, 1);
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

  /** Elemental cast muzzle flash when launching basic attacks or ultimates. */
  public emitCastFlash(
    x: number,
    y: number,
    angle: number,
    element: ExplosionElement,
    heavy: boolean = false
  ) {
    const colorMap: Record<ExplosionElement, string[]> = {
      fire: ['#ffffff', '#fde047', '#fb923c', '#f97316'],
      water: ['#ffffff', '#bae6fd', '#38bdf8', '#2563eb'],
      grass: ['#fef9c3', '#bbf7d0', '#4ade80', '#22c55e'],
      fighting: ['#ffffff', '#e0f2fe', '#38bdf8', '#818cf8'],
    };
    const palette = colorMap[element];

    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      color: palette[1],
      radius: 0,
      ringRadius: 5,
      ringMaxRadius: heavy ? 42 : 22,
      alpha: heavy ? 0.9 : 0.65,
      life: heavy ? 0.24 : 0.16,
      maxLife: heavy ? 0.24 : 0.16,
      additive: true,
      type: 'ring',
    });

    const count = heavy ? 14 : 7;
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * (heavy ? 1.15 : 0.75);
      const speed = (heavy ? 130 : 80) + Math.random() * (heavy ? 140 : 75);
      const a = angle + spread;
      const life = (heavy ? 0.22 : 0.14) + Math.random() * 0.1;

      this.particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        color: palette[i % palette.length],
        radius: heavy ? 2.6 : 1.9,
        alpha: 0.95,
        life,
        maxLife: life,
        glow: true,
        additive: element !== 'grass' || i % 2 === 0,
        type: element === 'grass' && i % 2 === 1 ? 'leaf' : 'streak',
        length: heavy ? 14 : 9,
      });
    }
  }

  /** Charizard's Dragon Claw: triple parallel draconic claw rakes + cyan/emerald energy sparks. */
  public emitDragonClaw(x: number, y: number, angle: number) {
    this.dragonClaws.push({
      x,
      y,
      angle,
      life: 0.3,
      maxLife: 0.3,
    });

    const perp = angle + Math.PI / 2;
    const clawColors = ['#ffffff', '#5eead4', '#2dd4bf', '#38bdf8', '#facc15'];
    for (let i = 0; i < 18; i++) {
      const lane = ((i % 3) - 1) * 14;
      const sweepOffset = ((Math.random() - 0.5) * 1.1);
      const sparkAngle = angle + sweepOffset;
      const sx = x + Math.cos(perp) * lane + (Math.random() - 0.5) * 12;
      const sy = y + Math.sin(perp) * lane + (Math.random() - 0.5) * 12;
      const speed = 110 + Math.random() * 140;
      const life = 0.16 + Math.random() * 0.14;

      this.particles.push({
        x: sx,
        y: sy,
        vx: Math.cos(sparkAngle) * speed,
        vy: Math.sin(sparkAngle) * speed,
        color: clawColors[i % clawColors.length],
        radius: 2 + Math.random() * 1.6,
        alpha: 1,
        life,
        maxLife: life,
        glow: true,
        additive: true,
        type: 'streak',
        length: 12 + Math.random() * 8,
      });
    }

    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      color: '#2dd4bf',
      radius: 0,
      ringRadius: 10,
      ringMaxRadius: 56,
      alpha: 0.75,
      life: 0.24,
      maxLife: 0.24,
      additive: true,
      type: 'ring',
    });
  }

  /** Blastoise's Skull Bash: armored ram shockwave cone, pressurized mist, and ground impact ring. */
  public emitSkullBash(originX: number, originY: number, angle: number) {
    this.skullBashes.push({
      x: originX,
      y: originY,
      angle,
      life: 0.32,
      maxLife: 0.32,
    });

    const impactX = originX + Math.cos(angle) * 44;
    const impactY = originY + Math.sin(angle) * 44;

    // Ground impact ring at point of collision
    this.particles.push({
      x: impactX,
      y: impactY + 12,
      vx: 0,
      vy: 0,
      color: '#bae6fd',
      radius: 0,
      ringRadius: 12,
      ringMaxRadius: 64,
      alpha: 0.9,
      life: 0.28,
      maxLife: 0.28,
      additive: true,
      type: 'ring',
    });

    // Swept-back shockwave spray & dust kick-up
    const mistColors = ['#ffffff', '#e0f2fe', '#7dd3fc', '#38bdf8'];
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const sprayAngle = angle + side * (0.75 + Math.random() * 0.7);
      const speed = 90 + Math.random() * 145;
      const life = 0.18 + Math.random() * 0.16;

      this.particles.push({
        x: originX + Math.cos(angle) * (16 + Math.random() * 24),
        y: originY + Math.sin(angle) * (16 + Math.random() * 24),
        vx: Math.cos(sprayAngle) * speed,
        vy: Math.sin(sprayAngle) * speed,
        color: mistColors[i % mistColors.length],
        radius: 2 + Math.random() * 2,
        alpha: 0.95,
        life,
        maxLife: life,
        glow: true,
        additive: true,
        type: i % 3 === 0 ? 'water' : 'streak',
        length: 13 + Math.random() * 8,
      });
    }

    // Subtle stadium dust puffs behind launch point
    for (let i = 0; i < 5; i++) {
      const backAngle = angle + Math.PI + (Math.random() - 0.5) * 0.9;
      this.particles.push({
        x: originX + (Math.random() - 0.5) * 14,
        y: originY + 14 + (Math.random() - 0.5) * 8,
        vx: Math.cos(backAngle) * (40 + Math.random() * 40),
        vy: Math.sin(backAngle) * (40 + Math.random() * 40) - 8,
        color: '#94a3b8',
        radius: 4.5 + Math.random() * 3,
        alpha: 0.42,
        life: 0.3,
        maxLife: 0.3,
        type: 'smoke',
      });
    }
  }

  /** Venusaur's Vine Whip: dual animated thorny Bezier vines whipping outward with leaf burst. */
  public emitVineWhip(originX: number, originY: number, angle: number) {
    this.vineWhips.push({
      x: originX,
      y: originY,
      angle,
      life: 0.34,
      maxLife: 0.34,
    });

    const colors = ['#bbf7d0', '#4ade80', '#22c55e', '#facc15', '#f472b6'];
    for (let i = 0; i < 16; i++) {
      const dist = 28 + Math.random() * 54;
      const spread = (Math.random() - 0.5) * 0.95;
      const a = angle + spread;
      const px = originX + Math.cos(a) * dist;
      const py = originY + Math.sin(a) * dist;
      const speed = 70 + Math.random() * 115;
      const life = 0.22 + Math.random() * 0.2;

      this.particles.push({
        x: px,
        y: py,
        vx: Math.cos(a + (Math.random() - 0.5) * 0.7) * speed,
        vy: Math.sin(a + (Math.random() - 0.5) * 0.7) * speed,
        color: colors[i % colors.length],
        radius: 2.4 + Math.random() * 2.2,
        alpha: 0.95,
        life,
        maxLife: life,
        glow: i % 3 === 0,
        type: 'leaf',
      });
    }
  }

  /** Lucario's Close Combat: rapid multi-hit flurry of staggered aura fists & speed lines. */
  public emitCloseCombat(originX: number, originY: number, angle: number) {
    const punches: CloseCombatPunch[] = [];
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      punches.push({
        delay: i * 0.032,
        duration: 0.14,
        dist: 34 + (i % 3) * 14 + Math.random() * 8,
        lateral: side * (8 + (i % 3) * 7),
        size: i === 5 ? 20 : 13 + (i % 2) * 3,
        angleOffset: (Math.random() - 0.5) * 0.24,
      });
    }

    this.closeCombats.push({
      x: originX,
      y: originY,
      angle,
      age: 0,
      maxAge: 0.34,
      punches,
    });

    const auraColors = ['#ffffff', '#bae6fd', '#38bdf8', '#818cf8', '#c084fc'];
    for (let i = 0; i < 20; i++) {
      const spread = (Math.random() - 0.5) * 0.85;
      const a = angle + spread;
      const dist = 24 + Math.random() * 40;
      const speed = 130 + Math.random() * 170;
      const life = 0.14 + Math.random() * 0.14;

      this.particles.push({
        x: originX + Math.cos(a) * dist,
        y: originY + Math.sin(a) * dist,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        color: auraColors[i % auraColors.length],
        radius: 1.8 + Math.random() * 1.6,
        alpha: 1,
        life,
        maxLife: life,
        glow: true,
        additive: true,
        type: 'streak',
        length: 14 + Math.random() * 10,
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

  public emitDashPuff(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    accentColor: string = '#38bdf8',
    element: ExplosionElement = 'water'
  ) {
    // Signature burst ring for Rapid Spin / Extreme Speed
    if (element === 'water' || element === 'fighting') {
      this.particles.push({
        x,
        y: y + 10,
        vx: 0,
        vy: 0,
        color: element === 'water' ? '#7dd3fc' : '#60a5fa',
        radius: 0,
        ringRadius: 8,
        ringMaxRadius: element === 'water' ? 42 : 36,
        alpha: 0.78,
        life: 0.22,
        maxLife: 0.22,
        additive: true,
        type: 'ring',
      });
    }

    const petalColors = ['#f472b6', '#fbcfe8', '#4ade80', '#bbf7d0'];
    const fireColors = ['#fef08a', '#fb923c', '#f97316', '#ffffff'];
    const count = element === 'grass' ? 14 : 11;

    for (let i = 0; i < count; i++) {
      const speed = 65 + Math.random() * 90;
      const angle = Math.atan2(-dirY, -dirX) + (Math.random() - 0.5) * 1.05;
      const life = 0.18 + Math.random() * 0.18;

      if (element === 'grass') {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 16,
          y: y + (Math.random() - 0.5) * 12,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: petalColors[i % petalColors.length],
          radius: 2.6 + Math.random() * 1.8,
          alpha: 0.92,
          life,
          maxLife: life,
          glow: i % 3 === 0,
          type: 'leaf',
        });
      } else {
        const col =
          element === 'fire'
            ? fireColors[i % fireColors.length]
            : i % 2 === 0
              ? accentColor
              : '#f1f5f9';
        this.particles.push({
          x: x + (Math.random() - 0.5) * 12,
          y: y + (Math.random() - 0.5) * 10,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: col,
          radius: element === 'fighting' ? 2.4 : 2.2,
          alpha: 0.9,
          life,
          maxLife: life,
          glow: true,
          additive: true,
          type: element === 'fire' && i % 3 === 0 ? 'fire' : 'streak',
          length: element === 'fighting' ? 18 + Math.random() * 10 : 12 + Math.random() * 8,
        });
      }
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

  private drawDragonClaws(ctx: CanvasRenderingContext2D) {
    for (const c of this.dragonClaws) {
      const progress = 1 - c.life / c.maxLife;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.globalCompositeOperation = 'lighter';

      // Three parallel sweeping claw marks (top, center, bottom)
      const lanes = [
        { offsetY: -15, delay: 0.0, radius: 42, arcSpan: 1.55, width: 6.5 },
        { offsetY: 0, delay: 0.06, radius: 50, arcSpan: 1.75, width: 8.5 },
        { offsetY: 15, delay: 0.12, radius: 42, arcSpan: 1.55, width: 6.5 },
      ];

      for (const lane of lanes) {
        const localT = Math.max(0, Math.min(1, (progress - lane.delay) / (1 - lane.delay)));
        if (localT <= 0) continue;

        const sweepHead = Math.min(1, localT * 2.7);
        const sweepTail = Math.max(0, (localT - 0.35) / 0.65);
        const alpha = Math.sin(Math.min(1, localT * 1.15) * Math.PI);
        if (alpha <= 0.02 || sweepHead <= sweepTail) continue;

        const startA = -lane.arcSpan / 2 + lane.arcSpan * sweepTail;
        const endA = -lane.arcSpan / 2 + lane.arcSpan * sweepHead;

        ctx.save();
        ctx.translate(-14, lane.offsetY);
        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';

        // Outer draconic emerald/cyan aura
        ctx.strokeStyle = '#14b8a6';
        ctx.shadowColor = '#2dd4bf';
        ctx.shadowBlur = 18;
        ctx.lineWidth = lane.width * (1.25 - localT * 0.4);
        ctx.beginPath();
        ctx.arc(0, 0, lane.radius, startA, endA);
        ctx.stroke();

        // Mid bright cyan blade
        ctx.strokeStyle = '#5eead4';
        ctx.shadowBlur = 8;
        ctx.lineWidth = lane.width * 0.65 * (1.1 - localT * 0.35);
        ctx.beginPath();
        ctx.arc(0, 0, lane.radius, startA, endA);
        ctx.stroke();

        // Razor white core
        ctx.strokeStyle = '#ffffff';
        ctx.shadowBlur = 0;
        ctx.lineWidth = Math.max(1.5, lane.width * 0.28);
        ctx.beginPath();
        ctx.arc(0, 0, lane.radius, startA, endA);
        ctx.stroke();

        // Glowing claw tip spark at leading edge
        if (sweepHead < 0.98) {
          const tx = Math.cos(endA) * lane.radius;
          const ty = Math.sin(endA) * lane.radius;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(tx, ty, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();
    }
  }

  private drawSkullBashes(ctx: CanvasRenderingContext2D) {
    for (const b of this.skullBashes) {
      const t = 1 - b.life / b.maxLife;
      const travel = 18 + 38 * Math.min(1, t * 1.7);
      const alpha = t < 0.25 ? t / 0.25 : Math.max(0, 1 - (t - 0.25) / 0.75);

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;

      // Swept-back Mach compression cone lines
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 3 * (1 - t * 0.4);
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(travel + 12, side * 6);
        ctx.quadraticCurveTo(travel - 10, side * (24 + t * 14), travel - 36, side * (36 + t * 18));
        ctx.stroke();
      }

      // Armored shockwave dome in front of Blastoise
      const domeRadius = 26 + t * 14;
      const domeGrad = ctx.createRadialGradient(travel - 6, 0, 4, travel, 0, domeRadius);
      domeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
      domeGrad.addColorStop(0.55, 'rgba(125, 211, 252, 0.45)');
      domeGrad.addColorStop(0.85, 'rgba(224, 242, 254, 0.92)');
      domeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.arc(travel - 12, 0, domeRadius, -Math.PI * 0.46, Math.PI * 0.46);
      ctx.closePath();
      ctx.fill();

      // Crisp leading-edge shell impact crescent
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 6 * (1 - t * 0.45);
      ctx.beginPath();
      ctx.arc(travel - 14, 0, domeRadius * 0.92, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();

      // Secondary inner blue shockwave
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(travel - 22, 0, domeRadius * 0.78, -Math.PI * 0.36, Math.PI * 0.36);
      ctx.stroke();

      ctx.restore();
    }
  }

  private drawVineWhips(ctx: CanvasRenderingContext2D) {
    for (const v of this.vineWhips) {
      const t = 1 - v.life / v.maxLife;
      // Fast snap out, brief hold, smooth retract
      let reach = 1;
      if (t < 0.28) {
        reach = t / 0.28;
      } else if (t > 0.68) {
        reach = Math.max(0, 1 - (t - 0.68) / 0.32);
      }
      const alpha = t > 0.78 ? Math.max(0, 1 - (t - 0.78) / 0.22) : 1;
      const maxLen = 82 * reach;

      ctx.save();
      ctx.translate(v.x, v.y);
      ctx.rotate(v.angle);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Two crossing whip vines (upper & lower)
      const whips = [
        { side: -1, phase: 0, sway: 32 },
        { side: 1, phase: 0.7, sway: 28 },
      ];

      for (const w of whips) {
        const wave = Math.sin(t * Math.PI * 2.4 + w.phase);
        const p0x = 10;
        const p0y = w.side * 8;
        const cp1x = maxLen * 0.38;
        const cp1y = w.side * (w.sway * (0.45 + 0.55 * wave));
        const cp2x = maxLen * 0.76;
        const cp2y = -w.side * (w.sway * 0.6 * wave);
        const endX = maxLen;
        const endY = w.side * (16 - 30 * Math.min(1, t * 1.9));

        // Dark green vine outline
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 7.5;
        ctx.beginPath();
        ctx.moveTo(p0x, p0y);
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, endY);
        ctx.stroke();

        // Main vibrant green vine
        ctx.strokeStyle = '#22c55e';
        ctx.lineWidth = 4.5;
        ctx.stroke();

        // Bright sunlit highlight
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Small thorns along the vine curve
        ctx.fillStyle = '#15803d';
        for (const u of [0.35, 0.58, 0.8]) {
          const inv = 1 - u;
          const bx =
            inv * inv * inv * p0x +
            3 * inv * inv * u * cp1x +
            3 * inv * u * u * cp2x +
            u * u * u * endX;
          const by =
            inv * inv * inv * p0y +
            3 * inv * inv * u * cp1y +
            3 * inv * u * u * cp2y +
            u * u * u * endY;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx - 4, by + w.side * 7);
          ctx.lineTo(bx + 3, by + w.side * 2);
          ctx.closePath();
          ctx.fill();
        }

        // Whip-crack flash at the tip during peak extension
        if (t > 0.2 && t < 0.55) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = '#fef08a';
          ctx.shadowColor = '#4ade80';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(endX, endY, 5.5 * (1 - Math.abs(t - 0.35) * 2.5), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.restore();
    }
  }

  private drawCloseCombats(ctx: CanvasRenderingContext2D) {
    for (const cc of this.closeCombats) {
      ctx.save();
      ctx.translate(cc.x, cc.y);
      ctx.rotate(cc.angle);
      ctx.globalCompositeOperation = 'lighter';

      for (const p of cc.punches) {
        const localAge = cc.age - p.delay;
        if (localAge < 0 || localAge > p.duration) continue;

        const t = localAge / p.duration;
        const alpha = Math.sin(t * Math.PI);
        const reach = p.dist * (0.55 + 0.55 * Math.min(1, t * 2.2));
        const px = reach;
        const py = p.lateral;

        ctx.save();
        ctx.globalAlpha = alpha;

        // High-speed punch motion trail from Lucario to impact point
        const trailGrad = ctx.createLinearGradient(12, py * 0.4, px, py);
        trailGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        trailGrad.addColorStop(0.55, 'rgba(99, 102, 241, 0.72)');
        trailGrad.addColorStop(1, '#ffffff');
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = p.size * 0.55 * (1 - t * 0.35);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(12, py * 0.4);
        ctx.lineTo(px, py);
        ctx.stroke();

        // Expanding aura impact ring at the fist strike point
        ctx.strokeStyle = '#38bdf8';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(px, py, p.size * (0.45 + t * 0.9), 0, Math.PI * 2);
        ctx.stroke();

        // Stylized glowing aura fist / starburst core
        ctx.translate(px, py);
        ctx.rotate(p.angleOffset);
        ctx.fillStyle = '#e0f2fe';
        ctx.shadowColor = '#818cf8';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.roundRect(-p.size * 0.42, -p.size * 0.34, p.size * 0.84, p.size * 0.68, p.size * 0.28);
        ctx.fill();

        // Crisp 4-point impact flare on the fist face
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        const flare = p.size * (0.65 + t * 0.45);
        ctx.beginPath();
        ctx.moveTo(-flare, 0);
        ctx.lineTo(flare, 0);
        ctx.moveTo(0, -flare * 0.75);
        ctx.lineTo(0, flare * 0.75);
        ctx.stroke();

        ctx.restore();
      }

      ctx.restore();
    }
  }

  public draw(ctx: CanvasRenderingContext2D) {
    // Draw custom signature second-move animations
    this.drawVineWhips(ctx);
    this.drawSkullBashes(ctx);
    this.drawDragonClaws(ctx);
    this.drawCloseCombats(ctx);

    // Draw legacy slash arcs if any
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
