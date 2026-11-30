import { Pokemon } from './entities/pokemon';
import { SpriteAnimator, spriteManager } from './sprite';
import { sound } from './audio';
import { Difficulty, Direction } from './types';

export type GameState = 'menu' | 'intro' | 'fighting' | 'finished';
export type PokemonId = 'charizard' | 'blastoise' | 'venusaur' | 'lucario';

export interface PokemonMeta {
  id: PokemonId;
  name: string;
  dex: string;
  title: string;
  typeBadge1: string;
  typeClass1: string;
  typeBadge2?: string;
  typeClass2?: string;
  portrait: string;
  angryPortrait: string;
  color: string;
  hp: number;
  speed: number;
  power: number;
  skills: { key: string; name: string; icon: string }[];
}

export const POKEMON_ROSTER: Record<PokemonId, PokemonMeta> = {
  charizard: {
    id: 'charizard',
    name: 'CHARIZARD',
    dex: '0006',
    title: 'Flame Pokémon',
    typeBadge1: 'FIRE',
    typeClass1: 'type-fire',
    typeBadge2: 'FLYING',
    typeClass2: 'type-flying',
    portrait: '/assets/portraits/charizard_Normal.png',
    angryPortrait: '/assets/portraits/charizard_Angry.png',
    color: '#f97316',
    hp: 280,
    speed: 215,
    power: 84,
    skills: [
      { key: 'L-CLICK', name: 'Flamethrower', icon: '🔥' },
      { key: 'R-CLICK', name: 'Dragon Claw', icon: '⚔️' },
      { key: 'SPACE', name: 'Fire Blast', icon: '💥' },
      { key: 'SHIFT', name: 'Wing Dash', icon: '💨' },
    ],
  },
  blastoise: {
    id: 'blastoise',
    name: 'BLASTOISE',
    dex: '0009',
    title: 'Shellfish Pokémon',
    typeBadge1: 'WATER',
    typeClass1: 'type-water',
    portrait: '/assets/portraits/blastoise_Normal.png',
    angryPortrait: '/assets/portraits/blastoise_Angry.png',
    color: '#38bdf8',
    hp: 310,
    speed: 185,
    power: 83,
    skills: [
      { key: 'L-CLICK', name: 'Water Gun', icon: '💧' },
      { key: 'R-CLICK', name: 'Skull Bash', icon: '🛡️' },
      { key: 'SPACE', name: 'Hydro Pump', icon: '🌊' },
      { key: 'SHIFT', name: 'Rapid Spin', icon: '💨' },
    ],
  },
  venusaur: {
    id: 'venusaur',
    name: 'VENUSAUR',
    dex: '0003',
    title: 'Seed Pokémon',
    typeBadge1: 'GRASS',
    typeClass1: 'type-grass',
    typeBadge2: 'POISON',
    typeClass2: 'type-poison',
    portrait: '/assets/portraits/venusaur_Normal.png',
    angryPortrait: '/assets/portraits/venusaur_Angry.png',
    color: '#4ade80',
    hp: 320,
    speed: 180,
    power: 82,
    skills: [
      { key: 'L-CLICK', name: 'Razor Leaf', icon: '🍃' },
      { key: 'R-CLICK', name: 'Vine Whip', icon: '🌿' },
      { key: 'SPACE', name: 'Solar Beam', icon: '☀️' },
      { key: 'SHIFT', name: 'Petal Dash', icon: '🌸' },
    ],
  },
  lucario: {
    id: 'lucario',
    name: 'LUCARIO',
    dex: '0448',
    title: 'Aura Pokémon',
    typeBadge1: 'FIGHTING',
    typeClass1: 'type-fighting',
    typeBadge2: 'STEEL',
    typeClass2: 'type-steel',
    portrait: '/assets/portraits/lucario_Normal.png',
    angryPortrait: '/assets/portraits/lucario_Angry.png',
    color: '#60a5fa',
    hp: 270,
    speed: 230,
    power: 110,
    skills: [
      { key: 'L-CLICK', name: 'Aura Sphere', icon: '🔮' },
      { key: 'R-CLICK', name: 'Close Combat', icon: '🥊' },
      { key: 'SPACE', name: 'Bone Rush', icon: '⚡' },
      { key: 'SHIFT', name: 'Extreme Speed', icon: '💨' },
    ],
  },
};

