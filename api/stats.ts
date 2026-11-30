import { ApiRequest, ApiResponse, handleStats } from './_lib/handlers';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  await handleStats(req, res);
}
