import { ApiRequest, ApiResponse, handleStatsVisit } from '../_lib/handlers.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  await handleStatsVisit(req, res);
}