export class UIManager {
  private selectionScreen!: HTMLElement;
  public selectedPlayerId: PokemonId = 'charizard';
  public selectedBotId: PokemonId | 'random' = 'blastoise';
  public selectedDifficulty: Difficulty = 'easy';
  public onStartBattleCallback?: (playerId: PokemonId, botId: PokemonId, difficulty: Difficulty) => void;

  // VS Preview elements
  private vsCanvas: HTMLCanvasElement | null = null;
  private vsCtx: CanvasRenderingContext2D | null = null;
  private vsP1Animator: SpriteAnimator = new SpriteAnimator('0006');
  private vsCpuAnimator: SpriteAnimator = new SpriteAnimator('0009');
  private vsP1Name!: HTMLElement;
  private vsCpuName!: HTMLElement;
  private vsStatsEl!: HTMLElement;
  private vsMovesEl!: HTMLElement;

  // In-Game Top HUD
  private playerCardName!: HTMLElement;
  private playerTypeTags!: HTMLElement;
  private playerHpBar!: HTMLElement;
  private playerHpDelayBar!: HTMLElement;
  private playerHpText!: HTMLElement;
  private playerStaminaBar!: HTMLElement;
  private playerPortrait!: HTMLImageElement;
  private playerPortraitBox!: HTMLElement;

  private enemyCardName!: HTMLElement;
  private enemyTypeTags!: HTMLElement;
  private enemyHpBar!: HTMLElement;
  private enemyHpDelayBar!: HTMLElement;
  private enemyHpText!: HTMLElement;
  private enemyPortrait!: HTMLImageElement;
  private enemyPortraitBox!: HTMLElement;

  private lastPlayerHitSeen: number = 0;
  private lastEnemyHitSeen: number = 0;

  private timerText!: HTMLElement;

  // Action Hotbar Slots
  private slotEls: HTMLElement[] = [];
  private slotIcons: HTMLElement[] = [];
  private slotNames: HTMLElement[] = [];
  private slotKeys: HTMLElement[] = [];
  private slotOverlays: HTMLElement[] = [];

  // Match Banner Overlay
  private bannerOverlay!: HTMLElement;
  private bannerTitle!: HTMLElement;
  private bannerSubtitle!: HTMLElement;
  private rematchBtn!: HTMLElement;
  private changeFightersBtn!: HTMLElement;

  private matchTime: number = 0;
  public gameState: GameState = 'menu';

