import { Direction, ActionState, PokemonStats, PokemonElement, Difficulty } from '../types';
import { SpriteAnimator, getDirectionFromVector } from '../sprite';
import { combat } from '../combat';
import { sound } from '../audio';
import { particles } from '../particles';

interface DashAfterimage {
  x: number;
  y: number;
  action: ActionState;
  direction: Direction;
  frame: number;
  life: number;
  maxLife: number;
}

type MotionPose = 'none' | 'lunge' | 'recoil' | 'hurt' | 'dash';

export class Pokemon {
  public x: number;
  public y: number;
  public vx: number = 0;
  public vy: number = 0;
  // Separate impulse velocity so melee lunges & hit knockback apply smoothly even during action/hurt locks
  public impulseVx: number = 0;
  public impulseVy: number = 0;
  public radius: number = 24;
  public stats: PokemonStats;
  public animator: SpriteAnimator;
  public currentAction: ActionState = 'idle';
  public facingDirection: Direction = Direction.South;
  public isPlayer: boolean = false;

  // States & Timers
  public isInvincible: boolean = false;
  public invincibilityTimer: number = 0;
  public hurtTimer: number = 0;
  public flashTimer: number = 0;
  public lastHitTimestamp: number = 0;
  public isFainted: boolean = false;
  public isDashing: boolean = false;
  public dashTimer: number = 0;
  public dashVx: number = 0;
  public dashVy: number = 0;

  // Procedural animation state
  private animClock: number = Math.random() * 6.28;
  private motionPose: MotionPose = 'none';
  private motionPoseTimer: number = 0;
  private motionPoseDuration: number = 0.25;
  private motionPoseAngle: number = 0;
  private lungeGhostTimer: number = 0;

  // Dash & lunge visual afterimages
  private afterimages: DashAfterimage[] = [];
  private afterimageSpawnTimer: number = 0;

  // Action lock & AI difficulty/telegraph
  public actionLockTimer: number = 0;
  public difficulty: Difficulty = 'easy';
  protected pendingUltTimer: number = 0;
  protected pendingUltAim: { x: number; y: number } | null = null;
  private lowStaminaToastTimer: number = 0;
  private dodgedToastTimer: number = 0;

  constructor(stats: PokemonStats, x: number, y: number) {
    this.stats = { ...stats };
    this.x = x;
    this.y = y;
    this.animator = new SpriteAnimator(stats.dex);
  }

  public applyLunge(angle: number, speed: number, duration: number = 0.28, withGhosts: boolean = true) {
    this.impulseVx = Math.cos(angle) * speed;
    this.impulseVy = Math.sin(angle) * speed;
    this.motionPose = 'lunge';
    this.motionPoseDuration = duration;
    this.motionPoseTimer = duration;
    this.motionPoseAngle = angle;
    if (withGhosts) {
      this.lungeGhostTimer = Math.min(0.18, duration * 0.65);
      this.afterimageSpawnTimer = 0;
    }
  }

  public applyRecoil(angle: number, kickSpeed: number = 85, duration: number = 0.2) {
    this.impulseVx -= Math.cos(angle) * kickSpeed;
    this.impulseVy -= Math.sin(angle) * kickSpeed;
    this.motionPose = 'recoil';
    this.motionPoseDuration = duration;
    this.motionPoseTimer = duration;
    this.motionPoseAngle = angle;
  }

