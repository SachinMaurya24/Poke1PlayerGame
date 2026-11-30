import { ApiRequest, ApiResponse, handleStats } from './_lib/handlers.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  await handleStats(req, res);
}
