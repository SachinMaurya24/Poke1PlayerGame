import { Projectile, MeleeHitbox, DamageNumber, Telegraph, PokemonElement } from './types';
import { particles, ExplosionElement } from './particles';
import { sound } from './audio';

const TYPE_CHART: Record<string, Partial<Record<string, number>>> = {
  fire: { grass: 1.75, steel: 1.75, water: 0.65, fire: 0.65, dragon: 0.75 },
  water: { fire: 1.75, water: 0.65, grass: 0.65, dragon: 0.75 },
  grass: { water: 1.75, fire: 0.65, grass: 0.65, poison: 0.65, flying: 0.65, steel: 0.65, dragon: 0.75 },
  fighting: { steel: 1.75, normal: 1.5, flying: 0.65, poison: 0.65 },
  steel: { fire: 0.65, water: 0.65, steel: 0.65 },
  dragon: { steel: 0.65, dragon: 1.5 },
  flying: { grass: 1.5, fighting: 1.5, steel: 0.65 },
  poison: { grass: 1.75, poison: 0.65, steel: 0.5 },
  normal: { steel: 0.65 },
};

export function mapExplosionElement(element: PokemonElement): ExplosionElement {
  if (element === 'fire') return 'fire';
  if (element === 'grass') return 'grass';
  if (element === 'fighting' || element === 'steel') return 'fighting';
  return 'water';
}

export class CombatSystem {
  public projectiles: Projectile[] = [];
  public meleeHitboxes: MeleeHitbox[] = [];
  public damageNumbers: DamageNumber[] = [];
  public telegraphs: Telegraph[] = [];
  private nextId: number = 1;

  public spawnTelegraph(t: Telegraph) {
    this.telegraphs.push(t);
  }

  public spawnProjectile(p: Omit<Projectile, 'id'>): Projectile {
    const proj: Projectile = {
      ...p,
      age: 0,
      id: this.nextId++,
    };
    this.projectiles.push(proj);
    return proj;
  }

  public spawnMeleeHitbox(m: MeleeHitbox) {
    this.meleeHitboxes.push(m);
  }

