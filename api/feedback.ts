import { ApiRequest, ApiResponse, handleFeedback } from './_lib/handlers.js';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  await handleFeedback(req, res);
}
