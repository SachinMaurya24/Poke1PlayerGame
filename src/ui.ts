import './styles.css';
import { mountCleanGameUI } from './ui-layout';
import { Pokemon } from './entities/pokemon';
import { SpriteAnimator, spriteManager } from './sprite';
import { sound } from './audio';
import { combat } from './combat';
import { Difficulty, Direction, MatchStats, PokemonElement } from './types';

export type GameState = 'menu' | 'intro' | 'fighting' | 'finished';
export type PokemonId = 'charizard' | 'blastoise' | 'venusaur' | 'lucario';

export interface PokemonMeta {
  id: PokemonId;
  name: string;
  dex: string;
  title: string;
  element: PokemonElement;
  secondaryElement?: PokemonElement;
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
  skills: { key: string; name: string; icon: string; cost: number; desc: string }[];
}

const DIFFICULTY_HINTS: Record<Difficulty, string> = {
  easy: 'Relaxed AI · Slower movement & fewer dodges',
  normal: 'Balanced AI · Smart spacing & moderate dodges',
  hard: 'Aggressive AI · Fast cooldowns & sharp dodges',
};

export const POKEMON_ROSTER: Record<PokemonId, PokemonMeta> = {
  charizard: {
    id: 'charizard',
    name: 'CHARIZARD',
    dex: '0006',
    title: 'Flame Pokémon',
    element: 'fire',
    secondaryElement: 'flying',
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
      { key: 'L-CLICK', name: 'Flamethrower', icon: '🔥', cost: 0, desc: 'Fast firebolt poke (0 ST)' },
      { key: 'R-CLICK', name: 'Dragon Claw', icon: '⚔️', cost: 18, desc: 'Lunging draconic cleave (18 ST)' },
      { key: 'SPACE', name: 'Fire Blast', icon: '💥', cost: 32, desc: 'Star fireball that splits into 5 bursts (32 ST)' },
      { key: 'SHIFT', name: 'Wing Dash', icon: '💨', cost: 25, desc: 'Invulnerable evasive dash (25 ST)' },
    ],
  },
  blastoise: {
    id: 'blastoise',
    name: 'BLASTOISE',
    dex: '0009',
    title: 'Shellfish Pokémon',
    element: 'water',
    typeBadge1: 'WATER',
    typeClass1: 'type-water',
    portrait: '/assets/portraits/blastoise_Normal.png',
    angryPortrait: '/assets/portraits/blastoise_Angry.png',
    color: '#38bdf8',
    hp: 310,
    speed: 185,
    power: 83,
    skills: [
      { key: 'L-CLICK', name: 'Water Gun', icon: '💧', cost: 0, desc: 'Twin pressurized water bolts (0 ST)' },
      { key: 'R-CLICK', name: 'Skull Bash', icon: '🛡️', cost: 20, desc: 'Heavy lunging shell tackle (20 ST)' },
      { key: 'SPACE', name: 'Hydro Pump', icon: '🌊', cost: 32, desc: 'Piercing high-pressure water cannon (32 ST)' },
      { key: 'SHIFT', name: 'Rapid Spin', icon: '💨', cost: 25, desc: 'Invulnerable spinning dash (25 ST)' },
    ],
  },
  venusaur: {
    id: 'venusaur',
    name: 'VENUSAUR',
    dex: '0003',
    title: 'Seed Pokémon',
    element: 'grass',
    secondaryElement: 'poison',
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
      { key: 'L-CLICK', name: 'Razor Leaf', icon: '🍃', cost: 0, desc: 'Spinning leaf blade poke (0 ST)' },
      { key: 'R-CLICK', name: 'Vine Whip', icon: '🌿', cost: 20, desc: 'Wide dual vine lash (20 ST)' },
      { key: 'SPACE', name: 'Solar Beam', icon: '☀️', cost: 35, desc: 'Piercing solar energy beam (35 ST)' },
      { key: 'SHIFT', name: 'Petal Dash', icon: '🌸', cost: 25, desc: 'Invulnerable petal dash (25 ST)' },
    ],
  },
  lucario: {
    id: 'lucario',
    name: 'LUCARIO',
    dex: '0448',
    title: 'Aura Pokémon',
    element: 'fighting',
    secondaryElement: 'steel',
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
      { key: 'L-CLICK', name: 'Aura Sphere', icon: '🔮', cost: 0, desc: 'Focused aura orb poke (0 ST)' },
      { key: 'R-CLICK', name: 'Close Combat', icon: '🥊', cost: 20, desc: 'Lunging rush of heavy punches (20 ST)' },
      { key: 'SPACE', name: 'Bone Rush', icon: '⚡', cost: 30, desc: 'High-impact aura bone strike (30 ST)' },
      { key: 'SHIFT', name: 'Extreme Speed', icon: '💨', cost: 22, desc: 'Lightning-fast evasive dash (22 ST)' },
    ],
  },
};