  public init() {
    this.selectionScreen = document.getElementById('selection-screen')!;

    // VS Preview elements
    this.vsCanvas = document.getElementById('vs-preview-canvas') as HTMLCanvasElement | null;
    this.vsCtx = this.vsCanvas ? this.vsCanvas.getContext('2d') : null;
    this.vsP1Name = document.getElementById('vs-p1-name')!;
    this.vsCpuName = document.getElementById('vs-cpu-name')!;
    this.vsStatsEl = document.getElementById('vs-stats-compare')!;
    this.vsMovesEl = document.getElementById('vs-moves-strip')!;

    // Top HUD
    this.playerCardName = document.getElementById('player-name')!;
    this.playerTypeTags = document.getElementById('player-types')!;
    this.playerHpBar = document.getElementById('player-hp-fill')!;
    this.playerHpDelayBar = document.getElementById('player-hp-delay')!;
    this.playerHpText = document.getElementById('player-hp-text')!;
    this.playerStaminaBar = document.getElementById('player-stamina-fill')!;
    this.playerPortrait = document.getElementById('player-portrait') as HTMLImageElement;
    this.playerPortraitBox = this.playerPortrait.parentElement!;

    this.enemyCardName = document.getElementById('enemy-name')!;
    this.enemyTypeTags = document.getElementById('enemy-types')!;
    this.enemyHpBar = document.getElementById('enemy-hp-fill')!;
    this.enemyHpDelayBar = document.getElementById('enemy-hp-delay')!;
    this.enemyHpText = document.getElementById('enemy-hp-text')!;
    this.enemyPortrait = document.getElementById('enemy-portrait') as HTMLImageElement;
    this.enemyPortraitBox = this.enemyPortrait.parentElement!;

    this.timerText = document.getElementById('match-timer')!;

    // Action Slots (4 slots)
    for (let i = 0; i < 4; i++) {
      const iconEl = document.getElementById(`skill-icon-${i}`)!;
      this.slotIcons.push(iconEl);
      this.slotEls.push(iconEl.parentElement!);
      this.slotNames.push(document.getElementById(`skill-name-${i}`)!);
      this.slotKeys.push(document.getElementById(`skill-key-${i}`)!);
      this.slotOverlays.push(document.getElementById(`skill-cd-${i}`)!);
    }

    // Banner
    this.bannerOverlay = document.getElementById('match-banner')!;
    this.bannerTitle = document.getElementById('banner-title')!;
    this.bannerSubtitle = document.getElementById('banner-subtitle')!;
    this.rematchBtn = document.getElementById('rematch-btn')!;
    this.changeFightersBtn = document.getElementById('change-fighters-btn')!;

    // Sound toggle
    const toggleSound = () => {
      sound.enabled = !sound.enabled;
      const label = sound.enabled ? '🔊 SOUND ON' : '🔇 MUTED';
      document.querySelectorAll('.sound-toggle-btn, #sound-toggle-btn').forEach((btn) => {
        btn.textContent = label;
        btn.classList.toggle('muted', !sound.enabled);
      });
    };

    document.querySelectorAll('.sound-toggle-btn, #sound-toggle-btn').forEach((btn) => {
      btn.addEventListener('click', toggleSound);
    });

    // Compact controls help toggle
    const helpBtn = document.getElementById('controls-help-btn');
    const controlsHint = document.getElementById('controls-hint');
    if (helpBtn && controlsHint) {
      helpBtn.addEventListener('click', () => {
        const isOpen = controlsHint.classList.toggle('visible');
        helpBtn.classList.toggle('active', isOpen);
      });
    }

    this.changeFightersBtn.addEventListener('click', () => {
      this.showSelectionScreen();
    });

    this.setupSelectionUI();
    this.refreshVsPreview();
    this.showSelectionScreen();
  }

