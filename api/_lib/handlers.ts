import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  createFeedback,
  deleteFeedback,
  exportAllData,
  FeedbackStatus,
  FeedbackType,
  getStats,
  getStorageInfo,
  importAllData,
  listFeedback,
  LocalDbSchema,
  recordPlayerVisit,
  toggleUpvote,
  updateFeedbackFix,
} from './store.js';

export type ApiRequest = IncomingMessage & { body?: unknown };
export type ApiResponse = ServerResponse;

function sendJson(res: ApiResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody<T = Record<string, unknown>>(req: ApiRequest): Promise<T> {
  if (Buffer.isBuffer(req.body)) {
    const raw = req.body.toString('utf-8').trim();
    return (raw ? JSON.parse(raw) : {}) as T;
  }
  if (req.body && typeof req.body === 'object') {
    return req.body as T;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as T;
  }

  return new Promise<T>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf-8').trim();
      if (!raw) {
        resolve({} as T);
        return;
      }
      try {
        resolve(JSON.parse(raw) as T);
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function isAuthorizedAdmin(secret: unknown): boolean {
  const expected = process.env.ADMIN_SECRET?.trim();
  if (!expected) return false;
  return typeof secret === 'string' && secret.trim() === expected;
}

export async function handleStats(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    const stats = await getStats();
    sendJson(res, 200, stats);
  } catch (err) {
    console.error('GET /api/stats failed:', err);
    sendJson(res, 500, { error: 'Failed to load stats' });
  }
}

export async function handleStatsVisit(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    const body = await readJsonBody<{ playerId?: string; event?: 'visit' | 'match_start' }>(req);
    if (!body.playerId || typeof body.playerId !== 'string') {
      sendJson(res, 400, { error: 'playerId is required' });
      return;
    }
    const event = body.event === 'match_start' ? 'match_start' : 'visit';
    const stats = await recordPlayerVisit(body.playerId, event);
    sendJson(res, 200, stats);
  } catch (err) {
    console.error('POST /api/stats/visit failed:', err);
    sendJson(res, 500, { error: 'Failed to record player visit' });
  }
}

export async function handleFeedback(req: ApiRequest, res: ApiResponse): Promise<void> {
  try {
    if (req.method === 'GET') {
      const data = await listFeedback();
      sendJson(res, 200, { ...data, storage: getStorageInfo() });
      return;
    }

    if (req.method === 'POST') {
      const body = await readJsonBody<{
        action?: string;
        adminSecret?: string;
        backup?: Partial<LocalDbSchema>;
        type?: FeedbackType;
        title?: string;
        description?: string;
        playerName?: string;
        playerId?: string;
        pokemonContext?: string;
      }>(req);

      if (body.action === 'verifyAdmin') {
        if (!isAuthorizedAdmin(body.adminSecret)) {
          sendJson(res, 401, { error: 'Invalid developer passcode' });
          return;
        }
        sendJson(res, 200, { ok: true, storage: getStorageInfo() });
        return;
      }

      if (body.action === 'exportBackup') {
        if (!isAuthorizedAdmin(body.adminSecret)) {
          sendJson(res, 401, { error: 'Invalid developer passcode' });
          return;
        }
        const snapshot = await exportAllData();
        sendJson(res, 200, snapshot);
        return;
      }

      if (body.action === 'importBackup') {
        if (!isAuthorizedAdmin(body.adminSecret)) {
          sendJson(res, 401, { error: 'Invalid developer passcode' });
          return;
        }
        if (!body.backup || typeof body.backup !== 'object') {
          sendJson(res, 400, { error: 'Valid backup JSON payload is required' });
          return;
        }
        const result = await importAllData(body.backup);
        const data = await listFeedback();
        sendJson(res, 200, { ...result, items: data.items, storage: getStorageInfo() });
        return;
      }

      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const description = typeof body.description === 'string' ? body.description.trim() : '';
      if (title.length < 3) {
        sendJson(res, 400, { error: 'Title must be at least 3 characters' });
        return;
      }
      if (description.length < 5) {
        sendJson(res, 400, { error: 'Description must be at least 5 characters' });
        return;
      }

      const item = await createFeedback({
        type: body.type === 'bug' ? 'bug' : 'recommendation',
        title,
        description,
        playerName: body.playerName,
        playerId: body.playerId,
        pokemonContext: body.pokemonContext,
      });
      const stats = await getStats();
      sendJson(res, 201, { item, stats });
      return;
    }

    if (req.method === 'PATCH') {
      const body = await readJsonBody<{
        id?: string;
        status?: FeedbackStatus;
        fixNote?: string;
        adminSecret?: string;
      }>(req);

      if (!isAuthorizedAdmin(body.adminSecret)) {
        sendJson(res, 401, { error: 'Invalid developer passcode' });
        return;
      }
      if (!body.id || !body.status || !['open', 'in_progress', 'fixed'].includes(body.status)) {
        sendJson(res, 400, { error: 'Valid id and status are required' });
        return;
      }

      const item = await updateFeedbackFix({
        id: body.id,
        status: body.status,
        fixNote: body.fixNote,
      });
      if (!item) {
        sendJson(res, 404, { error: 'Feedback item not found' });
        return;
      }
      const stats = await getStats();
      sendJson(res, 200, { item, stats });
      return;
    }

    if (req.method === 'DELETE') {
      const body = await readJsonBody<{ id?: string; adminSecret?: string }>(req);
      if (!isAuthorizedAdmin(body.adminSecret)) {
        sendJson(res, 401, { error: 'Invalid developer passcode' });
        return;
      }
      if (!body.id) {
        sendJson(res, 400, { error: 'id is required' });
        return;
      }
      const deleted = await deleteFeedback(body.id);
      if (!deleted) {
        sendJson(res, 404, { error: 'Feedback item not found' });
        return;
      }
      const stats = await getStats();
      sendJson(res, 200, { ok: true, stats });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    console.error(`${req.method} /api/feedback failed:`, err);
    sendJson(res, 500, { error: 'Feedback request failed' });
  }
}

export async function handleFeedbackUpvote(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    const body = await readJsonBody<{ id?: string; playerId?: string }>(req);
    if (!body.id || !body.playerId) {
      sendJson(res, 400, { error: 'id and playerId are required' });
      return;
    }
    const item = await toggleUpvote(body.id, body.playerId);
    if (!item) {
      sendJson(res, 404, { error: 'Feedback item not found' });
      return;
    }
    sendJson(res, 200, { item });
  } catch (err) {
    console.error('POST /api/feedback/upvote failed:', err);
    sendJson(res, 500, { error: 'Failed to update upvote' });
  }
}