export class UIManager {
  private selectionScreen!: HTMLElement;
  private screenTitle!: HTMLElement;
  private screenP1!: HTMLElement;
  private screenCpu!: HTMLElement;
  public menuStep: 'title' | 'p1' | 'cpu' = 'title';
  public selectedPlayerId: PokemonId = 'charizard';
  public selectedBotId: PokemonId | 'random' = 'blastoise';
  public selectedDifficulty: Difficulty = 'easy';
  public onStartBattleCallback?: (playerId: PokemonId, botId: PokemonId, difficulty: Difficulty) => void;

  // Step 1 (Fighter Detail) Preview elements
  private p1Canvas: HTMLCanvasElement | null = null;
  private p1Ctx: CanvasRenderingContext2D | null = null;
  private p1DetailName!: HTMLElement;
  private p1DetailTitle!: HTMLElement;
  private p1DetailTypes!: HTMLElement;
  private p1DetailStats!: HTMLElement;
  private p1DetailMoves!: HTMLElement;
  private p1FooterName!: HTMLElement;
  private cpuFooterMatchup!: HTMLElement;

  // Step 2 (VS Matchup) Preview elements
  private vsCanvas: HTMLCanvasElement | null = null;
  private vsCtx: CanvasRenderingContext2D | null = null;
  private vsP1Animator: SpriteAnimator = new SpriteAnimator('0006');
  private vsCpuAnimator: SpriteAnimator = new SpriteAnimator('0009');
  private vsP1Name!: HTMLElement;
  private vsCpuName!: HTMLElement;
  private vsMatchupPill!: HTMLElement;
  private vsStatsEl!: HTMLElement;
  private vsMovesEl!: HTMLElement;
  private difficultyHintEl!: HTMLElement;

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
  private enemyStaminaBar!: HTMLElement;
  private enemyPortrait!: HTMLImageElement;
  private enemyPortraitBox!: HTMLElement;

  private lastPlayerHitSeen: number = 0;
  private lastEnemyHitSeen: number = 0;

  private timerText!: HTMLElement;
  private diffBadge!: HTMLElement;

  // Action Hotbar Slots
  private slotEls: HTMLElement[] = [];
  private slotCosts: HTMLElement[] = [];
  private slotIcons: HTMLElement[] = [];
  private slotNames: HTMLElement[] = [];
  private slotKeys: HTMLElement[] = [];
  private slotOverlays: HTMLElement[] = [];
  private prevCooldowns: number[] = [0, 0, 0, 0];

  // Match Banner Overlay
  private bannerOverlay!: HTMLElement;
  private bannerTitle!: HTMLElement;
  private bannerSubtitle!: HTMLElement;
  private rematchBtn!: HTMLElement;
  private changeFightersBtn!: HTMLElement;

  private matchTime: number = 0;
  private winStreak: number = 0;
  public gameState: GameState = 'menu';