  private setupSelectionUI() {
    const playerPills = document.querySelectorAll('.roster-card.p1');
    playerPills.forEach((card) => {
      card.addEventListener('click', () => {
        playerPills.forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
        this.selectedPlayerId = card.getAttribute('data-id') as PokemonId;
        this.refreshVsPreview();
      });
    });

    const botPills = document.querySelectorAll('.roster-card.cpu');
    botPills.forEach((card) => {
      card.addEventListener('click', () => {
        botPills.forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
        const botVal = card.getAttribute('data-id');
        this.selectedBotId = botVal === 'random' ? 'random' : (botVal as PokemonId);
        this.refreshVsPreview();
      });
    });

    const diffBtns = document.querySelectorAll('.diff-btn');
    diffBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        diffBtns.forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        this.selectedDifficulty = (btn.getAttribute('data-diff') as Difficulty) || 'easy';
      });
    });

    const startBtn = document.getElementById('start-battle-btn');
    if (startBtn) {
      startBtn.addEventListener('click', () => {
        let actualBotId = this.selectedBotId;
        if (actualBotId === 'random') {
          const ids: PokemonId[] = ['charizard', 'blastoise', 'venusaur', 'lucario'];
          actualBotId = ids[Math.floor(Math.random() * ids.length)];
        }
        this.selectionScreen.style.display = 'none';
        if (this.onStartBattleCallback) {
          this.onStartBattleCallback(this.selectedPlayerId, actualBotId as PokemonId, this.selectedDifficulty);
        }
      });
    }
  }

  private refreshVsPreview() {
    const p1 = POKEMON_ROSTER[this.selectedPlayerId];
    const cpuId: PokemonId = this.selectedBotId === 'random' ? 'blastoise' : this.selectedBotId;
    const cpu = POKEMON_ROSTER[cpuId];

    this.vsP1Animator = new SpriteAnimator(p1.dex);
    this.vsP1Animator.setAction('idle', true);
    this.vsP1Animator.setDirection(Direction.East);

    this.vsCpuAnimator = new SpriteAnimator(cpu.dex);
    this.vsCpuAnimator.setAction('idle', true);
    this.vsCpuAnimator.setDirection(Direction.West);

    if (this.vsP1Name) {
      this.vsP1Name.textContent = p1.name;
      this.vsP1Name.style.color = p1.color;
    }
    if (this.vsCpuName) {
      this.vsCpuName.textContent = cpu.name;
      this.vsCpuName.style.color = cpu.color;
    }

    if (this.vsStatsEl) {
      const renderStat = (label: string, v1: number, v2: number, max: number) => `
        <div class="vs-stat-row">
          <div class="vs-stat-bar left"><span style="width:${Math.round((v1 / max) * 100)}%;background:${p1.color}"></span></div>
          <span class="vs-stat-label">${label}</span>
          <div class="vs-stat-bar right"><span style="width:${Math.round((v2 / max) * 100)}%;background:${cpu.color}"></span></div>
        </div>
      `;
      this.vsStatsEl.innerHTML =
        renderStat('HP', p1.hp, cpu.hp, 340) +
        renderStat('SPD', p1.speed, cpu.speed, 250) +
        renderStat('PWR', p1.power, cpu.power, 120);
    }

    if (this.vsMovesEl) {
      this.vsMovesEl.innerHTML = p1.skills
        .map(
          (sk) => `
          <div class="vs-move-chip">
            <span class="vs-move-icon">${sk.icon}</span>
            <span class="vs-move-name">${sk.name}</span>
            <span class="vs-move-key">${sk.key}</span>
          </div>`
        )
        .join('');
    }
  }

  private renderVsPreview(dt: number) {
    if (!this.vsCtx || !this.vsCanvas || !spriteManager.isReady()) return;

    const ctx = this.vsCtx;
    const w = this.vsCanvas.width;
    const h = this.vsCanvas.height;

    this.vsP1Animator.update(dt);
    this.vsCpuAnimator.update(dt);

    ctx.clearRect(0, 0, w, h);

    // Dual colored spotlight pools under the two animated sprites
    const p1 = POKEMON_ROSTER[this.selectedPlayerId];
    const cpuId: PokemonId = this.selectedBotId === 'random' ? 'blastoise' : this.selectedBotId;
    const cpu = POKEMON_ROSTER[cpuId];

    const drawStagePad = (cx: number, cy: number, color: string) => {
      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy + 16, 4, cx, cy + 16, 56);
      grad.addColorStop(0, `${color}55`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, 56, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawStagePad(w * 0.27, h * 0.58, p1.color);
    drawStagePad(w * 0.73, h * 0.58, cpu.color);

    this.vsP1Animator.draw(ctx, w * 0.27, h * 0.58, { shadowRadius: 26, overrideScale: 2.8 });
    this.vsCpuAnimator.draw(ctx, w * 0.73, h * 0.58, { shadowRadius: 26, overrideScale: 2.8 });
  }

  public showSelectionScreen() {
    this.gameState = 'menu';
    this.bannerOverlay.style.display = 'none';
    this.selectionScreen.style.display = 'flex';
  }

  public setupFighterHUD(playerMeta: PokemonMeta, enemyMeta: PokemonMeta) {
    this.playerCardName.textContent = playerMeta.name;
    this.playerCardName.style.color = playerMeta.color;
    this.playerPortrait.src = playerMeta.portrait;

    let pTags = `<span class="type-tag ${playerMeta.typeClass1}">${playerMeta.typeBadge1}</span>`;
    if (playerMeta.typeBadge2 && playerMeta.typeClass2) {
      pTags += `<span class="type-tag ${playerMeta.typeClass2}">${playerMeta.typeBadge2}</span>`;
    }
    this.playerTypeTags.innerHTML = pTags;

    this.enemyCardName.textContent = `${enemyMeta.name} [CPU]`;
    this.enemyCardName.style.color = enemyMeta.color;
    this.enemyPortrait.src = enemyMeta.angryPortrait;

    let eTags = `<span class="type-tag ${enemyMeta.typeClass1}">${enemyMeta.typeBadge1}</span>`;
    if (enemyMeta.typeBadge2 && enemyMeta.typeClass2) {
      eTags += `<span class="type-tag ${enemyMeta.typeClass2}">${enemyMeta.typeBadge2}</span>`;
    }
    this.enemyTypeTags.innerHTML = eTags;

    this.playerHpBar.style.width = '100%';
    this.playerHpDelayBar.style.width = '100%';
    this.playerHpBar.style.backgroundColor = '#22c55e';
    this.playerHpText.textContent = `${playerMeta.hp} / ${playerMeta.hp}`;
    this.playerStaminaBar.style.width = '100%';

    this.enemyHpBar.style.width = '100%';
    this.enemyHpDelayBar.style.width = '100%';
    this.enemyHpBar.style.backgroundColor = '#22c55e';
    this.enemyHpText.textContent = `${enemyMeta.hp} / ${enemyMeta.hp}`;

    this.lastPlayerHitSeen = 0;
    this.lastEnemyHitSeen = 0;

    for (let i = 0; i < 4; i++) {
      const sk = playerMeta.skills[i];
      if (sk) {
        this.slotIcons[i].textContent = sk.icon;
        this.slotNames[i].textContent = sk.name;
        this.slotKeys[i].textContent = sk.key;
        this.slotOverlays[i].style.height = '0%';
        this.slotOverlays[i].textContent = '';
        this.slotEls[i].classList.add('ready');
      }
    }
  }

  public showIntro(playerName: string, enemyName: string) {
    this.gameState = 'intro';
    this.matchTime = 0;
    this.timerText.textContent = this.formatTime(0);
    this.bannerOverlay.style.display = 'flex';
    this.bannerTitle.textContent = 'READY...';
    this.bannerTitle.className = 'banner-text intro-pulse';
    this.bannerSubtitle.textContent = `${playerName} vs ${enemyName}`;
    this.rematchBtn.style.display = 'none';
    this.changeFightersBtn.style.display = 'none';

    setTimeout(() => {
      if (this.gameState === 'intro') {
        this.bannerTitle.textContent = 'FIGHT!';
        sound.playMatchStart();
      }
    }, 1100);

    setTimeout(() => {
      if (this.gameState === 'intro') {
        this.bannerOverlay.style.display = 'none';
        this.gameState = 'fighting';
      }
    }, 2000);
  }

  public showGameOver(won: boolean, playerDamageDealt: number) {
    if (this.gameState === 'finished') return;
    this.gameState = 'finished';

    this.bannerOverlay.style.display = 'flex';
    this.bannerTitle.textContent = won ? 'VICTORY!' : 'DEFEATED!';
    this.bannerTitle.className = won ? 'banner-text victory' : 'banner-text defeat';
    this.bannerSubtitle.innerHTML = `
      Match Time: ${this.formatTime(this.matchTime)}<br/>
      Total Damage Dealt: <span style="color:#ffcc00">${playerDamageDealt}</span>
    `;
    this.rematchBtn.style.display = 'inline-block';
    this.changeFightersBtn.style.display = 'inline-block';

    if (won) {
      sound.playVictory();
    }
  }

  private triggerPortraitHit(box: HTMLElement) {
    box.classList.remove('portrait-hit');
    void box.offsetWidth;
    box.classList.add('portrait-hit');
  }

  public update(
    dt: number,
    player: Pokemon,
    enemy: Pokemon,
    totalPlayerDamageDealt: number,
    playerMeta: PokemonMeta
  ) {
    if (this.gameState === 'menu') {
      this.renderVsPreview(dt);
      return;
    }

    if (this.gameState === 'fighting') {
      this.matchTime += dt;
      this.timerText.textContent = this.formatTime(this.matchTime);

      if (enemy.isFainted) {
        this.showGameOver(true, totalPlayerDamageDealt);
      } else if (player.isFainted) {
        this.showGameOver(false, totalPlayerDamageDealt);
      }
    }

    // Portrait hit shake reactions
    if (player.lastHitTimestamp > this.lastPlayerHitSeen) {
      this.lastPlayerHitSeen = player.lastHitTimestamp;
      this.triggerPortraitHit(this.playerPortraitBox);
    }
    if (enemy.lastHitTimestamp > this.lastEnemyHitSeen) {
      this.lastEnemyHitSeen = enemy.lastHitTimestamp;
      this.triggerPortraitHit(this.enemyPortraitBox);
    }

    // Player HP
    const playerHpPercent = Math.max(0, (player.stats.hp / player.stats.maxHp) * 100);
    this.playerHpBar.style.width = `${playerHpPercent}%`;
    this.playerHpDelayBar.style.width = `${playerHpPercent}%`;
    this.playerHpText.textContent = `${Math.ceil(player.stats.hp)} / ${player.stats.maxHp}`;

    if (playerHpPercent > 50) {
      this.playerHpBar.style.backgroundColor = '#22c55e';
    } else if (playerHpPercent > 20) {
      this.playerHpBar.style.backgroundColor = '#eab308';
    } else {
      this.playerHpBar.style.backgroundColor = '#ef4444';
    }

    // Player Stamina
    const staminaPercent = Math.max(0, (player.stats.stamina / player.stats.maxStamina) * 100);
    this.playerStaminaBar.style.width = `${staminaPercent}%`;

    // Player Portrait reaction
    if (player.stats.hp < player.stats.maxHp * 0.35 || player.currentAction === 'attack') {
      this.playerPortrait.src = playerMeta.angryPortrait;
    } else {
      this.playerPortrait.src = playerMeta.portrait;
    }

    // Enemy HP
    const enemyHpPercent = Math.max(0, (enemy.stats.hp / enemy.stats.maxHp) * 100);
    this.enemyHpBar.style.width = `${enemyHpPercent}%`;
    this.enemyHpDelayBar.style.width = `${enemyHpPercent}%`;
    this.enemyHpText.textContent = `${Math.ceil(enemy.stats.hp)} / ${enemy.stats.maxHp}`;

    if (enemyHpPercent > 50) {
      this.enemyHpBar.style.backgroundColor = '#22c55e';
    } else if (enemyHpPercent > 20) {
      this.enemyHpBar.style.backgroundColor = '#eab308';
    } else {
      this.enemyHpBar.style.backgroundColor = '#ef4444';
    }

    // Update Skill Cooldown overlays & ready glow
    const skills = player.getSkills();
    const skillList = Object.values(skills);
    for (let i = 0; i < 4; i++) {
      const sk = skillList[i];
      const overlay = this.slotOverlays[i];
      const slot = this.slotEls[i];
      if (sk && overlay && slot) {
        const hasStamina = player.stats.stamina >= sk.staminaCost;
        if (sk.currentCooldown > 0) {
          const ratio = sk.currentCooldown / sk.cooldown;
          overlay.style.height = `${ratio * 100}%`;
          overlay.textContent = sk.currentCooldown > 0.4 ? sk.currentCooldown.toFixed(1) : '';
          slot.classList.remove('ready');
        } else {
          overlay.style.height = '0%';
          overlay.textContent = '';
          slot.classList.toggle('ready', hasStamina);
        }
      }
    }
  }

  private formatTime(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
}

export const ui = new UIManager();
