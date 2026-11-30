import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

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

export interface LocalDbSchema {
  uniquePlayerIds: string[];
  totalMatches: number;
  feedback: FeedbackItem[];
}

export interface StorageInfo {
  mode: 'redis' | 'local' | 'ephemeral';
  persistent: boolean;
}

const DATA_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'pokemon-brawler-data')
  : path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'db.json');

const KV_URL =
  process.env.KV_REST_API_URL ||
  process.env.UPSTASH_REDIS_REST_URL ||
  process.env.STORAGE_REST_API_URL ||
  '';
const KV_TOKEN =
  process.env.KV_REST_API_TOKEN ||
  process.env.UPSTASH_REDIS_REST_TOKEN ||
  process.env.STORAGE_REST_API_TOKEN ||
  '';
const USE_REDIS = Boolean(KV_URL && KV_TOKEN);

export function getStorageInfo(): StorageInfo {
  if (USE_REDIS) {
    return { mode: 'redis', persistent: true };
  }
  if (process.env.VERCEL) {
    return { mode: 'ephemeral', persistent: false };
  }
  return { mode: 'local', persistent: true };
}

const REDIS_KEYS = {
  players: 'poke:unique_players',
  matches: 'poke:total_matches',
  feedback: 'poke:feedback_items',
};