  public init() {
    mountCleanGameUI();
    this.selectionScreen = document.getElementById('selection-screen')!;
    this.screenTitle = document.getElementById('screen-title')!;
    this.screenP1 = document.getElementById('screen-p1')!;
    this.screenCpu = document.getElementById('screen-cpu')!;

    // Step 1 Fighter Detail elements
    this.p1Canvas = document.getElementById('p1-preview-canvas') as HTMLCanvasElement | null;
    this.p1Ctx = this.p1Canvas ? this.p1Canvas.getContext('2d') : null;
    this.p1DetailName = document.getElementById('p1-detail-name')!;
    this.p1DetailTitle = document.getElementById('p1-detail-title')!;
    this.p1DetailTypes = document.getElementById('p1-detail-types')!;
    this.p1DetailStats = document.getElementById('p1-detail-stats')!;
    this.p1DetailMoves = document.getElementById('p1-detail-moves')!;
    this.p1FooterName = document.getElementById('p1-footer-name')!;
    this.cpuFooterMatchup = document.getElementById('cpu-footer-matchup')!;

    // Step 2 VS Preview elements
    this.vsCanvas = document.getElementById('vs-preview-canvas') as HTMLCanvasElement | null;
    this.vsCtx = this.vsCanvas ? this.vsCanvas.getContext('2d') : null;
    this.vsP1Name = document.getElementById('vs-p1-name')!;
    this.vsCpuName = document.getElementById('vs-cpu-name')!;
    this.vsMatchupPill = document.getElementById('vs-matchup-pill')!;
    this.vsStatsEl = document.getElementById('vs-stats-compare')!;
    this.vsMovesEl = document.getElementById('vs-moves-strip')!;
    this.difficultyHintEl = document.getElementById('difficulty-hint')!;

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
    this.enemyStaminaBar = document.getElementById('enemy-stamina-fill')!;
    this.enemyPortrait = document.getElementById('enemy-portrait') as HTMLImageElement;
    this.enemyPortraitBox = this.enemyPortrait.parentElement!;

    this.timerText = document.getElementById('match-timer')!;
    this.diffBadge = document.getElementById('match-difficulty-badge')!;

    // Action Slots (4 slots)
    for (let i = 0; i < 4; i++) {
      const iconEl = document.getElementById(`skill-icon-${i}`)!;
      this.slotIcons.push(iconEl);
      this.slotEls.push(iconEl.parentElement!);
      this.slotCosts.push(document.getElementById(`skill-cost-${i}`)!);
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
      const label = sound.enabled ? 'SOUND ON' : 'MUTED';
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
      this.showSelectionScreen('p1');
    });