  public update(dt: number, arenaRadius: number) {
    this.animClock += dt;

    if (this.stats.stamina < this.stats.maxStamina && !this.isDashing) {
      this.stats.stamina = Math.min(this.stats.maxStamina, this.stats.stamina + 28 * dt);
    }

    if (this.hurtTimer > 0) {
      this.hurtTimer -= dt;
      if (this.hurtTimer <= 0 && !this.isFainted) {
        this.setAction('idle');
      }
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
    }

    if (this.lowStaminaToastTimer > 0) {
      this.lowStaminaToastTimer -= dt;
    }

    if (this.dodgedToastTimer > 0) {
      this.dodgedToastTimer -= dt;
    }

    if (this.invincibilityTimer > 0) {
      this.invincibilityTimer -= dt;
      if (this.invincibilityTimer <= 0) {
        this.isInvincible = false;
      }
    }

    if (this.motionPoseTimer > 0) {
      this.motionPoseTimer = Math.max(0, this.motionPoseTimer - dt);
      if (this.motionPoseTimer <= 0) {
        this.motionPose = 'none';
      }
    }

    if (this.actionLockTimer > 0) {
      this.actionLockTimer -= dt;
      if (this.actionLockTimer <= 0 && !this.isFainted && this.currentAction !== 'dash') {
        this.setAction('idle');
      }
    }

    // Update dash & lunge afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) {
        this.afterimages.splice(i, 1);
      }
    }

    // Spawn brief lunge afterimages during heavy melee rushes
    if (this.lungeGhostTimer > 0 && !this.isFainted) {
      this.lungeGhostTimer -= dt;
      this.afterimageSpawnTimer -= dt;
      if (this.afterimageSpawnTimer <= 0) {
        this.afterimageSpawnTimer = 0.042;
        this.afterimages.push({
          x: this.x,
          y: this.y,
          action: this.currentAction,
          direction: this.facingDirection,
          frame: this.animator.frameIndex,
          life: 0.16,
          maxLife: 0.16,
        });
      }
    }

    // Dash physics + spawn ghost afterimages
    if (this.isDashing) {
      this.dashTimer -= dt;
      this.x += this.dashVx * dt;
      this.y += this.dashVy * dt;

      this.afterimageSpawnTimer -= dt;
      if (this.afterimageSpawnTimer <= 0) {
        this.afterimageSpawnTimer = 0.032;
        this.afterimages.push({
          x: this.x,
          y: this.y,
          action: this.currentAction,
          direction: this.facingDirection,
          frame: this.animator.frameIndex,
          life: 0.22,
          maxLife: 0.22,
        });
      }

      if (this.dashTimer <= 0) {
        this.isDashing = false;
        this.setAction('idle');
      }
    } else {
      // Apply lunge / knockback impulses even while locked in an attack or hurt animation
      if (Math.abs(this.impulseVx) > 1 || Math.abs(this.impulseVy) > 1) {
        this.x += this.impulseVx * dt;
        this.y += this.impulseVy * dt;
        const damp = Math.exp(-8.5 * dt);
        this.impulseVx *= damp;
        this.impulseVy *= damp;
      } else {
        this.impulseVx = 0;
        this.impulseVy = 0;
      }

      if (this.hurtTimer <= 0 && this.actionLockTimer <= 0 && !this.isFainted) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;

        this.vx *= 0.85;
        this.vy *= 0.85;
      } else {
        this.vx *= 0.7;
        this.vy *= 0.7;
      }
    }

    // Arena boundary clamp
    const dist = Math.hypot(this.x, this.y);
    if (dist > arenaRadius - this.radius) {
      const angle = Math.atan2(this.y, this.x);
      this.x = Math.cos(angle) * (arenaRadius - this.radius);
      this.y = Math.sin(angle) * (arenaRadius - this.radius);
      this.vx = 0;
      this.vy = 0;
      this.impulseVx *= 0.25;
      this.impulseVy *= 0.25;
    }

    this.animator.setAction(this.currentAction);
    this.animator.setDirection(this.facingDirection);
    this.animator.update(dt);
  }

  public setAction(action: ActionState, force: boolean = false) {
    if (this.isFainted) return;
    if (this.currentAction === action && !force) return;
    this.currentAction = action;
    this.animator.setAction(action, force);
  }

  public lookAt(targetX: number, targetY: number) {
    if (this.isFainted) return;
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    this.facingDirection = getDirectionFromVector(dx, dy);
    this.animator.setDirection(this.facingDirection);
  }

  public takeDamage(
    amount: number,
    element: PokemonElement,
    knockbackX: number = 0,
    knockbackY: number = 0,
    iframeDuration: number = 0.28
  ): { dealt: number; mult: number; dodged: boolean } {
    if (this.isInvincible || this.isFainted) {
      if (!this.isFainted && this.dodgedToastTimer <= 0) {
        this.dodgedToastTimer = 0.25;
        combat.spawnDamageNumber(this.x, this.y - 34, 'DODGED!', '#7dd3fc', 0.85);
      }
      return { dealt: 0, mult: 1, dodged: !this.isFainted };
    }

    const { mult, text } = combat.calculateTypeMultiplier(
      element,
      this.stats.element,
      this.stats.secondaryElement
    );
    const finalDamage = Math.max(1, Math.round(amount * mult));
    const prevHp = this.stats.hp;

    this.stats.hp = Math.max(0, this.stats.hp - finalDamage);
    const dealt = Math.max(0, prevHp - this.stats.hp);
    this.lastHitTimestamp = performance.now();

    let damageColor = '#ffffff';
    let scale = 1.0;
    if (mult > 1.2) {
      damageColor = '#fde047';
      scale = 1.25;
    } else if (mult < 0.8) {
      damageColor = '#cbd5e1';
      scale = 0.85;
    }

    combat.spawnDamageNumber(this.x, this.y - 28, `${finalDamage}`, damageColor, scale);
    if (text) {
      combat.spawnDamageNumber(
        this.x,
        this.y - 52,
        text,
        mult > 1.2 ? '#fb7185' : '#94a3b8',
        mult > 1.2 ? 0.95 : 0.78
      );
    }

    this.impulseVx += knockbackX;
    this.impulseVy += knockbackY;
    this.motionPose = 'hurt';
    this.motionPoseDuration = 0.22;
    this.motionPoseTimer = 0.22;
    this.motionPoseAngle = Math.atan2(knockbackY, knockbackX);

    this.flashTimer = 0.15;
    this.hurtTimer = iframeDuration > 0.1 ? 0.22 : 0.08;
    if (iframeDuration > 0) {
      this.invincibilityTimer = iframeDuration;
      this.isInvincible = true;
    }

    sound.playHit(mult > 1.2);

    if (this.stats.hp <= 0) {
      this.faint();
    } else {
      this.setAction('hurt', true);
    }

    return { dealt, mult, dodged: false };
  }

  public faint() {
    this.isFainted = true;
    this.stats.hp = 0;
    this.setAction('faint', true);
    this.vx = 0;
    this.vy = 0;
    this.impulseVx = 0;
    this.impulseVy = 0;
    this.motionPose = 'none';
    sound.playFaint();
    const expElem =
      this.stats.element === 'fire'
        ? 'fire'
        : this.stats.element === 'grass'
          ? 'grass'
          : this.stats.element === 'fighting' || this.stats.element === 'steel'
            ? 'fighting'
            : 'water';
    particles.emitExplosion(this.x, this.y, expElem);
  }

  public dash(dx: number, dy: number, speed: number = 420, duration: number = 0.22) {
    if (this.isFainted || this.isDashing) return false;
    const dashSkill = this.getSkills().dash;
    if (dashSkill && dashSkill.currentCooldown > 0) return false;
    if (this.stats.stamina < 25) {
      if (this.isPlayer) this.notifyLowStamina();
      return false;
    }

    if (dashSkill) {
      dashSkill.currentCooldown = dashSkill.cooldown;
    }
    this.stats.stamina -= 25;
    this.isDashing = true;
    this.dashTimer = duration;
    this.afterimageSpawnTimer = 0;
    this.isInvincible = true;
    this.invincibilityTimer = duration + 0.08;

    let len = Math.hypot(dx, dy);
    if (len < 0.001) {
      const angle = this.getAngleFromDirection(this.facingDirection);
      dx = Math.cos(angle);
      dy = Math.sin(angle);
      len = 1;
    }

    this.dashVx = (dx / len) * speed;
    this.dashVy = (dy / len) * speed;
    this.motionPose = 'dash';
    this.motionPoseDuration = duration;
    this.motionPoseTimer = duration;
    this.motionPoseAngle = Math.atan2(dy, dx);

    this.setAction('dash', true);
    sound.playDash();
    const dashElem =
      this.stats.element === 'fire'
        ? 'fire'
        : this.stats.element === 'grass'
          ? 'grass'
          : this.stats.element === 'fighting' || this.stats.element === 'steel'
            ? 'fighting'
            : 'water';
    particles.emitDashPuff(this.x, this.y, dx, dy, this.getElementAccentColor(), dashElem);
    return true;
  }

  public castBasicAttack(targetX: number, targetY: number): boolean {
    return false;
  }

  public castSkill1(targetX: number, targetY: number): boolean {
    return false;
  }

  public castSkill2(targetX: number, targetY: number): boolean {
    return false;
  }

  public updateAI(dt: number, target: Pokemon, arenaRadius: number): void {}

  protected getDifficultyParams() {
    if (this.difficulty === 'hard') {
      return { cooldownMult: 0.9, speedMult: 1.0, spread: 0.08, dodgeChance: 0.85, dodgeCooldown: 2.3, pauseTime: 0.1 };
    }
    if (this.difficulty === 'normal') {
      return { cooldownMult: 1.1, speedMult: 0.85, spread: 0.2, dodgeChance: 0.5, dodgeCooldown: 3.8, pauseTime: 0.28 };
    }
    return { cooldownMult: 1.4, speedMult: 0.72, spread: 0.32, dodgeChance: 0.25, dodgeCooldown: 5.5, pauseTime: 0.5 };
  }

  protected startUltTelegraph(targetX: number, targetY: number, color: string, duration: number = 0.45) {
    this.pendingUltTimer = duration;
    this.pendingUltAim = { x: targetX, y: targetY };
    this.lookAt(targetX, targetY);
    this.vx = 0;
    this.vy = 0;
    combat.spawnTelegraph({
      x: this.x,
      y: this.y,
      targetX,
      targetY,
      color,
      lifetime: duration,
      maxLifetime: duration,
      radius: this.radius * 1.4,
    });
  }

  protected notifyLowStamina() {
    if (this.lowStaminaToastTimer > 0) return;
    this.lowStaminaToastTimer = 0.65;
    combat.spawnDamageNumber(this.x, this.y - 36, 'LOW STAMINA!', '#fbbf24', 0.8);
  }

  protected getAimWithSpread(
    targetX: number,
    targetY: number,
    maxAngleSpread: number = 0.32
  ): { x: number; y: number } {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.max(40, Math.hypot(dx, dy));
    const baseAngle = Math.atan2(dy, dx);
    const offsetAngle = baseAngle + (Math.random() * 2 - 1) * maxAngleSpread;
    return {
      x: this.x + Math.cos(offsetAngle) * dist,
      y: this.y + Math.sin(offsetAngle) * dist,
    };
  }

  public getSkills(): Record<string, any> {
    return {};
  }

  public getElementAccentColor(): string {
    switch (this.stats.element) {
      case 'fire':
        return '#fb923c';
      case 'water':
        return '#38bdf8';
      case 'grass':
        return '#4ade80';
      case 'fighting':
      case 'steel':
        return '#60a5fa';
      default:
        return '#f8fafc';
    }
  }

  private getGhostFilter(): string {
    switch (this.stats.element) {
      case 'fire':
        return 'brightness(1.7) sepia(1) hue-rotate(-30deg) saturate(4)';
      case 'water':
        return 'brightness(1.7) sepia(1) hue-rotate(175deg) saturate(3.5)';
      case 'grass':
        return 'brightness(1.7) sepia(1) hue-rotate(75deg) saturate(3.5)';
      case 'fighting':
      case 'steel':
        return 'brightness(1.8) sepia(1) hue-rotate(185deg) saturate(4)';
      default:
        return 'brightness(2)';
    }
  }

  private getAngleFromDirection(dir: Direction): number {
    const angles = [
      Math.PI / 2,
      Math.PI / 4,
      0,
      -Math.PI / 4,
      -Math.PI / 2,
      (-3 * Math.PI) / 4,
      Math.PI,
      (3 * Math.PI) / 4,
    ];
    return angles[dir];
  }

  private computeProceduralTransform(): {
    scaleX: number;
    scaleY: number;
    offsetX: number;
    offsetY: number;
    rotation: number;
  } {
    let scaleX = 1;
    let scaleY = 1;
    let offsetX = 0;
    let offsetY = 0;
    let rotation = 0;

    if (this.isFainted) {
      return { scaleX, scaleY, offsetX, offsetY, rotation };
    }

    if (this.motionPose === 'lunge' && this.motionPoseTimer > 0) {
      const t = 1 - this.motionPoseTimer / this.motionPoseDuration;
      const leanDir = Math.cos(this.motionPoseAngle) >= 0 ? 1 : -1;
      if (t < 0.22) {
        // Brief anticipation crouch
        const p = t / 0.22;
        scaleX = 1 + 0.1 * p;
        scaleY = 1 - 0.12 * p;
        rotation = -leanDir * 0.08 * p;
      } else {
        // Snappy forward strike stretch & elastic recovery
        const p = (t - 0.22) / 0.78;
        const burst = Math.sin((1 - p) * Math.PI);
        scaleX = 1 + 0.18 * burst;
        scaleY = 1 - 0.12 * burst;
        offsetY = -4 * burst;
        rotation = leanDir * 0.14 * burst;
      }
      return { scaleX, scaleY, offsetX, offsetY, rotation };
    }

    if (this.motionPose === 'recoil' && this.motionPoseTimer > 0) {
      const t = 1 - this.motionPoseTimer / this.motionPoseDuration;
      const pulse = Math.sin((1 - t) * Math.PI);
      const leanDir = Math.cos(this.motionPoseAngle) >= 0 ? 1 : -1;
      scaleX = 1 + 0.12 * pulse;
      scaleY = 1 - 0.09 * pulse;
      rotation = -leanDir * 0.08 * pulse;
      return { scaleX, scaleY, offsetX, offsetY, rotation };
    }

    if (this.motionPose === 'hurt' && this.motionPoseTimer > 0) {
      const t = 1 - this.motionPoseTimer / this.motionPoseDuration;
      const decay = 1 - t;
      scaleX = 1 + 0.14 * decay;
      scaleY = 1 - 0.14 * decay;
      offsetX = Math.sin(this.animClock * 75) * 3.5 * decay;
      rotation = Math.sin(this.animClock * 55) * 0.1 * decay;
      return { scaleX, scaleY, offsetX, offsetY, rotation };
    }

    if (this.isDashing) {
      const leanDir = this.dashVx >= 0 ? 1 : -1;
      scaleX = 1.16;
      scaleY = 0.86;
      offsetY = -3;
      rotation = leanDir * 0.14;
      return { scaleX, scaleY, offsetX, offsetY, rotation };
    }

    if (this.currentAction === 'walk') {
      const step = Math.sin(this.animClock * 12);
      offsetY = -Math.abs(step) * 3.2;
      scaleY = 1 + Math.abs(step) * 0.04 - 0.02;
      scaleX = 1 - Math.abs(step) * 0.03 + 0.015;
      rotation = step * 0.035;
    } else if (this.currentAction === 'idle') {
      const breath = Math.sin(this.animClock * 3.8);
      scaleY = 1 + breath * 0.03;
      scaleX = 1 - breath * 0.02;
    }

    return { scaleX, scaleY, offsetX, offsetY, rotation };
  }

  public draw(ctx: CanvasRenderingContext2D) {
    // 1. Subtle P1 vs CPU ground readability ring
    if (!this.isFainted) {
      ctx.save();
      const ringColor = this.isPlayer ? '#38bdf8' : '#f43f5e';
      ctx.strokeStyle = ringColor;
      ctx.globalAlpha = this.isDashing ? 0.75 : 0.45;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y + 20, this.radius * 1.18, this.radius * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Soft inner glow under fighter
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = ringColor;
      ctx.fill();
      ctx.restore();
    }

    // 2. Fading pixel-art dash/lunge afterimages
    const ghostFilter = this.getGhostFilter();
    for (const ghost of this.afterimages) {
      const ratio = ghost.life / ghost.maxLife;
      this.animator.draw(ctx, ghost.x, ghost.y, {
        opacity: ratio * 0.55,
        shadow: false,
        ghostFilter,
        overrideAction: ghost.action,
        overrideDirection: ghost.direction,
        overrideFrame: ghost.frame,
      });
    }

    // 3. Main fighter sprite with procedural squash/stretch & bounce
    const tf = this.computeProceduralTransform();
    this.animator.draw(ctx, this.x, this.y, {
      flashWhite: this.flashTimer > 0,
      opacity: this.isDashing ? 0.85 : 1.0,
      shadow: true,
      shadowRadius: this.radius * 1.08,
      scaleX: tf.scaleX,
      scaleY: tf.scaleY,
      offsetX: tf.offsetX,
      offsetY: tf.offsetY,
      rotation: tf.rotation,
    });
  }
}