async function redisCommand<T = unknown>(command: (string | number)[]): Promise<T> {
  const res = await fetch(KV_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${KV_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(command),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Redis REST error (${res.status}): ${text}`);
  }

  const data = (await res.json()) as { result: T; error?: string };
  if (data.error) {
    throw new Error(`Redis error: ${data.error}`);
  }
  return data.result;
}

async function readLocalDb(): Promise<LocalDbSchema> {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<LocalDbSchema>;
    return {
      uniquePlayerIds: Array.isArray(parsed.uniquePlayerIds) ? parsed.uniquePlayerIds : [],
      totalMatches: typeof parsed.totalMatches === 'number' ? parsed.totalMatches : 0,
      feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
    };
  } catch {
    return {
      uniquePlayerIds: [],
      totalMatches: 0,
      feedback: [],
    };
  }
}

async function writeLocalDb(db: LocalDbSchema): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(db, null, 2), 'utf-8');
}

async function getFeedbackList(): Promise<FeedbackItem[]> {
  if (USE_REDIS) {
    const raw = await redisCommand<string | null>(['GET', REDIS_KEYS.feedback]);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  const db = await readLocalDb();
  return db.feedback;
}

async function saveFeedbackList(items: FeedbackItem[]): Promise<void> {
  if (USE_REDIS) {
    await redisCommand(['SET', REDIS_KEYS.feedback, JSON.stringify(items)]);
    return;
  }
  const db = await readLocalDb();
  db.feedback = items;
  await writeLocalDb(db);
}

function computeFeedbackCounts(items: FeedbackItem[]) {
  let openCount = 0;
  let fixedCount = 0;
  for (const item of items) {
    if (item.status === 'fixed') fixedCount++;
    else openCount++;
  }
  return { openCount, fixedCount };
}

export async function getStats(): Promise<StatsData> {
  const feedback = await getFeedbackList();
  const { openCount, fixedCount } = computeFeedbackCounts(feedback);

  if (USE_REDIS) {
    const [uniquePlayers, matchesRaw] = await Promise.all([
      redisCommand<number>(['SCARD', REDIS_KEYS.players]),
      redisCommand<string | number | null>(['GET', REDIS_KEYS.matches]),
    ]);
    return {
      uniquePlayers: Number(uniquePlayers) || 0,
      totalMatches: Number(matchesRaw) || 0,
      openCount,
      fixedCount,
    };
  }

  const db = await readLocalDb();
  return {
    uniquePlayers: db.uniquePlayerIds.length,
    totalMatches: db.totalMatches,
    openCount,
    fixedCount,
  };
}

export async function recordPlayerVisit(
  playerId: string,
  event: 'visit' | 'match_start' = 'visit'
): Promise<StatsData> {
  const cleanId = playerId.trim().slice(0, 80);
  if (!cleanId) {
    return getStats();
  }

  if (USE_REDIS) {
    await redisCommand(['SADD', REDIS_KEYS.players, cleanId]);
    if (event === 'match_start') {
      await redisCommand(['INCR', REDIS_KEYS.matches]);
    }
    return getStats();
  }

  const db = await readLocalDb();
  if (!db.uniquePlayerIds.includes(cleanId)) {
    db.uniquePlayerIds.push(cleanId);
  }
  if (event === 'match_start') {
    db.totalMatches += 1;
  }
  await writeLocalDb(db);

  const { openCount, fixedCount } = computeFeedbackCounts(db.feedback);
  return {
    uniquePlayers: db.uniquePlayerIds.length,
    totalMatches: db.totalMatches,
    openCount,
    fixedCount,
  };
}

export async function listFeedback(): Promise<{ items: FeedbackItem[]; stats: StatsData }> {
  const items = await getFeedbackList();
  const sorted = [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const stats = await getStats();
  return { items: sorted, stats };
}

export async function createFeedback(input: {
  type: FeedbackType;
  title: string;
  description: string;
  playerName?: string;
  playerId?: string;
  pokemonContext?: string;
}): Promise<FeedbackItem> {
  const items = await getFeedbackList();
  const cleanPlayerId = (input.playerId || '').trim().slice(0, 80);

  const newItem: FeedbackItem = {
    id: crypto.randomUUID(),
    type: input.type === 'bug' ? 'bug' : 'recommendation',
    title: input.title.trim().slice(0, 120),
    description: input.description.trim().slice(0, 1000),
    playerName: (input.playerName || 'Trainer').trim().slice(0, 32) || 'Trainer',
    pokemonContext: input.pokemonContext ? input.pokemonContext.trim().slice(0, 80) : undefined,
    status: 'open',
    createdAt: new Date().toISOString(),
    upvotes: cleanPlayerId ? 1 : 0,
    upvotedBy: cleanPlayerId ? [cleanPlayerId] : [],
  };

  items.unshift(newItem);
  await saveFeedbackList(items);
  return newItem;
}

export async function toggleUpvote(id: string, playerId: string): Promise<FeedbackItem | null> {
  const cleanPlayerId = playerId.trim().slice(0, 80);
  if (!cleanPlayerId) return null;

  const items = await getFeedbackList();
  const item = items.find((entry) => entry.id === id);
  if (!item) return null;

  if (!Array.isArray(item.upvotedBy)) {
    item.upvotedBy = [];
  }

  const idx = item.upvotedBy.indexOf(cleanPlayerId);
  if (idx >= 0) {
    item.upvotedBy.splice(idx, 1);
  } else {
    item.upvotedBy.push(cleanPlayerId);
  }
  item.upvotes = item.upvotedBy.length;

  await saveFeedbackList(items);
  return item;
}

export async function updateFeedbackFix(input: {
  id: string;
  status: FeedbackStatus;
  fixNote?: string;
}): Promise<FeedbackItem | null> {
  const items = await getFeedbackList();
  const item = items.find((entry) => entry.id === input.id);
  if (!item) return null;

  item.status = input.status;
  const note = (input.fixNote ?? '').trim().slice(0, 600);
  item.fixNote = note || undefined;

  if (input.status === 'fixed') {
    item.fixedAt = item.fixedAt || new Date().toISOString();
  } else {
    item.fixedAt = undefined;
  }

  await saveFeedbackList(items);
  return item;
}

export async function deleteFeedback(id: string): Promise<boolean> {
  const items = await getFeedbackList();
  const next = items.filter((entry) => entry.id !== id);
  if (next.length === items.length) return false;
  await saveFeedbackList(next);
  return true;
}

export async function exportAllData(): Promise<LocalDbSchema & { exportedAt: string; storage: StorageInfo }> {
  const feedback = await getFeedbackList();

  if (USE_REDIS) {
    const [playerIds, matchesRaw] = await Promise.all([
      redisCommand<string[]>(['SMEMBERS', REDIS_KEYS.players]),
      redisCommand<string | number | null>(['GET', REDIS_KEYS.matches]),
    ]);
    return {
      uniquePlayerIds: Array.isArray(playerIds) ? playerIds : [],
      totalMatches: Number(matchesRaw) || 0,
      feedback,
      exportedAt: new Date().toISOString(),
      storage: getStorageInfo(),
    };
  }

  const db = await readLocalDb();
  return {
    uniquePlayerIds: db.uniquePlayerIds,
    totalMatches: db.totalMatches,
    feedback: db.feedback,
    exportedAt: new Date().toISOString(),
    storage: getStorageInfo(),
  };
}

export async function importAllData(
  incoming: Partial<LocalDbSchema>
): Promise<{ importedFeedback: number; totalFeedback: number; stats: StatsData }> {
  const incomingFeedback = Array.isArray(incoming.feedback) ? incoming.feedback : [];
  const incomingPlayers = Array.isArray(incoming.uniquePlayerIds)
    ? incoming.uniquePlayerIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
    : [];
  const incomingMatches =
    typeof incoming.totalMatches === 'number' && incoming.totalMatches > 0
      ? Math.floor(incoming.totalMatches)
      : 0;

  const existingFeedback = await getFeedbackList();
  const byId = new Map<string, FeedbackItem>();
  for (const item of existingFeedback) {
    if (item && typeof item.id === 'string') byId.set(item.id, item);
  }

  let importedFeedback = 0;
  for (const item of incomingFeedback) {
    if (!item || typeof item.id !== 'string' || typeof item.title !== 'string') continue;
    if (!byId.has(item.id)) {
      byId.set(item.id, {
        ...item,
        upvotedBy: Array.isArray(item.upvotedBy) ? item.upvotedBy : [],
        upvotes: typeof item.upvotes === 'number' ? item.upvotes : 0,
      });
      importedFeedback++;
    }
  }

  const mergedFeedback = Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  if (USE_REDIS) {
    await saveFeedbackList(mergedFeedback);
    if (incomingPlayers.length > 0) {
      await redisCommand(['SADD', REDIS_KEYS.players, ...incomingPlayers]);
    }
    const currentMatchesRaw = await redisCommand<string | number | null>(['GET', REDIS_KEYS.matches]);
    const currentMatches = Number(currentMatchesRaw) || 0;
    if (incomingMatches > currentMatches) {
      await redisCommand(['SET', REDIS_KEYS.matches, incomingMatches]);
    }
  } else {
    const db = await readLocalDb();
    const playerSet = new Set([...db.uniquePlayerIds, ...incomingPlayers]);
    db.uniquePlayerIds = Array.from(playerSet);
    db.totalMatches = Math.max(db.totalMatches, incomingMatches);
    db.feedback = mergedFeedback;
    await writeLocalDb(db);
  }

  const stats = await getStats();
  return {
    importedFeedback,
    totalFeedback: mergedFeedback.length,
    stats,
  };
}