    this.setupSelectionUI();
    this.refreshVsPreview();
    this.showSelectionScreen('title');
  }

  public setMenuStep(step: 'title' | 'p1' | 'cpu') {
    this.menuStep = step;
    if (this.screenTitle) this.screenTitle.classList.toggle('active', step === 'title');
    if (this.screenP1) this.screenP1.classList.toggle('active', step === 'p1');
    if (this.screenCpu) this.screenCpu.classList.toggle('active', step === 'cpu');
  }

  private setupSelectionUI() {
    document.getElementById('play-battle-btn')?.addEventListener('click', () => {
      this.setMenuStep('p1');
    });
    document.getElementById('p1-back-btn')?.addEventListener('click', () => {
      this.setMenuStep('title');
    });
    document.getElementById('p1-next-btn')?.addEventListener('click', () => {
      this.setMenuStep('cpu');
    });
    document.getElementById('cpu-back-btn')?.addEventListener('click', () => {
      this.setMenuStep('p1');
    });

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
        if (this.difficultyHintEl) {
          this.difficultyHintEl.textContent = DIFFICULTY_HINTS[this.selectedDifficulty];
        }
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

  private formatTitleCase(name: string): string {
    return name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
  }

  private refreshVsPreview() {
    const p1 = POKEMON_ROSTER[this.selectedPlayerId];
    const isRandomCpu = this.selectedBotId === 'random';
    const cpuId: PokemonId = isRandomCpu ? 'blastoise' : (this.selectedBotId as PokemonId);
    const cpu = POKEMON_ROSTER[cpuId];

    this.vsP1Animator = new SpriteAnimator(p1.dex);
    this.vsP1Animator.setAction('idle', true);
    this.vsP1Animator.setDirection(Direction.East);

    this.vsCpuAnimator = new SpriteAnimator(cpu.dex);
    this.vsCpuAnimator.setAction('idle', true);
    this.vsCpuAnimator.setDirection(Direction.West);

    // Step 1: Fighter Detail Panel
    if (this.p1DetailName) this.p1DetailName.textContent = this.formatTitleCase(p1.name);
    if (this.p1DetailTitle) this.p1DetailTitle.textContent = p1.title;
    if (this.p1FooterName) this.p1FooterName.textContent = this.formatTitleCase(p1.name);
    if (this.p1DetailTypes) {
      let tags = `<span class="type-tag ${p1.typeClass1}">${p1.typeBadge1}</span>`;
      if (p1.typeBadge2 && p1.typeClass2) {
        tags += `<span class="type-tag ${p1.typeClass2}">${p1.typeBadge2}</span>`;
      }
      this.p1DetailTypes.innerHTML = tags;
    }
    if (this.p1DetailStats) {
      const statRow = (label: string, val: number, max: number) => `
        <div class="p1-stat-row">
          <span class="p1-stat-name">${label}</span>
          <div class="p1-stat-track"><div class="p1-stat-fill" style="width:${Math.round((val / max) * 100)}%"></div></div>
          <span class="p1-stat-val">${val}</span>
        </div>
      `;
      this.p1DetailStats.innerHTML =
        statRow('HP', p1.hp, 340) +
        statRow('SPEED', p1.speed, 250) +
        statRow('POWER', p1.power, 120);
    }
    if (this.p1DetailMoves) {
      this.p1DetailMoves.innerHTML = p1.skills
        .map(
          (sk) => `
          <div class="p1-move-card">
            <div class="p1-move-top">
              <span class="p1-move-name">${sk.name}</span>
              <span class="p1-move-key">${sk.key}</span>
            </div>
            <div class="p1-move-desc">${sk.desc}</div>
          </div>`
        )
        .join('');
    }

    // Step 2: VS Preview
    if (this.vsP1Name) {
      this.vsP1Name.textContent = p1.name;
    }
    if (this.vsCpuName) {
      this.vsCpuName.textContent = isRandomCpu ? 'RANDOM' : cpu.name;
    }
    if (this.cpuFooterMatchup) {
      this.cpuFooterMatchup.textContent = `${this.formatTitleCase(p1.name)} vs ${isRandomCpu ? 'Random Opponent' : this.formatTitleCase(cpu.name)}`;
    }

    if (this.vsMatchupPill) {
      if (isRandomCpu) {
        this.vsMatchupPill.textContent = 'MYSTERY TYPE MATCHUP';
        this.vsMatchupPill.className = 'vs-matchup-pill mystery';
      } else {
        const p1ToCpu = combat.calculateTypeMultiplier(p1.element, cpu.element, cpu.secondaryElement);
        const cpuToP1 = combat.calculateTypeMultiplier(cpu.element, p1.element, p1.secondaryElement);
        if (p1ToCpu.mult >= 1.35 && cpuToP1.mult < 1.35) {
          this.vsMatchupPill.textContent = `${p1.name} ADVANTAGE (${p1ToCpu.mult.toFixed(2)}×)`;
          this.vsMatchupPill.className = 'vs-matchup-pill advantage';
        } else if (cpuToP1.mult >= 1.35 && p1ToCpu.mult < 1.35) {
          this.vsMatchupPill.textContent = `${cpu.name} ADVANTAGE (${cpuToP1.mult.toFixed(2)}×)`;
          this.vsMatchupPill.className = 'vs-matchup-pill disadvantage';
        } else if (p1ToCpu.mult >= 1.35 && cpuToP1.mult >= 1.35) {
          this.vsMatchupPill.textContent = 'VOLATILE · BOTH SUPER EFFECTIVE';
          this.vsMatchupPill.className = 'vs-matchup-pill mystery';
        } else {
          this.vsMatchupPill.textContent = 'EVEN TYPE MATCHUP';
          this.vsMatchupPill.className = 'vs-matchup-pill';
        }
      }
    }

    if (this.vsStatsEl) {
      const renderStat = (label: string, v1: number, v2: number | null, max: number) => `
        <div class="vs-stat-row">
          <div class="vs-stat-bar left"><span style="width:${Math.round((v1 / max) * 100)}%;background:#e0a73b"></span></div>
          <span class="vs-stat-label">${label}</span>
          <div class="vs-stat-bar right"><span style="width:${v2 === null ? 50 : Math.round((v2 / max) * 100)}%;background:${v2 === null ? '#666e7d' : '#cf3636'}"></span></div>
        </div>
      `;
      this.vsStatsEl.innerHTML =
        renderStat('HP', p1.hp, isRandomCpu ? null : cpu.hp, 340) +
        renderStat('SPD', p1.speed, isRandomCpu ? null : cpu.speed, 250) +
        renderStat('PWR', p1.power, isRandomCpu ? null : cpu.power, 120);
    }

    if (this.vsMovesEl) {
      this.vsMovesEl.innerHTML = '';
    }
  }

  private renderMenuPreviews(dt: number) {
    if (!spriteManager.isReady()) return;

    const isRandomCpu = this.selectedBotId === 'random';
    this.vsP1Animator.update(dt);
    if (!isRandomCpu) {
      this.vsCpuAnimator.update(dt);
    }

    // Render Step 1 single fighter preview
    if (this.menuStep === 'p1' && this.p1Ctx && this.p1Canvas) {
      const ctx = this.p1Ctx;
      const w = this.p1Canvas.width;
      const h = this.p1Canvas.height;
      ctx.clearRect(0, 0, w, h);
      this.vsP1Animator.draw(ctx, w * 0.5, h * 0.72, { shadowRadius: 28, overrideScale: 2.8 });
    }

    // Render Step 2 VS preview
    if (this.menuStep === 'cpu' && this.vsCtx && this.vsCanvas) {
      const ctx = this.vsCtx;
      const w = this.vsCanvas.width;
      const h = this.vsCanvas.height;
      ctx.clearRect(0, 0, w, h);

      const stageY = h * 0.72;
      this.vsP1Animator.draw(ctx, w * 0.27, stageY, { shadowRadius: 24, overrideScale: 2.3 });
      if (isRandomCpu) {
        ctx.save();
        ctx.font = "700 32px 'Outfit', sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#e0a73b';
        ctx.fillText('?', w * 0.73, h * 0.54);
        ctx.restore();
      } else {
        this.vsCpuAnimator.draw(ctx, w * 0.73, stageY, { shadowRadius: 24, overrideScale: 2.3 });
      }
    }
  }

  public showSelectionScreen(step: 'title' | 'p1' | 'cpu' = 'p1') {
    this.gameState = 'menu';
    this.bannerOverlay.style.display = 'none';
    this.selectionScreen.style.display = 'flex';
    this.setMenuStep(step);
  }

  public setupFighterHUD(playerMeta: PokemonMeta, enemyMeta: PokemonMeta, difficulty: Difficulty = 'easy') {
    this.playerCardName.textContent = playerMeta.name;
    this.playerPortrait.src = playerMeta.portrait;

    let pTags = `<span class="type-tag ${playerMeta.typeClass1}">${playerMeta.typeBadge1}</span>`;
    if (playerMeta.typeBadge2 && playerMeta.typeClass2) {
      pTags += `<span class="type-tag ${playerMeta.typeClass2}">${playerMeta.typeBadge2}</span>`;
    }
    this.playerTypeTags.innerHTML = pTags;

    this.enemyCardName.textContent = `${enemyMeta.name} [CPU]`;
    this.enemyPortrait.src = enemyMeta.angryPortrait;

    let eTags = `<span class="type-tag ${enemyMeta.typeClass1}">${enemyMeta.typeBadge1}</span>`;
    if (enemyMeta.typeBadge2 && enemyMeta.typeClass2) {
      eTags += `<span class="type-tag ${enemyMeta.typeClass2}">${enemyMeta.typeBadge2}</span>`;
    }
    this.enemyTypeTags.innerHTML = eTags;

    this.playerHpBar.style.width = '100%';
    this.playerHpDelayBar.style.width = '100%';
    this.playerHpBar.style.backgroundColor = '#3da368';
    this.playerHpText.textContent = `${playerMeta.hp} / ${playerMeta.hp}`;
    this.playerStaminaBar.style.width = '100%';

    this.enemyHpBar.style.width = '100%';
    this.enemyHpDelayBar.style.width = '100%';
    this.enemyHpBar.style.backgroundColor = '#3da368';
    this.enemyHpText.textContent = `${enemyMeta.hp} / ${enemyMeta.hp}`;
    this.enemyStaminaBar.style.width = '100%';

    if (this.diffBadge) {
      this.diffBadge.textContent = `CPU: ${difficulty.toUpperCase()}`;
      this.diffBadge.className = difficulty;
    }

    this.lastPlayerHitSeen = 0;
    this.lastEnemyHitSeen = 0;
    this.prevCooldowns = [0, 0, 0, 0];

    for (let i = 0; i < 4; i++) {
      const sk = playerMeta.skills[i];
      if (sk) {
        this.slotCosts[i].textContent = sk.cost > 0 ? `${sk.cost} ST` : 'FREE';
        this.slotIcons[i].textContent = sk.icon;
        this.slotNames[i].textContent = sk.name;
        this.slotKeys[i].textContent = sk.key;
        this.slotOverlays[i].style.height = '0%';
        this.slotOverlays[i].textContent = '';
        this.slotEls[i].classList.add('ready');
        this.slotEls[i].classList.remove('low-stamina', 'skill-cast');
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

  public showGameOver(won: boolean, stats: MatchStats) {
    if (this.gameState === 'finished') return;
    this.gameState = 'finished';

    this.winStreak = won ? this.winStreak + 1 : 0;

    this.bannerOverlay.style.display = 'flex';
    this.bannerTitle.textContent = won ? 'VICTORY' : 'DEFEAT';
    this.bannerTitle.className = won ? 'banner-text victory' : 'banner-text defeat';
    this.bannerSubtitle.innerHTML = `
      <div style="margin-bottom: 4px;">Match Time <strong style="color:#f3f2ee">${this.formatTime(this.matchTime)}</strong>${this.winStreak > 1 ? ` · <span style="color:#e0a73b">${this.winStreak} WIN STREAK</span>` : ''}</div>
      <div class="match-stats-grid">
        <div class="match-stat-item">
          <span class="match-stat-label">DAMAGE DEALT</span>
          <span class="match-stat-val">${stats.damageDealt}</span>
        </div>
        <div class="match-stat-item">
          <span class="match-stat-label">HITS LANDED</span>
          <span class="match-stat-val">${stats.hitsLanded}</span>
        </div>
        <div class="match-stat-item">
          <span class="match-stat-label">SUPER EFFECTIVE</span>
          <span class="match-stat-val" style="color:#e0a73b">${stats.superEffectiveHits}</span>
        </div>
        <div class="match-stat-item">
          <span class="match-stat-label">DODGES</span>
          <span class="match-stat-val" style="color:#8ee5b3">${stats.dodges}</span>
        </div>
      </div>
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

  private triggerSkillCast(slot: HTMLElement) {
    slot.classList.remove('skill-cast');
    void slot.offsetWidth;
    slot.classList.add('skill-cast');
  }

  public update(
    dt: number,
    player: Pokemon,
    enemy: Pokemon,
    matchStats: MatchStats,
    playerMeta: PokemonMeta
  ) {
    if (this.gameState === 'menu') {
      this.renderMenuPreviews(dt);
      return;
    }

    if (this.gameState === 'fighting') {
      this.matchTime += dt;
      this.timerText.textContent = this.formatTime(this.matchTime);

      if (enemy.isFainted) {
        this.showGameOver(true, matchStats);
      } else if (player.isFainted) {
        this.showGameOver(false, matchStats);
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
      this.playerHpBar.style.backgroundColor = '#3da368';
    } else if (playerHpPercent > 20) {
      this.playerHpBar.style.backgroundColor = '#d99b26';
    } else {
      this.playerHpBar.style.backgroundColor = '#cf3636';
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

    // Enemy HP & Stamina
    const enemyHpPercent = Math.max(0, (enemy.stats.hp / enemy.stats.maxHp) * 100);
    this.enemyHpBar.style.width = `${enemyHpPercent}%`;
    this.enemyHpDelayBar.style.width = `${enemyHpPercent}%`;
    this.enemyHpText.textContent = `${Math.ceil(enemy.stats.hp)} / ${enemy.stats.maxHp}`;
    const enemyStaminaPercent = Math.max(0, (enemy.stats.stamina / enemy.stats.maxStamina) * 100);
    this.enemyStaminaBar.style.width = `${enemyStaminaPercent}%`;

    if (enemyHpPercent > 50) {
      this.enemyHpBar.style.backgroundColor = '#3da368';
    } else if (enemyHpPercent > 20) {
      this.enemyHpBar.style.backgroundColor = '#d99b26';
    } else {
      this.enemyHpBar.style.backgroundColor = '#cf3636';
    }

    // Update Skill Cooldown overlays, stamina lock & cast pulse
    const skills = player.getSkills();
    const skillList = Object.values(skills);
    for (let i = 0; i < 4; i++) {
      const sk = skillList[i];
      const overlay = this.slotOverlays[i];
      const slot = this.slotEls[i];
      if (sk && overlay && slot) {
        if (sk.currentCooldown > this.prevCooldowns[i] + 0.05) {
          this.triggerSkillCast(slot);
        }
        this.prevCooldowns[i] = sk.currentCooldown;

        const hasStamina = player.stats.stamina >= sk.staminaCost;
        if (sk.currentCooldown > 0) {
          const ratio = sk.currentCooldown / sk.cooldown;
          overlay.style.height = `${ratio * 100}%`;
          overlay.textContent = sk.currentCooldown > 0.4 ? sk.currentCooldown.toFixed(1) : '';
          slot.classList.remove('ready', 'low-stamina');
        } else {
          overlay.style.height = '0%';
          overlay.textContent = '';
          slot.classList.toggle('ready', hasStamina);
          slot.classList.toggle('low-stamina', !hasStamina);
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
