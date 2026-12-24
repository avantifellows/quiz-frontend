import {
  SubmittedResponse,
  TimeSpentEntry,
  UpdateSessionAnswerAPIPayload,
  UpdateSessionAnswersAtSpecificPositionsAPIPayload,
} from "@/types";
import { answerToSubmit } from "./Utilities";

const clonedeep = require("lodash.clonedeep");

/**
 * Whether a failed save may still have reached the server, or could succeed if sent again
 * (timeout, no reply, server error). A 4xx means the server refused the value, so sending it
 * again won't help.
 */
export function isRetryableSaveFailure(status: number): boolean {
  return status >= 500;
}

/**
 * The per-question updates the 20s heartbeat carries: time spent that hasn't been synced yet,
 * plus the answers whose own save got no reply. Each position appears once, because the
 * backend rejects a batch that repeats one.
 *
 * @param timeSpentOnQuestion - null in OMR mode, which has no per-question timing
 */
export function buildHeartbeatAnswerUpdates(
  timeSpentOnQuestion: TimeSpentEntry[] | null,
  unsavedPositions: Set<number>,
  responses: SubmittedResponse[],
  questionVisibility: boolean[]
): UpdateSessionAnswersAtSpecificPositionsAPIPayload {
  const updates = new Map<number, UpdateSessionAnswerAPIPayload>();
  (timeSpentOnQuestion ?? []).forEach((entry, position) => {
    if (!entry.hasSynced) {
      updates.set(position, { time_spent: entry.timeSpent });
    }
  });
  unsavedPositions.forEach((position) => {
    updates.set(position, {
      ...updates.get(position),
      ...unsavedAnswerPayload(position, responses, questionVisibility),
    });
  });
  return Array.from(updates.entries());
}

/** Whether the answer in a sent update is still the student's current one. */
export function isSentAnswerCurrent(
  position: number,
  sent: UpdateSessionAnswerAPIPayload,
  responses: SubmittedResponse[],
  questionVisibility: boolean[]
): boolean {
  const current = unsavedAnswerPayload(position, responses, questionVisibility);
  return (
    JSON.stringify([sent.answer, sent.marked_for_review]) ===
    JSON.stringify([current.answer, current.marked_for_review])
  );
}

function unsavedAnswerPayload(
  position: number,
  responses: SubmittedResponse[],
  questionVisibility: boolean[]
): UpdateSessionAnswerAPIPayload {
  const response = responses[position];
  return {
    // hidden questions always submit null, as in End Test. Copied, so a later edit on screen
    // can't change what we remember sending.
    answer: clonedeep(
      answerToSubmit(response.answer, questionVisibility[position] ?? true)
    ),
    marked_for_review: response.marked_for_review ?? false, // older sessions don't have it
  };
}
