import { spriteManager } from './sprite';
import { arena } from './arena';
import { Pokemon } from './entities/pokemon';
import { createPokemon } from './entities/factory';
import { combat, mapExplosionElement } from './combat';
import { particles } from './particles';
import { sound } from './audio';
import { ui, PokemonId, POKEMON_ROSTER } from './ui';
import { feedbackManager } from './feedback';
import { Difficulty, Direction, MatchStats } from './types';

class GameApp {
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;

  private player!: Pokemon;
  private enemy!: Pokemon;

  private currentPlayerId: PokemonId = 'charizard';
  private currentBotId: PokemonId = 'blastoise';
  private currentDifficulty: Difficulty = 'easy';

  // Input states
  private keys: Record<string, boolean> = {};
  private mouseScreenX: number = 500;
  private mouseScreenY: number = 360;
  private mouseX: number = 0;
  private mouseY: number = 0;
  private lastMouseMoveTime: number = 0;
  private isMouseDownLeft: boolean = false;
  private isMouseDownRight: boolean = false;
  private bufferedAction: { type: 'basic' | 'skill1' | 'skill2'; expiresAt: number; fromKeyboard: boolean } | null = null;

  // Smooth dynamic camera (keeps full stadium framed and subtly zooms during close clashes)
  private camX: number = 0;
  private camY: number = 0;
  private camZoom: number = 0.75;

  // Screen shake & hitstop
  private screenShakeAmount: number = 0;
  private hitstopTimer: number = 0;

  // Match statistics
  private matchStats: MatchStats = {
    damageDealt: 0,
    hitsLanded: 0,
    superEffectiveHits: 0,
    dodges: 0,
  };

  private lastTime: number = 0;

  public async start() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;

    this.setupInputs();

    ui.onStartBattleCallback = (playerId: PokemonId, botId: PokemonId, difficulty: Difficulty) => {
      this.currentPlayerId = playerId;
      this.currentBotId = botId;
      this.currentDifficulty = difficulty;
      this.startMatch(playerId, botId, difficulty);
    };

    ui.init();
    feedbackManager.init();

    const rematchBtn = document.getElementById('rematch-btn');
    if (rematchBtn) {
      rematchBtn.addEventListener('click', () => {
        this.startMatch(this.currentPlayerId, this.currentBotId, this.currentDifficulty);
      });
    }

    await spriteManager.preload(['0003', '0006', '0009', '0448']);

    this.player = createPokemon('charizard', -180, 0, true);
    this.enemy = createPokemon('blastoise', 180, 0, false);

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  public startMatch(playerId: PokemonId, botId: PokemonId, difficulty: Difficulty = 'easy') {
    this.currentPlayerId = playerId;
    this.currentBotId = botId;
    this.currentDifficulty = difficulty;

    this.player = createPokemon(playerId, -180, 0, true);
    this.enemy = createPokemon(botId, 180, 0, false);
    this.enemy.difficulty = difficulty;

    this.player.lookAt(180, 0);
    this.enemy.lookAt(-180, 0);

    combat.projectiles = [];
    combat.meleeHitboxes = [];
    combat.damageNumbers = [];
    combat.telegraphs = [];
    particles.clear();
    this.bufferedAction = null;
    this.hitstopTimer = 0;
    this.matchStats = {
      damageDealt: 0,
      hitsLanded: 0,
      superEffectiveHits: 0,
      dodges: 0,
    };
    this.camX = 0;
    this.camY = 0;
    this.camZoom = 0.75;

    const playerMeta = POKEMON_ROSTER[playerId];
    const enemyMeta = POKEMON_ROSTER[botId];

    arena.playerLabel = playerMeta.name;
    arena.enemyLabel = enemyMeta.name;

    ui.setupFighterHUD(playerMeta, enemyMeta, difficulty);
    ui.showIntro(playerMeta.name, enemyMeta.name);
    feedbackManager.setMatchContext(`${playerMeta.name} vs ${enemyMeta.name} (${difficulty.toUpperCase()})`);
    void feedbackManager.trackMatchStart();
  }

