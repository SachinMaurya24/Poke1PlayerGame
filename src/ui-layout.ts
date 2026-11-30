export function mountCleanGameUI(): void {
  // Remove legacy inline <style> block from index.html so src/styles.css has clean precedence
  document.querySelectorAll('head style').forEach((el) => {
    if (el.textContent && el.textContent.includes('PRE-MATCH QUICK BATTLE SELECTION SCREEN')) {
      el.remove();
    }
  });

  document.title = 'Pokémon Stadium — 1v1 Arena';

  const selectionScreen = document.getElementById('selection-screen');
  if (selectionScreen) {
    selectionScreen.innerHTML = `
      <!-- SCREEN 0: TITLE / LANDING -->
      <section id="screen-title" class="menu-step active" aria-label="Main Menu">
        <header class="menu-topbar">
          <div class="topbar-left">
            <div id="player-stats-pill" class="player-stats-pill" title="Unique players tracked by backend">
              <span><strong id="unique-players-count">--</strong> Players</span>
              <span class="dot">/</span>
              <span><strong id="total-matches-count">--</strong> Matches</span>
            </div>
          </div>
          <div class="topbar-right">
            <button id="open-feedback-btn" class="ui-ghost-btn" type="button">
              <svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              <span>Feedback</span>
              <span id="feedback-fixed-badge" class="feedback-fixed-badge" style="display: none">0 FIXED</span>
            </button>
            <button class="ui-ghost-btn sound-toggle-btn" type="button">SOUND ON</button>
          </div>
        </header>

        <main class="title-hero">
          <span class="title-eyebrow">1v1 Tactical Arena</span>
          <h1 class="title-wordmark">
            POKÉMON STADIUM
            <span>Quick Battle</span>
          </h1>
          <p class="title-desc">
            Real-time elemental arena combat. Choose your fighter, read the matchup, and outplay the CPU.
          </p>
          <div class="title-actions">
            <button id="play-battle-btn" class="ui-primary-btn hero-cta" type="button">
              Play Battle
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
            </button>
          </div>
        </main>

        <footer class="title-footer">
          <div class="title-controls-inline">
            <span><kbd>WASD</kbd>Move</span>
            <span><kbd>Mouse</kbd>Aim</span>
            <span><kbd>L / R Click</kbd>Attacks</span>
            <span><kbd>Space</kbd>Ultimate</span>
            <span><kbd>Shift</kbd>Dash</span>
          </div>
          <span>4 Fighters · 3 AI Tiers</span>
        </footer>
      </section>

      <!-- SCREEN 1: CHOOSE YOUR FIGHTER (PLAYER 1) -->
      <section id="screen-p1" class="menu-step" aria-label="Choose Your Fighter">
        <header class="menu-topbar">
          <div class="topbar-left">
            <button id="p1-back-btn" class="ui-ghost-btn" type="button">
              <svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>
              <span>Title</span>
            </button>
          </div>
          <div class="step-indicator">
            <span class="step-pill current">01 Fighter</span>
            <span class="step-sep"></span>
            <span class="step-pill">02 Opponent</span>
          </div>
          <div class="topbar-right">
            <button class="ui-ghost-btn sound-toggle-btn" type="button">SOUND ON</button>
          </div>
        </header>

        <div class="step-heading-block">
          <h2 class="step-title">Choose Your Fighter</h2>
          <span class="step-subtitle">Select your combatant to inspect stats and move kit</span>
        </div>

        <div class="select-split">
          <div class="roster-panel">
            <div class="roster-grid">
              <div class="roster-card p1 selected" data-id="charizard">
                <div class="roster-card-head">
                  <div class="card-img-box"><img src="/assets/portraits/charizard_Normal.png" alt="Charizard" /></div>
                  <div class="card-info">
                    <div class="card-name">Charizard</div>
                    <div class="card-types">
                      <span class="type-tag type-fire">Fire</span>
                      <span class="type-tag type-flying">Flying</span>
                    </div>
                  </div>
                </div>
                <div class="card-mini-stats">
                  <span>HP <strong>280</strong></span>
                  <span>SPD <strong>215</strong></span>
                  <span>PWR <strong>84</strong></span>
                </div>
              </div>

              <div class="roster-card p1" data-id="blastoise">
                <div class="roster-card-head">
                  <div class="card-img-box"><img src="/assets/portraits/blastoise_Normal.png" alt="Blastoise" /></div>
                  <div class="card-info">
                    <div class="card-name">Blastoise</div>
                    <div class="card-types">
                      <span class="type-tag type-water">Water</span>
                    </div>
                  </div>
                </div>
                <div class="card-mini-stats">
                  <span>HP <strong>310</strong></span>
                  <span>SPD <strong>185</strong></span>
                  <span>PWR <strong>83</strong></span>
                </div>
              </div>

              <div class="roster-card p1" data-id="venusaur">
                <div class="roster-card-head">
                  <div class="card-img-box"><img src="/assets/portraits/venusaur_Normal.png" alt="Venusaur" /></div>
                  <div class="card-info">
                    <div class="card-name">Venusaur</div>
                    <div class="card-types">
                      <span class="type-tag type-grass">Grass</span>
                      <span class="type-tag type-poison">Poison</span>
                    </div>
                  </div>
                </div>
                <div class="card-mini-stats">
                  <span>HP <strong>320</strong></span>
                  <span>SPD <strong>180</strong></span>
                  <span>PWR <strong>82</strong></span>
                </div>
              </div>

              <div class="roster-card p1" data-id="lucario">
                <div class="roster-card-head">
                  <div class="card-img-box"><img src="/assets/portraits/lucario_Normal.png" alt="Lucario" /></div>
                  <div class="card-info">
                    <div class="card-name">Lucario</div>
                    <div class="card-types">
                      <span class="type-tag type-fighting">Fight</span>
                      <span class="type-tag type-steel">Steel</span>
                    </div>
                  </div>
                </div>
                <div class="card-mini-stats">
                  <span>HP <strong>270</strong></span>
                  <span>SPD <strong>230</strong></span>
                  <span>PWR <strong>110</strong></span>
                </div>
              </div>
            </div>
          </div>

          <div class="detail-panel">
            <div class="p1-showcase-top">
              <div class="p1-stage-box">
                <canvas id="p1-preview-canvas" width="150" height="130"></canvas>
              </div>
              <div class="p1-meta-head">
                <span class="p1-meta-eyebrow">Player 1 · Challenger</span>
                <div id="p1-detail-name" class="p1-meta-name">Charizard</div>
                <div id="p1-detail-title" class="p1-meta-title">Flame Pokémon</div>
                <div id="p1-detail-types" class="card-types" style="margin-top: 4px;">
                  <span class="type-tag type-fire">Fire</span>
                  <span class="type-tag type-flying">Flying</span>
                </div>
              </div>
            </div>

            <div id="p1-detail-stats" class="p1-stats-list"></div>

            <div>
              <div class="moves-section-label">Move Kit</div>
              <div id="p1-detail-moves" class="p1-moves-grid"></div>
            </div>
          </div>
        </div>

        <footer class="step-footer">
          <div class="step-footer-summary">
            Selected: <strong id="p1-footer-name">Charizard</strong>
          </div>
          <button id="p1-next-btn" class="ui-primary-btn" type="button">
            Choose Opponent
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
          </button>
        </footer>
      </section>

      <!-- SCREEN 2: CHOOSE OPPONENT & DIFFICULTY (CPU) -->
      <section id="screen-cpu" class="menu-step" aria-label="Choose Opponent and Difficulty">
        <header class="menu-topbar">
          <div class="topbar-left">
            <button id="cpu-back-btn" class="ui-ghost-btn" type="button">
              <svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>
              <span>Change Fighter</span>
            </button>
          </div>
          <div class="step-indicator">
            <span class="step-pill done">01 Fighter</span>
            <span class="step-sep"></span>
            <span class="step-pill current">02 Opponent</span>
          </div>
          <div class="topbar-right">
            <button class="ui-ghost-btn sound-toggle-btn" type="button">SOUND ON</button>
          </div>
        </header>

        <div class="step-heading-block">
          <h2 class="step-title">Select Opponent &amp; Difficulty</h2>
          <span class="step-subtitle">Compare the matchup before entering the arena</span>
        </div>

        <div class="select-split">
          <div class="roster-panel">
            <div class="roster-grid">
              <div class="roster-card cpu" data-id="charizard">
                <div class="roster-card-head">
                  <div class="card-img-box"><img src="/assets/portraits/charizard_Angry.png" alt="Charizard" /></div>
                  <div class="card-info">
                    <div class="card-name">Charizard</div>
                    <div class="card-types">
                      <span class="type-tag type-fire">Fire</span>
                      <span class="type-tag type-flying">Flying</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="roster-card cpu selected" data-id="blastoise">
                <div class="roster-card-head">
                  <div class="card-img-box"><img src="/assets/portraits/blastoise_Angry.png" alt="Blastoise" /></div>
                  <div class="card-info">
                    <div class="card-name">Blastoise</div>
                    <div class="card-types">
                      <span class="type-tag type-water">Water</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="roster-card cpu" data-id="venusaur">
                <div class="roster-card-head">
                  <div class="card-img-box"><img src="/assets/portraits/venusaur_Angry.png" alt="Venusaur" /></div>
                  <div class="card-info">
                    <div class="card-name">Venusaur</div>
                    <div class="card-types">
                      <span class="type-tag type-grass">Grass</span>
                      <span class="type-tag type-poison">Poison</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="roster-card cpu" data-id="lucario">
                <div class="roster-card-head">
                  <div class="card-img-box"><img src="/assets/portraits/lucario_Angry.png" alt="Lucario" /></div>
                  <div class="card-info">
                    <div class="card-name">Lucario</div>
                    <div class="card-types">
                      <span class="type-tag type-fighting">Fight</span>
                      <span class="type-tag type-steel">Steel</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="roster-card cpu random-card" data-id="random">
                <div class="card-img-box"><span class="random-glyph">?</span></div>
                <div class="card-info">
                  <div class="card-name">Random Opponent</div>
                  <div class="random-sub">Mystery challenger drawn on battle start</div>
                </div>
              </div>
            </div>
          </div>

          <div class="vs-showcase">
            <div class="vs-stage-row">
              <div class="vs-fighter-banner">
                <span class="vs-role-tag">1P · YOU</span>
                <span id="vs-p1-name" class="vs-fighter-name">CHARIZARD</span>
              </div>

              <div class="vs-canvas-wrap">
                <canvas id="vs-preview-canvas" width="220" height="112"></canvas>
                <span class="vs-badge">VS</span>
              </div>

              <div class="vs-fighter-banner right">
                <span class="vs-role-tag">CPU</span>
                <span id="vs-cpu-name" class="vs-fighter-name">BLASTOISE</span>
              </div>
            </div>

            <div id="vs-matchup-pill" class="vs-matchup-pill">EVEN TYPE MATCHUP</div>
            <div id="vs-stats-compare" class="vs-stats-compare"></div>
            <div id="vs-moves-strip"></div>

            <div class="difficulty-section">
              <div class="difficulty-header">
                <span class="difficulty-label">CPU Difficulty</span>
                <span id="difficulty-hint" class="difficulty-hint">Relaxed AI · Slower movement &amp; fewer dodges</span>
              </div>
              <div class="difficulty-bar">
                <button class="diff-btn selected" data-diff="easy" type="button">Easy</button>
                <button class="diff-btn" data-diff="normal" type="button">Normal</button>
                <button class="diff-btn" data-diff="hard" type="button">Hard</button>
              </div>
            </div>
          </div>
        </div>

        <footer class="step-footer">
          <div class="step-footer-summary">
            Matchup: <strong id="cpu-footer-matchup">Charizard vs Blastoise</strong>
          </div>
          <button id="start-battle-btn" class="ui-primary-btn" type="button">
            Start Battle
          </button>
        </footer>
      </section>
    `;
  }

  // Clean up labels on in-game HUD buttons & banner buttons (remove emojis)
  const soundBtn = document.getElementById('sound-toggle-btn');
  if (soundBtn) soundBtn.textContent = 'SOUND ON';

  const helpBtn = document.getElementById('controls-help-btn');
  if (helpBtn) helpBtn.textContent = 'KEYS';

  const bannerFeedbackBtn = document.getElementById('banner-feedback-btn');
  if (bannerFeedbackBtn) bannerFeedbackBtn.textContent = 'Report / Idea';

  const rematchBtn = document.getElementById('rematch-btn');
  if (rematchBtn) rematchBtn.textContent = 'Play Again';

  const changeFightersBtn = document.getElementById('change-fighters-btn');
  if (changeFightersBtn) changeFightersBtn.textContent = 'Change Fighters';

  // Remove inline color styles from HUD fighter names so CSS palette controls them cleanly
  const playerName = document.getElementById('player-name');
  if (playerName) playerName.style.color = '';
  const enemyName = document.getElementById('enemy-name');
  if (enemyName) enemyName.style.color = '';

  // Clean up emojis in feedback modal headings/buttons while preserving all IDs and handlers
  const fbTitle = document.querySelector('#feedback-modal .fb-title');
  if (fbTitle) fbTitle.textContent = 'Feedback & Dev Fixes';
  const fbClose = document.getElementById('fb-close-btn');
  if (fbClose) fbClose.textContent = 'CLOSE';
  const fbDevBtn = document.getElementById('fb-dev-toggle-btn');
  if (fbDevBtn) fbDevBtn.textContent = 'DEV MODE';
}
