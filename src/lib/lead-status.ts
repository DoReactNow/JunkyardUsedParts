import { cancelReviewRequest, queueReviewRequest, stopFollowups } from "./followups";

/** Won/lost stops the sales follow-up texts; won queues the review request, anything else cancels it. */
export async function statusSideEffects(conversationId: string, status: string) {
  if (status === "won" || status === "lost") await stopFollowups(conversationId, `lead marked ${status}`);
  if (status === "won") await queueReviewRequest(conversationId);
  else await cancelReviewRequest(conversationId, `lead marked ${status}`);
}