  private setupInputs() {
    window.addEventListener('keydown', (e) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        feedbackManager.isOpen() ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isTyping) return;

      this.keys[e.code] = true;

      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.handleDash();
      }
      if (e.code === 'Space' || e.code === 'KeyE') {
        this.handleSkill2(true);
      }
      if (e.code === 'KeyJ') {
        this.handleBasicAttack(true);
      }
      if (e.code === 'KeyK') {
        this.handleSkill1(true);
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;

      this.mouseScreenX = (e.clientX - rect.left) * scaleX;
      this.mouseScreenY = (e.clientY - rect.top) * scaleY;
      this.updateWorldMouse();
      this.lastMouseMoveTime = performance.now();
    });

    this.canvas.addEventListener('mousedown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      this.mouseScreenX = (e.clientX - rect.left) * scaleX;
      this.mouseScreenY = (e.clientY - rect.top) * scaleY;
      this.updateWorldMouse();
      this.lastMouseMoveTime = performance.now();

      if (e.button === 0) {
        this.isMouseDownLeft = true;
        this.handleBasicAttack(false);
      } else if (e.button === 2) {
        this.isMouseDownRight = true;
        this.handleSkill1(false);
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) {
        this.isMouseDownLeft = false;
      } else if (e.button === 2) {
        this.isMouseDownRight = false;
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private updateWorldMouse() {
    this.mouseX = (this.mouseScreenX - this.canvas.width / 2) / this.camZoom + this.camX;
    this.mouseY = (this.mouseScreenY - this.canvas.height / 2) / this.camZoom + this.camY;
  }

  private updateCamera(dt: number) {
    if (!this.player || !this.enemy) return;

    const midX = (this.player.x + this.enemy.x) * 0.5;
    const midY = (this.player.y + this.enemy.y) * 0.5;
    const dist = Math.hypot(this.player.x - this.enemy.x, this.player.y - this.enemy.y);

    // Base zoom 0.72 fits the entire stadium + wall cleanly inside 1000x720; zooms in gently on close clashes
    const closeness = Math.max(0, Math.min(1, 1 - (dist - 120) / 420));
    const targetZoom = ui.gameState === 'fighting' ? 0.73 + closeness * 0.14 : 0.73;

    // Gentle camera lead toward midpoint, clamped so the arena stays well framed
    const maxPan = 75 * (targetZoom - 0.7) * 5;
    const targetX = Math.max(-maxPan, Math.min(maxPan, midX * 0.28));
    const targetY = Math.max(-maxPan, Math.min(maxPan, midY * 0.28));

    const lerp = Math.min(1, dt * 4.5);
    this.camX += (targetX - this.camX) * lerp;
    this.camY += (targetY - this.camY) * lerp;
    this.camZoom += (targetZoom - this.camZoom) * lerp;

    this.updateWorldMouse();
  }

  private handleDash() {
    if (ui.gameState !== 'fighting' || !this.player) return;
    let dx = 0;
    let dy = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) dy -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) dy += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) dx -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) dx += 1;

    this.player.dash(dx, dy);
  }

  private getAimTarget(fromKeyboard: boolean): { x: number; y: number } {
    const mouseIdle = performance.now() - this.lastMouseMoveTime > 2500;
    if (fromKeyboard && mouseIdle && this.player) {
      const dirAngles = [
        Math.PI / 2,
        Math.PI / 4,
        0,
        -Math.PI / 4,
        -Math.PI / 2,
        (-3 * Math.PI) / 4,
        Math.PI,
        (3 * Math.PI) / 4,
      ];
      const angle = dirAngles[this.player.facingDirection as Direction] ?? 0;
      return {
        x: this.player.x + Math.cos(angle) * 180,
        y: this.player.y + Math.sin(angle) * 180,
      };
    }
    return { x: this.mouseX, y: this.mouseY };
  }

  private tryExecuteAttack(type: 'basic' | 'skill1' | 'skill2', fromKeyboard: boolean): boolean {
    if (ui.gameState !== 'fighting' || !this.player) return false;
    const aim = this.getAimTarget(fromKeyboard);
    if (type === 'basic') return this.player.castBasicAttack(aim.x, aim.y);
    if (type === 'skill1') return this.player.castSkill1(aim.x, aim.y);
    return this.player.castSkill2(aim.x, aim.y);
  }

  private handleBasicAttack(fromKeyboard: boolean = false) {
    if (ui.gameState !== 'fighting' || !this.player) return;
    if (!this.tryExecuteAttack('basic', fromKeyboard)) {
      this.bufferedAction = { type: 'basic', expiresAt: performance.now() + 160, fromKeyboard };
    }
  }

  private handleSkill1(fromKeyboard: boolean = false) {
    if (ui.gameState !== 'fighting' || !this.player) return;
    if (!this.tryExecuteAttack('skill1', fromKeyboard)) {
      this.bufferedAction = { type: 'skill1', expiresAt: performance.now() + 160, fromKeyboard };
    }
  }

  private handleSkill2(fromKeyboard: boolean = false) {
    if (ui.gameState !== 'fighting' || !this.player) return;
    if (!this.tryExecuteAttack('skill2', fromKeyboard)) {
      this.bufferedAction = { type: 'skill2', expiresAt: performance.now() + 160, fromKeyboard };
    }
  }

  private processPlayerMovement(_dt: number) {
    if (!this.player || this.player.isDashing || this.player.isFainted || this.player.hurtTimer > 0) return;

    let moveX = 0;
    let moveY = 0;

    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveY -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveY += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveX -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveX += 1;

    const len = Math.hypot(moveX, moveY);
    if (len > 0.001) {
      const spd = this.player.stats.speed;
      this.player.vx = (moveX / len) * spd;
      this.player.vy = (moveY / len) * spd;

      if (this.player.actionLockTimer <= 0) {
        this.player.lookAt(this.player.x + moveX, this.player.y + moveY);
        this.player.setAction('walk');
      }
    } else {
      if (this.player.actionLockTimer <= 0) {
        this.player.setAction('idle');
      }
    }
  }

  private checkCombatCollisions() {
    // 0. Opposing Projectiles Clash
    for (let i = combat.projectiles.length - 1; i >= 0; i--) {
      const p1 = combat.projectiles[i];
      if (!p1 || p1.hasHitTarget) continue;

      for (let j = i - 1; j >= 0; j--) {
        const p2 = combat.projectiles[j];
        if (!p2 || p2.hasHitTarget || p1.owner === p2.owner) continue;

        const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        if (dist < p1.radius + p2.radius) {
          const mx = (p1.x + p2.x) * 0.5;
          const my = (p1.y + p2.y) * 0.5;
          const p1Heavy = !p1.isBasic;
          const p2Heavy = !p2.isBasic;

          if (p1Heavy && !p2Heavy) {
            particles.emitExplosion(p2.x, p2.y, mapExplosionElement(p2.element));
            combat.projectiles.splice(j, 1);
            i--;
            sound.playHit(false);
          } else if (p2Heavy && !p1Heavy) {
            particles.emitExplosion(p1.x, p1.y, mapExplosionElement(p1.element));
            combat.projectiles.splice(i, 1);
            sound.playHit(false);
            break;
          } else {
            // Equal tier clash: both detonate at midpoint
            if (p1.isFireBlast && !p1.hasExploded) combat.explodeFireBlast(p1);
            else particles.emitExplosion(mx, my, mapExplosionElement(p1.element));

            if (p2.isFireBlast && !p2.hasExploded) combat.explodeFireBlast(p2);
            else particles.emitExplosion(mx, my, mapExplosionElement(p2.element));

            combat.spawnDamageNumber(mx, my - 14, 'CLASH!', '#fde047', p1Heavy ? 1.1 : 0.85);
            arena.triggerCenterPulse('#fde047', p1Heavy ? 1.1 : 0.6);
            this.screenShakeAmount = Math.max(this.screenShakeAmount, p1Heavy ? 7 : 3.5);
            if (p1Heavy) this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
            sound.playHit(p1Heavy);

            combat.projectiles.splice(i, 1);
            combat.projectiles.splice(j, 1);
            i--;
            break;
          }
        }
      }
    }

    // 1. Projectiles vs Entities
    for (let i = combat.projectiles.length - 1; i >= 0; i--) {
      const p = combat.projectiles[i];

      if (p.owner === 'player' && this.enemy && !this.enemy.isFainted) {
        if (p.hasHitTarget) continue;
        const dist = Math.hypot(p.x - this.enemy.x, p.y - this.enemy.y);
        if (dist < p.radius + this.enemy.radius) {
          p.hasHitTarget = true;
          const kx = p.vx * 0.25;
          const ky = p.vy * 0.25;
          const hit = this.enemy.takeDamage(p.damage, p.element, kx, ky, p.isBasic ? 0.05 : 0.28);
          if (hit.dealt > 0) {
            this.matchStats.damageDealt += hit.dealt;
            this.matchStats.hitsLanded += 1;
            if (hit.mult >= 1.35) this.matchStats.superEffectiveHits += 1;
          }

          if (!p.isBasic) {
            this.screenShakeAmount = Math.max(this.screenShakeAmount, p.scale ? p.scale * 4.5 : 5);
            if (hit.dealt > 0) this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
            arena.triggerCenterPulse(this.player.getElementAccentColor(), 0.9);
          }

          if (p.isFireBlast && !p.hasExploded) {
            combat.explodeFireBlast(p);
          } else {
            particles.emitExplosion(p.x, p.y, mapExplosionElement(p.element));
          }

          if (!p.piercing) {
            combat.projectiles.splice(i, 1);
            continue;
          }
        }
      } else if (p.owner === 'enemy' && this.player && !this.player.isFainted) {
        if (p.hasHitTarget) continue;
        const dist = Math.hypot(p.x - this.player.x, p.y - this.player.y);
        if (dist < p.radius + this.player.radius) {
          p.hasHitTarget = true;
          const kx = p.vx * 0.35;
          const ky = p.vy * 0.35;
          const hit = this.player.takeDamage(p.damage, p.element, kx, ky, p.isBasic ? 0.05 : 0.28);
          if (hit.dodged) {
            this.matchStats.dodges += 1;
          }

          particles.emitExplosion(p.x, p.y, mapExplosionElement(p.element));
          this.screenShakeAmount = Math.max(this.screenShakeAmount, p.scale ? p.scale * 5.5 : 4);
          if (!p.isBasic) {
            if (hit.dealt > 0) this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
            arena.triggerCenterPulse(this.enemy.getElementAccentColor(), 0.85);
          }

          if (!p.piercing) {
            combat.projectiles.splice(i, 1);
            continue;
          }
        }
      }
    }

    // 2. Melee Hitboxes vs Entities
    for (const m of combat.meleeHitboxes) {
      if (m.hasHit) continue;

      if (m.owner === 'player' && this.enemy && !this.enemy.isFainted) {
        const dist = Math.hypot(m.x - this.enemy.x, m.y - this.enemy.y);
        if (dist < m.radius + this.enemy.radius) {
          m.hasHit = true;
          const angle = Math.atan2(this.enemy.y - this.player.y, this.enemy.x - this.player.x);
          const kx = Math.cos(angle) * 360;
          const ky = Math.sin(angle) * 360;

          const hit = this.enemy.takeDamage(m.damage, m.element, kx, ky);
          if (hit.dealt > 0) {
            this.matchStats.damageDealt += hit.dealt;
            this.matchStats.hitsLanded += 1;
            if (hit.mult >= 1.35) this.matchStats.superEffectiveHits += 1;
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
            particles.emitExplosion(this.enemy.x, this.enemy.y, mapExplosionElement(m.element));
          }

          this.screenShakeAmount = Math.max(this.screenShakeAmount, 7.5);
          arena.triggerCenterPulse(this.player.getElementAccentColor(), 1.0);
        }
      } else if (m.owner === 'enemy' && this.player && !this.player.isFainted) {
        const dist = Math.hypot(m.x - this.player.x, m.y - this.player.y);
        if (dist < m.radius + this.player.radius) {
          m.hasHit = true;
          const angle = Math.atan2(this.player.y - this.enemy.y, this.player.x - this.enemy.x);
          const kx = Math.cos(angle) * 320;
          const ky = Math.sin(angle) * 320;

          const hit = this.player.takeDamage(m.damage, m.element, kx, ky);
          if (hit.dodged) {
            this.matchStats.dodges += 1;
          } else if (hit.dealt > 0) {
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
            particles.emitExplosion(this.player.x, this.player.y, mapExplosionElement(m.element));
          }
          this.screenShakeAmount = Math.max(this.screenShakeAmount, 8.5);
          arena.triggerCenterPulse(this.enemy.getElementAccentColor(), 1.0);
        }
      }
    }
  }

  private loop(timestamp: number) {
    const rawDt = (timestamp - this.lastTime) / 1000;
    this.lastTime = timestamp;
    const dt = Math.min(rawDt, 0.1);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      if (this.screenShakeAmount > 0) {
        this.screenShakeAmount = Math.max(0, this.screenShakeAmount - dt * 16);
      }
      this.render();
      requestAnimationFrame((t) => this.loop(t));
      return;
    }

    arena.update(dt);

    if (this.player) {
      if (ui.gameState === 'fighting') {
        if (this.bufferedAction) {
          if (performance.now() <= this.bufferedAction.expiresAt) {
            if (this.tryExecuteAttack(this.bufferedAction.type, this.bufferedAction.fromKeyboard)) {
              this.bufferedAction = null;
            }
          } else {
            this.bufferedAction = null;
          }
        }
        if (this.isMouseDownLeft) {
          this.tryExecuteAttack('basic', false);
        }
      }
      this.processPlayerMovement(dt);
      this.player.update(dt, arena.radius);
    }

    if (this.enemy) {
      if (ui.gameState === 'fighting') {
        this.enemy.updateAI(dt, this.player, arena.radius);
      }
      this.enemy.update(dt, arena.radius);
    }

    this.updateCamera(dt);

    combat.update(dt, arena.radius);
    particles.update(dt);

    if (ui.gameState === 'fighting') {
      this.checkCombatCollisions();
    }

    if (this.player && this.enemy) {
      const playerMeta = POKEMON_ROSTER[this.currentPlayerId];
      ui.update(dt, this.player, this.enemy, this.matchStats, playerMeta);
    }

    if (this.screenShakeAmount > 0) {
      this.screenShakeAmount = Math.max(0, this.screenShakeAmount - dt * 26);
    }

    this.render();

    requestAnimationFrame((t) => this.loop(t));
  }

  private render() {
    const ctx = this.ctx;
    const width = this.canvas.width;
    const height = this.canvas.height;

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    // Apply smooth dynamic camera transform + screen shake
    ctx.translate(width / 2, height / 2);

    if (this.screenShakeAmount > 0) {
      const shakeX = (Math.random() - 0.5) * this.screenShakeAmount * 2;
      const shakeY = (Math.random() - 0.5) * this.screenShakeAmount * 2;
      ctx.translate(shakeX, shakeY);
    }

    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 1. Colosseum Arena
    arena.draw(ctx);

    // 2. Ground Marks, Elemental Ground Lighting & Enemy Telegraphs
    particles.drawGroundMarks(ctx);
    combat.drawProjectileGroundLights(ctx);
    combat.drawTelegraphs(ctx);

    // 3. Entities (sorted by Y for proper 2.5D overlap)
    if (this.player && this.enemy) {
      const entities = [this.player, this.enemy];
      entities.sort((a, b) => a.y - b.y);
      for (const ent of entities) {
        ent.draw(ctx);
      }
    }

    // 4. Projectiles & Particles
    combat.drawProjectiles(ctx);
    particles.draw(ctx);

    // 5. Floating Stadium Motes / Atmospheric Depth
    arena.drawAtmosphere(ctx);

    // 6. Floating Damage Numbers
    combat.drawDamageNumbers(ctx);

    // 7. Crosshair Reticle
    if (ui.gameState !== 'menu') {
      this.drawReticle(ctx);
    }

    ctx.restore();
  }

  private drawReticle(ctx: CanvasRenderingContext2D) {
    ctx.save();
    const accent = this.player ? this.player.getElementAccentColor() : '#38bdf8';

    if (ui.gameState === 'fighting' && this.player && !this.player.isFainted) {
      const dx = this.mouseX - this.player.x;
      const dy = this.mouseY - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 14) {
        const angle = Math.atan2(dy, dx);
        ctx.save();
        ctx.strokeStyle = `${accent}38`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 7]);
        ctx.beginPath();
        ctx.moveTo(this.player.x + Math.cos(angle) * 28, this.player.y + Math.sin(angle) * 28);
        ctx.lineTo(this.mouseX, this.mouseY);
        ctx.stroke();

        if (dist < 125) {
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.52)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(this.player.x, this.player.y, 58, angle - 0.55, angle + 0.55);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 8;

    ctx.beginPath();
    ctx.arc(this.mouseX, this.mouseY, 12, 0, Math.PI * 2);
    ctx.stroke();

    // Skill 1 (left arc) and Skill 2 (right arc) readiness gauges around the reticle
    if (this.player) {
      const skillList = Object.values(this.player.getSkills());
      const sk1 = skillList[1];
      const sk2 = skillList[2];
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      if (sk1) {
        const ready1 = sk1.currentCooldown <= 0 ? 1 : Math.max(0, 1 - sk1.currentCooldown / sk1.cooldown);
        ctx.strokeStyle = sk1.currentCooldown <= 0 && this.player.stats.stamina >= sk1.staminaCost ? '#facc15' : 'rgba(148, 163, 184, 0.4)';
        ctx.beginPath();
        ctx.arc(this.mouseX, this.mouseY, 17, Math.PI * 0.65, Math.PI * 0.65 + Math.PI * 0.7 * ready1);
        ctx.stroke();
      }
      if (sk2) {
        const ready2 = sk2.currentCooldown <= 0 ? 1 : Math.max(0, 1 - sk2.currentCooldown / sk2.cooldown);
        ctx.strokeStyle = sk2.currentCooldown <= 0 && this.player.stats.stamina >= sk2.staminaCost ? '#f43f5e' : 'rgba(148, 163, 184, 0.4)';
        ctx.beginPath();
        ctx.arc(this.mouseX, this.mouseY, 17, -Math.PI * 0.35, -Math.PI * 0.35 + Math.PI * 0.7 * ready2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.beginPath();
    ctx.moveTo(this.mouseX - 18, this.mouseY);
    ctx.lineTo(this.mouseX - 6, this.mouseY);
    ctx.moveTo(this.mouseX + 6, this.mouseY);
    ctx.lineTo(this.mouseX + 18, this.mouseY);
    ctx.moveTo(this.mouseX, this.mouseY - 18);
    ctx.lineTo(this.mouseX, this.mouseY - 6);
    ctx.moveTo(this.mouseX, this.mouseY + 6);
    ctx.lineTo(this.mouseX, this.mouseY + 18);
    ctx.stroke();

    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(this.mouseX, this.mouseY, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const app = new GameApp();
  app.start().catch((err) => console.error('Error starting game:', err));
});