  public spawnDamageNumber(
    x: number,
    y: number,
    text: string,
    color: string = '#ffffff',
    scale: number = 1
  ) {
    // Nudge slightly if another damage number is overlapping nearby
    let offsetY = 0;
    for (const existing of this.damageNumbers) {
      if (Math.hypot(existing.x - x, existing.y - (y + offsetY)) < 22) {
        offsetY -= 20;
      }
    }

    this.damageNumbers.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y + offsetY,
      text,
      color,
      lifetime: 0.78,
      maxLifetime: 0.78,
      vy: -58 * Math.min(scale, 1.2),
      scale,
    });
  }

  public update(dt: number, arenaRadius: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.lifetime -= dt;
      p.age = (p.age || 0) + dt;

      if (p.lifetime <= 0) {
        if (p.isFireBlast && !p.hasExploded) {
          this.explodeFireBlast(p);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Crisp particle trail along projectile path
      if (p.element === 'fire') {
        particles.emitFlame(p.x, p.y, -p.vx * 0.2, -p.vy * 0.2, p.scale || 1);
      } else if (p.element === 'water') {
        particles.emitWaterBurst(p.x, p.y, -p.vx * 0.15, -p.vy * 0.15, p.scale || 1);
      } else if (p.element === 'grass') {
        particles.emitLeafBurst(p.x, p.y, -p.vx * 0.15, -p.vy * 0.15, p.scale || 1);
      } else if (p.element === 'fighting' || p.element === 'steel') {
        particles.emitAuraBurst(p.x, p.y, -p.vx * 0.15, -p.vy * 0.15, p.scale || 1);
      }

      // Arena boundary collision
      const distFromCenter = Math.hypot(p.x, p.y);
      if (distFromCenter > arenaRadius - p.radius) {
        if (p.isFireBlast && !p.hasExploded) {
          this.explodeFireBlast(p);
        } else {
          particles.emitExplosion(p.x, p.y, mapExplosionElement(p.element));
          sound.playHit(false);
        }
        this.projectiles.splice(i, 1);
        continue;
      }
    }

    for (let i = this.meleeHitboxes.length - 1; i >= 0; i--) {
      const m = this.meleeHitboxes[i];
      m.lifetime -= dt;
      if (m.lifetime <= 0) {
        this.meleeHitboxes.splice(i, 1);
      }
    }

    for (let i = this.damageNumbers.length - 1; i >= 0; i--) {
      const d = this.damageNumbers[i];
      d.lifetime -= dt;
      if (d.lifetime <= 0) {
        this.damageNumbers.splice(i, 1);
        continue;
      }
      d.y += d.vy * dt;
      d.vy *= Math.pow(0.08, dt);
    }

    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      this.telegraphs[i].lifetime -= dt;
      if (this.telegraphs[i].lifetime <= 0) {
        this.telegraphs.splice(i, 1);
      }
    }
  }

  public explodeFireBlast(p: Projectile) {
    p.hasExploded = true;
    particles.emitExplosion(p.x, p.y, 'fire');
    sound.playExplosion();

    for (let i = 0; i < 5; i++) {
      const angle = (i * Math.PI * 2) / 5;
      const speed = 240;
      this.spawnProjectile({
        owner: p.owner,
        x: p.x,
        y: p.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 12,
        damage: Math.round(p.damage * 0.55),
        element: 'fire',
        lifetime: 0.6,
        maxLifetime: 0.6,
        piercing: false,
        scale: 1.0,
      });
    }
  }

  public calculateTypeMultiplier(
    attackerElement: string,
    defenderElement: string,
    defenderSecondaryElement?: string
  ): { mult: number; text?: string } {
    const chart = TYPE_CHART[attackerElement];
    const primaryMult = chart?.[defenderElement] ?? 1.0;
    const secondaryMult = defenderSecondaryElement ? (chart?.[defenderSecondaryElement] ?? 1.0) : 1.0;
    let mult = primaryMult * secondaryMult;

    if (attackerElement === 'dragon' && mult === 1.0) {
      mult = 1.15;
    }

    mult = Math.max(0.45, Math.min(2.1, mult));

    if (mult >= 1.35) {
      return { mult, text: 'SUPER EFFECTIVE!' };
    }
    if (mult <= 0.75) {
      return { mult, text: 'RESISTED' };
    }
    return { mult, text: '' };
  }

  /** Projects dynamic colored light pools onto the stadium turf beneath flying projectiles. */
  public drawProjectileGroundLights(ctx: CanvasRenderingContext2D) {
    if (this.projectiles.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const p of this.projectiles) {
      const glowRadius = p.radius * (p.scale || 1) * 3.1;
      let colorInner = 'rgba(56, 189, 248, 0.28)';
      if (p.element === 'fire') colorInner = 'rgba(255, 120, 20, 0.34)';
      else if (p.element === 'grass') colorInner = 'rgba(74, 222, 128, 0.30)';
      else if (p.element === 'fighting' || p.element === 'steel') colorInner = 'rgba(99, 179, 255, 0.32)';

      const grad = ctx.createRadialGradient(p.x, p.y + 14, 2, p.x, p.y + 14, glowRadius);
      grad.addColorStop(0, colorInner);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 14, glowRadius, glowRadius * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  public drawTelegraphs(ctx: CanvasRenderingContext2D) {
    for (const t of this.telegraphs) {
      const progress = 1 - t.lifetime / t.maxLifetime;
      const angle = Math.atan2(t.targetY - t.y, t.targetX - t.x);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.25 + progress * 0.55;
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 2 + progress * 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(t.x + Math.cos(angle) * 380, t.y + Math.sin(angle) * 380);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.radius * (1.5 - progress * 0.6), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  public drawProjectiles(ctx: CanvasRenderingContext2D) {
    for (const p of this.projectiles) {
      ctx.save();
      const radius = p.radius * (p.scale || 1);
      const angle = Math.atan2(p.vy, p.vx);
      const age = p.age || 0;

      ctx.translate(p.x, p.y);
      ctx.rotate(angle);

      if (p.element === 'fire') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = '#ff6600';
        ctx.shadowBlur = p.isFireBlast ? 26 : 14;

        const tailLen = p.isFireBlast ? radius * 2.3 : radius * 1.9;
        const tailGrad = ctx.createLinearGradient(-tailLen, 0, radius, 0);
        tailGrad.addColorStop(0, 'rgba(255, 60, 0, 0)');
        tailGrad.addColorStop(0.5, 'rgba(255, 120, 0, 0.78)');
        tailGrad.addColorStop(1, '#ffea70');
        ctx.fillStyle = tailGrad;
        ctx.beginPath();
        ctx.moveTo(radius * 0.4, -radius * 0.65);
        ctx.quadraticCurveTo(-tailLen, 0, radius * 0.4, radius * 0.65);
        ctx.closePath();
        ctx.fill();

        const grad = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.4, '#ffdd33');
        grad.addColorStop(0.75, '#ff5500');
        grad.addColorStop(1, 'rgba(200, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();

        if (p.isFireBlast) {
          ctx.rotate(age * 7);
          ctx.strokeStyle = '#fff3b0';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          for (let i = 0; i < 5; i++) {
            const a = (i * Math.PI * 2) / 5;
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * radius * 1.2, Math.sin(a) * radius * 1.2);
          }
          ctx.stroke();
        }
      } else if (p.element === 'water') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = '#00b0ff';
        ctx.shadowBlur = p.piercing ? 24 : 12;

        const tailLen = p.piercing ? radius * 2.9 : radius * 1.9;
        const wakeGrad = ctx.createLinearGradient(-tailLen, 0, radius, 0);
        wakeGrad.addColorStop(0, 'rgba(30, 136, 229, 0)');
        wakeGrad.addColorStop(0.6, 'rgba(96, 165, 250, 0.85)');
        wakeGrad.addColorStop(1, '#ffffff');
        ctx.fillStyle = wakeGrad;
        ctx.beginPath();
        ctx.moveTo(radius * 0.6, -radius * 0.52);
        ctx.lineTo(-tailLen, 0);
        ctx.lineTo(radius * 0.6, radius * 0.52);
        ctx.closePath();
        ctx.fill();

        const grad = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, '#a0e4ff');
        grad.addColorStop(0.85, '#1e88e5');
        grad.addColorStop(1, 'rgba(10, 80, 200, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();

        if (p.piercing) {
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(-radius * 0.5, 0, radius * 0.35, radius * 0.85, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (p.element === 'grass') {
        ctx.shadowColor = '#4ade80';
        ctx.shadowBlur = p.isSolarBeam ? 28 : 10;

        if (p.isSolarBeam) {
          ctx.globalCompositeOperation = 'lighter';
          const beamLen = radius * 3.1;
          const beamGrad = ctx.createLinearGradient(-beamLen, 0, radius, 0);
          beamGrad.addColorStop(0, 'rgba(74, 222, 128, 0)');
          beamGrad.addColorStop(0.5, '#86efac');
          beamGrad.addColorStop(1, '#fef9c3');
          ctx.fillStyle = beamGrad;
          ctx.beginPath();
          ctx.roundRect(-beamLen, -radius * 0.55, beamLen + radius * 0.8, radius * 1.1, radius * 0.55);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(0, 0, radius * 0.65, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(-radius * 0.4, 0, radius * 0.3, radius * 0.9, 0, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.rotate(age * 18);
          ctx.fillStyle = '#22c55e';
          ctx.strokeStyle = '#dcfce7';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(radius * 1.15, 0);
          ctx.quadraticCurveTo(0, -radius * 0.65, -radius * 1.15, 0);
          ctx.quadraticCurveTo(0, radius * 0.65, radius * 1.15, 0);
          ctx.fill();
          ctx.stroke();
        }
      } else if (p.element === 'fighting' || p.element === 'steel') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowColor = p.isBoneRush ? '#a5f3fc' : '#38bdf8';
        ctx.shadowBlur = 20;

        if (p.isBoneRush) {
          ctx.rotate(age * 16);
          ctx.fillStyle = '#e0f2fe';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(-radius * 1.1, -radius * 0.25, radius * 2.2, radius * 0.5, 6);
          ctx.fill();
          ctx.stroke();
          for (const endX of [-radius * 1.05, radius * 1.05]) {
            ctx.beginPath();
            ctx.arc(endX, -radius * 0.22, radius * 0.28, 0, Math.PI * 2);
            ctx.arc(endX, radius * 0.22, radius * 0.28, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const grad = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.4, '#7dd3fc');
          grad.addColorStop(0.8, '#0284c7');
          grad.addColorStop(1, 'rgba(2, 132, 199, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.rotate(age * 10);
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, radius * 1.18, radius * 0.42, 0.4, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }

  public drawDamageNumbers(ctx: CanvasRenderingContext2D) {
    for (const d of this.damageNumbers) {
      ctx.save();
      const progress = 1 - d.lifetime / d.maxLifetime;
      const alpha = progress < 0.7 ? 1 : Math.max(0, (1 - progress) / 0.3);
      // Punchy pop-in curve
      const pop = progress < 0.14 ? 0.65 + (progress / 0.14) * 0.5 : 1.15 - Math.min(0.15, (progress - 0.14) * 0.4);
      const isTextTag = isNaN(Number(d.text));
      const baseSize = isTextTag ? 11 : 16;

      ctx.globalAlpha = alpha;
      ctx.translate(d.x, d.y);
      ctx.scale(pop, pop);
      ctx.font = `900 ${Math.round(baseSize * d.scale)}px 'Press Start 2P', monospace, sans-serif`;
      ctx.textAlign = 'center';

      ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.lineWidth = isTextTag ? 3.5 : 4.5;
      ctx.lineJoin = 'round';
      ctx.strokeText(d.text, 0, 0);

      ctx.fillStyle = d.color;
      ctx.fillText(d.text, 0, 0);
      ctx.restore();
    }
  }
}

export const combat = new CombatSystem();
