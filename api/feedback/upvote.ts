import { ApiRequest, ApiResponse, handleFeedbackUpvote } from '../_lib/handlers';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  await handleFeedbackUpvote(req, res);
}
