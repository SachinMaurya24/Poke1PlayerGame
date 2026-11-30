export type FeedbackType = 'bug' | 'recommendation';
export type FeedbackStatus = 'open' | 'in_progress' | 'fixed';

export interface FeedbackItem {
  id: string;
  type: FeedbackType;
  title: string;
  description: string;
  playerName: string;
  pokemonContext?: string;
  status: FeedbackStatus;
  fixNote?: string;
  fixedAt?: string;
  createdAt: string;
  upvotes: number;
  upvotedBy: string[];
}

export interface StatsData {
  uniquePlayers: number;
  totalMatches: number;
  openCount: number;
  fixedCount: number;
}

export interface StorageInfo {
  mode: 'redis' | 'local' | 'ephemeral';
  persistent: boolean;
}

const PLAYER_ID_KEY = 'poke_brawler_player_id';
const PLAYER_NAME_KEY = 'poke_brawler_player_name';
const ADMIN_SECRET_KEY = 'poke_brawler_admin_secret';

function getOrCreatePlayerId(): string {
  try {
    let id = localStorage.getItem(PLAYER_ID_KEY);
    if (!id) {
      id = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `player-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(PLAYER_ID_KEY, id);
    }
    return id;
  } catch {
    return `session-${Date.now()}`;
  }
}

function formatDate(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

class FeedbackManager {
  private playerId: string = '';
  private items: FeedbackItem[] = [];
  private activeFilter: 'all' | 'fixed' | 'bug' | 'recommendation' = 'all';
  private selectedType: FeedbackType = 'bug';
  private currentContext: string = 'Selection Screen';
  private devModeUnlocked: boolean = false;
  private adminSecret: string = '';
  private storageInfo: StorageInfo | null = null;

  private modal!: HTMLElement;
  private listEl!: HTMLElement;
  private formEl!: HTMLFormElement;
  private nameInput!: HTMLInputElement;
  private titleInput!: HTMLInputElement;
  private descInput!: HTMLTextAreaElement;
  private contextTag!: HTMLElement;
  private formMsg!: HTMLElement;
  private submitBtn!: HTMLButtonElement;
  private devToggleBtn!: HTMLButtonElement;
  private devAuthBar!: HTMLElement;
  private devSecretInput!: HTMLInputElement;
  private devAuthStatus!: HTMLElement;

  public init() {
    this.playerId = getOrCreatePlayerId();
    this.adminSecret = sessionStorage.getItem(ADMIN_SECRET_KEY) || '';
    this.devModeUnlocked = Boolean(this.adminSecret);

    this.modal = document.getElementById('feedback-modal')!;
    this.listEl = document.getElementById('fb-list')!;
    this.formEl = document.getElementById('fb-submit-form') as HTMLFormElement;
    this.nameInput = document.getElementById('fb-player-name') as HTMLInputElement;
    this.titleInput = document.getElementById('fb-title-input') as HTMLInputElement;
    this.descInput = document.getElementById('fb-desc-input') as HTMLTextAreaElement;
    this.contextTag = document.getElementById('fb-context-tag')!;
    this.formMsg = document.getElementById('fb-form-msg')!;
    this.submitBtn = document.getElementById('fb-submit-btn') as HTMLButtonElement;
    this.devToggleBtn = document.getElementById('fb-dev-toggle-btn') as HTMLButtonElement;
    this.devAuthBar = document.getElementById('fb-dev-auth-bar')!;
    this.devSecretInput = document.getElementById('fb-dev-secret-input') as HTMLInputElement;
    this.devAuthStatus = document.getElementById('fb-dev-auth-status')!;

    try {
      const savedName = localStorage.getItem(PLAYER_NAME_KEY);
      if (savedName) this.nameInput.value = savedName;
    } catch {
      // ignore storage errors
    }

    this.bindEvents();
    this.syncDevButtonState();
    void this.trackVisit('visit');
  }

  public isOpen(): boolean {
    return this.modal?.classList.contains('open') ?? false;
  }

  public setMatchContext(context: string) {
    this.currentContext = context || 'Selection Screen';
    if (this.contextTag) {
      this.contextTag.textContent = `Context: ${this.currentContext}`;
    }
  }

  public openModal(defaultType?: FeedbackType) {
    if (defaultType) {
      this.setSubmitType(defaultType);
    }
    this.setMatchContext(this.currentContext);
    this.modal.classList.add('open');
    void this.loadFeedback();
  }

  public closeModal() {
    this.modal.classList.remove('open');
  }

  public async trackMatchStart() {
    await this.trackVisit('match_start');
  }

  private bindEvents() {
    document.getElementById('open-feedback-btn')?.addEventListener('click', () => {
      this.setMatchContext('Selection Screen');
      this.openModal();
    });

    document.getElementById('banner-feedback-btn')?.addEventListener('click', () => {
      this.openModal('bug');
    });

    document.getElementById('fb-close-btn')?.addEventListener('click', () => {
      this.closeModal();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.isOpen()) {
        this.closeModal();
      }
    });

    document.querySelectorAll('.fb-type-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const type = (btn as HTMLElement).dataset.type === 'recommendation' ? 'recommendation' : 'bug';
        this.setSubmitType(type);
      });
    });

    document.querySelectorAll('.fb-filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.fb-filter-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const filter = (btn as HTMLElement).dataset.filter as typeof this.activeFilter;
        this.activeFilter = filter || 'all';
        this.renderList();
      });
    });

    this.devToggleBtn.addEventListener('click', () => {
      if (this.devModeUnlocked) {
        this.devModeUnlocked = false;
        this.adminSecret = '';
        sessionStorage.removeItem(ADMIN_SECRET_KEY);
        this.devAuthBar.classList.remove('visible');
        this.syncDevButtonState();
        this.renderList();
      } else {
        this.devAuthBar.classList.toggle('visible');
        if (this.devAuthBar.classList.contains('visible')) {
          this.devSecretInput.focus();
        }
      }
    });

    const handleUnlock = async () => {
      const secret = this.devSecretInput.value.trim();
      if (!secret) {
        this.devAuthStatus.textContent = 'Enter passcode first';
        this.devAuthStatus.style.color = '#f87171';
        return;
      }

      this.devAuthStatus.textContent = 'Verifying...';
      this.devAuthStatus.style.color = '#94a3b8';

      try {
        const res = await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'verifyAdmin', adminSecret: secret }),
        });

        if (!res.ok) {
          this.devAuthStatus.textContent = 'Invalid developer passcode';
          this.devAuthStatus.style.color = '#f87171';
          return;
        }

        this.adminSecret = secret;
        this.devModeUnlocked = true;
        sessionStorage.setItem(ADMIN_SECRET_KEY, secret);
        this.devSecretInput.value = '';
        this.devAuthBar.classList.remove('visible');
        this.devAuthStatus.textContent = '';
        this.syncDevButtonState();
        this.renderList();
      } catch {
        this.devAuthStatus.textContent = 'Unable to verify passcode';
        this.devAuthStatus.style.color = '#f87171';
      }
    };

    document.getElementById('fb-dev-unlock-btn')?.addEventListener('click', () => {
      void handleUnlock();
    });

    this.devSecretInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        void handleUnlock();
      }
    });

    this.formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.handleSubmit();
    });
  }

  private setSubmitType(type: FeedbackType) {
    this.selectedType = type;
    document.querySelectorAll('.fb-type-btn').forEach((btn) => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.type === type);
    });
    this.titleInput.placeholder =
      type === 'bug'
        ? 'e.g. Solar Beam hitbox feels too wide'
        : 'e.g. Add Gengar or Pikachu to the roster';
  }

  private syncDevButtonState() {
    this.devToggleBtn.classList.toggle('unlocked', this.devModeUnlocked);
    this.devToggleBtn.textContent = this.devModeUnlocked ? '🔓 DEV UNLOCKED' : '🔧 DEV MODE';
  }

  private async trackVisit(event: 'visit' | 'match_start') {
    try {
      const res = await fetch('/api/stats/visit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.playerId, event }),
      });
      if (res.ok) {
        const stats = (await res.json()) as StatsData;
        this.updateStatsUI(stats);
      }
    } catch {
      // Backend unavailable; keep UI graceful
    }
  }

  private updateStatsUI(stats: StatsData) {
    const playersEl = document.getElementById('unique-players-count');
    const matchesEl = document.getElementById('total-matches-count');
    const fixedBadge = document.getElementById('feedback-fixed-badge');

    if (playersEl) playersEl.textContent = String(stats.uniquePlayers);
    if (matchesEl) matchesEl.textContent = String(stats.totalMatches);
    if (fixedBadge) {
      if (stats.fixedCount > 0) {
        fixedBadge.style.display = 'inline-block';
        fixedBadge.textContent = `${stats.fixedCount} FIXED`;
      } else {
        fixedBadge.style.display = 'none';
      }
    }

    const modalPlayers = document.getElementById('fb-stat-players');
    const modalMatches = document.getElementById('fb-stat-matches');
    const modalOpen = document.getElementById('fb-stat-open');
    const modalFixed = document.getElementById('fb-stat-fixed');

    if (modalPlayers) modalPlayers.textContent = String(stats.uniquePlayers);
    if (modalMatches) modalMatches.textContent = String(stats.totalMatches);
    if (modalOpen) modalOpen.textContent = String(stats.openCount);
    if (modalFixed) modalFixed.textContent = String(stats.fixedCount);
  }

  private async loadFeedback() {
    try {
      const res = await fetch('/api/feedback');
      if (!res.ok) throw new Error('Failed to load feedback');
      const data = (await res.json()) as {
        items: FeedbackItem[];
        stats: StatsData;
        storage?: StorageInfo;
      };
      this.items = data.items || [];
      if (data.storage) this.storageInfo = data.storage;
      if (data.stats) this.updateStatsUI(data.stats);
      this.renderList();
    } catch {
      this.listEl.innerHTML = '';
      const errDiv = document.createElement('div');
      errDiv.style.color = '#fca5a5';
      errDiv.textContent = 'Could not reach the feedback backend. Make sure the server is running.';
      this.listEl.appendChild(errDiv);
    }
  }

  private async handleSubmit() {
    const title = this.titleInput.value.trim();
    const description = this.descInput.value.trim();
    const playerName = this.nameInput.value.trim() || 'Trainer';

    if (title.length < 3 || description.length < 5) {
      this.setFormMessage('Please enter a short summary and details.', true);
      return;
    }

    try {
      localStorage.setItem(PLAYER_NAME_KEY, playerName);
    } catch {
      // ignore
    }

    this.submitBtn.disabled = true;
    this.submitBtn.textContent = 'SENDING...';
    this.setFormMessage('', false);

    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: this.selectedType,
          title,
          description,
          playerName,
          playerId: this.playerId,
          pokemonContext: this.currentContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        this.setFormMessage(data.error || 'Failed to submit feedback.', true);
        return;
      }

      if (data.item) {
        this.items.unshift(data.item as FeedbackItem);
      }
      if (data.stats) {
        this.updateStatsUI(data.stats as StatsData);
      }

      this.titleInput.value = '';
      this.descInput.value = '';
      this.setFormMessage('✅ Sent! Your report is now live on the board.', false);
      this.renderList();
    } catch {
      this.setFormMessage('Network error while sending feedback.', true);
    } finally {
      this.submitBtn.disabled = false;
      this.submitBtn.textContent = 'SEND TO DEVELOPER';
    }
  }

  private setFormMessage(msg: string, isError: boolean) {
    this.formMsg.textContent = msg;
    this.formMsg.style.color = isError ? '#f87171' : '#34d399';
  }

  private async handleUpvote(id: string) {
    try {
      const res = await fetch('/api/feedback/upvote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, playerId: this.playerId }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { item: FeedbackItem };
      const idx = this.items.findIndex((i) => i.id === id);
      if (idx >= 0 && data.item) {
        this.items[idx] = data.item;
        this.renderList();
      }
    } catch {
      // ignore
    }
  }

  private async handleAdminSave(id: string, status: FeedbackStatus, fixNote: string, feedbackMsgEl: HTMLElement) {
    try {
      const res = await fetch('/api/feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          status,
          fixNote,
          adminSecret: this.adminSecret,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        feedbackMsgEl.textContent = data.error || 'Unauthorized';
        feedbackMsgEl.style.color = '#f87171';
        if (res.status === 401) {
          this.devModeUnlocked = false;
          sessionStorage.removeItem(ADMIN_SECRET_KEY);
          this.syncDevButtonState();
        }
        return;
      }

      const idx = this.items.findIndex((i) => i.id === id);
      if (idx >= 0 && data.item) {
        this.items[idx] = data.item as FeedbackItem;
      }
      if (data.stats) {
        this.updateStatsUI(data.stats as StatsData);
      }
      this.renderList();
    } catch {
      feedbackMsgEl.textContent = 'Save failed';
      feedbackMsgEl.style.color = '#f87171';
    }
  }

  private async handleAdminDelete(id: string) {
    try {
      const res = await fetch('/api/feedback', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, adminSecret: this.adminSecret }),
      });
      const data = await res.json();
      if (!res.ok) return;
      this.items = this.items.filter((i) => i.id !== id);
      if (data.stats) {
        this.updateStatsUI(data.stats as StatsData);
      }
      this.renderList();
    } catch {
      // ignore
    }
  }

  private async handleExportBackup(statusEl: HTMLElement) {
    try {
      statusEl.textContent = 'Exporting...';
      statusEl.style.color = '#94a3b8';
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'exportBackup', adminSecret: this.adminSecret }),
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.textContent = data.error || 'Export failed';
        statusEl.style.color = '#f87171';
        return;
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateTag = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `pokemon-feedback-backup-${dateTag}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      statusEl.textContent = `Saved ${Array.isArray(data.feedback) ? data.feedback.length : 0} items to your PC.`;
      statusEl.style.color = '#34d399';
    } catch {
      statusEl.textContent = 'Export failed';
      statusEl.style.color = '#f87171';
    }
  }

  private async handleImportBackup(file: File, statusEl: HTMLElement) {
    try {
      statusEl.textContent = 'Restoring...';
      statusEl.style.color = '#94a3b8';
      const text = await file.text();
      const backup = JSON.parse(text);
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'importBackup', adminSecret: this.adminSecret, backup }),
      });
      const data = await res.json();
      if (!res.ok) {
        statusEl.textContent = data.error || 'Restore failed';
        statusEl.style.color = '#f87171';
        return;
      }
      if (Array.isArray(data.items)) this.items = data.items;
      if (data.stats) this.updateStatsUI(data.stats);
      if (data.storage) this.storageInfo = data.storage;
      this.renderList();
      const barStatus = this.listEl.querySelector('.fb-dev-backup-status') as HTMLElement | null;
      if (barStatus) {
        barStatus.textContent = `Restored! Added ${data.importedFeedback ?? 0} feedback items.`;
        barStatus.style.color = '#34d399';
      }
    } catch {
      statusEl.textContent = 'Invalid JSON backup file';
      statusEl.style.color = '#f87171';
    }
  }

  private buildDevStorageBar(): HTMLElement {
    const bar = document.createElement('div');
    bar.style.cssText =
      'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:7px;font-size:12px;font-weight:700;background:rgba(15,23,42,0.95);border:1px solid #334155;';

    const badge = document.createElement('span');
    const mode = this.storageInfo?.mode;
    if (mode === 'redis') {
      badge.textContent = '🟢 Persistent Cloud DB (Upstash Redis)';
      badge.style.color = '#34d399';
    } else if (mode === 'local') {
      badge.textContent = '💾 Local PC Storage (.data/db.json)';
      badge.style.color = '#38bdf8';
    } else {
      badge.textContent = '⚠️ Temporary /tmp Storage — Connect Upstash Redis in Vercel so data survives deploys';
      badge.style.color = '#fbbf24';
      bar.style.borderColor = 'rgba(251,191,36,0.5)';
    }

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;align-items:center;gap:6px;flex-wrap:wrap;';

    const statusEl = document.createElement('span');
    statusEl.className = 'fb-dev-backup-status';
    statusEl.style.cssText = 'font-size:11px;color:#94a3b8;';

    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'fb-admin-save';
    exportBtn.textContent = '⬇ Backup JSON';
    exportBtn.addEventListener('click', () => void this.handleExportBackup(statusEl));

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'application/json,.json';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', () => {
      const file = fileInput.files?.[0];
      if (file) void this.handleImportBackup(file, statusEl);
      fileInput.value = '';
    });

    const importBtn = document.createElement('button');
    importBtn.type = 'button';
    importBtn.className = 'fb-dev-btn';
    importBtn.style.cssText = 'padding:5px 9px;font-family:Rajdhani,sans-serif;font-size:12px;font-weight:700;';
    importBtn.textContent = '⬆ Restore JSON';
    importBtn.addEventListener('click', () => fileInput.click());

    actions.appendChild(statusEl);
    actions.appendChild(exportBtn);
    actions.appendChild(importBtn);
    actions.appendChild(fileInput);
    bar.appendChild(badge);
    bar.appendChild(actions);
    return bar;
  }

  private renderList() {
    this.listEl.innerHTML = '';

    if (this.devModeUnlocked) {
      this.listEl.appendChild(this.buildDevStorageBar());
    }

    const filtered = this.items.filter((item) => {
      if (this.activeFilter === 'fixed') return item.status === 'fixed';
      if (this.activeFilter === 'bug') return item.type === 'bug';
      if (this.activeFilter === 'recommendation') return item.type === 'recommendation';
      return true;
    });

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.style.color = '#94a3b8';
      empty.style.fontSize = '14px';
      empty.style.padding = '16px 4px';
      empty.textContent =
        this.activeFilter === 'fixed'
          ? 'No fixed items yet — once the developer fixes a bug or idea, it will appear here!'
          : 'No feedback submitted yet. Be the first to report a bug or share an idea!';
      this.listEl.appendChild(empty);
      return;
    }

    for (const item of filtered) {
      this.listEl.appendChild(this.buildCard(item));
    }
  }

  private buildCard(item: FeedbackItem): HTMLElement {
    const card = document.createElement('div');
    card.className = `fb-card${item.status === 'fixed' ? ' is-fixed' : ''}`;

    const top = document.createElement('div');
    top.className = 'fb-card-top';

    const badges = document.createElement('div');
    badges.className = 'fb-badges';

    const typeBadge = document.createElement('span');
    typeBadge.className = `fb-badge ${item.type}`;
    typeBadge.textContent = item.type === 'bug' ? '🐛 BUG' : '💡 IDEA';
    badges.appendChild(typeBadge);

    const statusBadge = document.createElement('span');
    statusBadge.className = `fb-badge status-${item.status}`;
    statusBadge.textContent =
      item.status === 'fixed'
        ? '✅ FIXED'
        : item.status === 'in_progress'
          ? '🛠️ IN PROGRESS'
          : 'OPEN';
    badges.appendChild(statusBadge);

    const hasUpvoted = Array.isArray(item.upvotedBy) && item.upvotedBy.includes(this.playerId);
    const upvoteBtn = document.createElement('button');
    upvoteBtn.type = 'button';
    upvoteBtn.className = `fb-upvote-btn${hasUpvoted ? ' upvoted' : ''}`;
    upvoteBtn.textContent = `▲ ${item.upvotes || 0}`;
    upvoteBtn.title = 'Upvote';
    upvoteBtn.addEventListener('click', () => void this.handleUpvote(item.id));

    top.appendChild(badges);
    top.appendChild(upvoteBtn);
    card.appendChild(top);

    const title = document.createElement('div');
    title.className = 'fb-card-title';
    title.textContent = item.title;
    card.appendChild(title);

    const desc = document.createElement('div');
    desc.className = 'fb-card-desc';
    desc.textContent = item.description;
    card.appendChild(desc);

    const meta = document.createElement('div');
    meta.className = 'fb-card-meta';
    const bySpan = document.createElement('span');
    bySpan.textContent = `By ${item.playerName || 'Trainer'}`;
    meta.appendChild(bySpan);

    if (item.pokemonContext) {
      const ctxSpan = document.createElement('span');
      ctxSpan.textContent = `• ${item.pokemonContext}`;
      meta.appendChild(ctxSpan);
    }

    const dateSpan = document.createElement('span');
    dateSpan.textContent = `• ${formatDate(item.createdAt)}`;
    meta.appendChild(dateSpan);
    card.appendChild(meta);

    if (item.fixNote || item.status === 'fixed') {
      const fixBox = document.createElement('div');
      fixBox.className = 'fb-dev-fix-box';

      const fixLabel = document.createElement('div');
      fixLabel.className = 'fb-dev-fix-label';
      const fixedDateStr = item.fixedAt ? ` (${formatDate(item.fixedAt)})` : '';
      fixLabel.textContent = `🛠️ DEVELOPER FIX${fixedDateStr}`;
      fixBox.appendChild(fixLabel);

      const fixText = document.createElement('div');
      fixText.textContent = item.fixNote || 'Marked as fixed by developer.';
      fixBox.appendChild(fixText);

      card.appendChild(fixBox);
    }

    if (this.devModeUnlocked) {
      const adminBox = document.createElement('div');
      adminBox.className = 'fb-admin-controls';

      const row = document.createElement('div');
      row.className = 'fb-admin-row';

      const statusSelect = document.createElement('select');
      (['open', 'in_progress', 'fixed'] as FeedbackStatus[]).forEach((st) => {
        const opt = document.createElement('option');
        opt.value = st;
        opt.textContent = st === 'fixed' ? 'Fixed' : st === 'in_progress' ? 'In Progress' : 'Open';
        if (item.status === st) opt.selected = true;
        statusSelect.appendChild(opt);
      });

      const noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.placeholder = 'Describe your fix (shown to all players)...';
      noteInput.value = item.fixNote || '';

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'fb-admin-save';
      saveBtn.textContent = 'Save Fix';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'fb-admin-del';
      delBtn.textContent = '🗑';
      delBtn.title = 'Delete entry';

      const adminMsg = document.createElement('span');
      adminMsg.style.fontSize = '12px';

      saveBtn.addEventListener('click', () => {
        void this.handleAdminSave(
          item.id,
          statusSelect.value as FeedbackStatus,
          noteInput.value,
          adminMsg
        );
      });

      delBtn.addEventListener('click', () => {
        void this.handleAdminDelete(item.id);
      });

      row.appendChild(statusSelect);
      row.appendChild(noteInput);
      row.appendChild(saveBtn);
      row.appendChild(delBtn);
      adminBox.appendChild(row);
      adminBox.appendChild(adminMsg);
      card.appendChild(adminBox);
    }

    return card;
  }
}

export const feedbackManager = new FeedbackManager();
