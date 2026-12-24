import {
  buildHeartbeatAnswerUpdates,
  isRetryableSaveFailure,
  isSentAnswerCurrent,
} from "@/services/Functional/UnsavedAnswers";
import { SubmittedResponse } from "@/types";

function response(answer: any, markedForReview = false): SubmittedResponse {
  return {
    _id: "r",
    question_id: "q",
    answer,
    visited: true,
    marked_for_review: markedForReview,
  };
}

describe("isRetryableSaveFailure", () => {
  it("retries timeouts and server errors, not refusals", () => {
    expect([500, 502, 503, 504].every(isRetryableSaveFailure)).toBe(true);
    expect([400, 404, 409, 422].some(isRetryableSaveFailure)).toBe(false);
  });
});

describe("buildHeartbeatAnswerUpdates", () => {
  const responses = [response([1]), response([2], true), response(null)];
  const visible = [true, true, true];

  it("sends only unsynced time when every answer is saved", () => {
    const time = [
      { timeSpent: 5, hasSynced: true },
      { timeSpent: 7, hasSynced: false },
      { timeSpent: 0, hasSynced: true },
    ];
    expect(
      buildHeartbeatAnswerUpdates(time, new Set(), responses, visible)
    ).toEqual([[1, { time_spent: 7 }]]);
  });

  it("merges an unsaved answer with the time of the same question", () => {
    const time = [
      { timeSpent: 5, hasSynced: true },
      { timeSpent: 7, hasSynced: false },
      { timeSpent: 0, hasSynced: true },
    ];
    expect(
      buildHeartbeatAnswerUpdates(time, new Set([0, 1]), responses, visible)
    ).toEqual([
      [1, { time_spent: 7, answer: [2], marked_for_review: true }],
      [0, { answer: [1], marked_for_review: false }],
    ]);
  });

  it("sends unsaved answers in OMR mode, without time", () => {
    expect(
      buildHeartbeatAnswerUpdates(null, new Set([0]), responses, visible)
    ).toEqual([[0, { answer: [1], marked_for_review: false }]]);
  });

  it("sends a cleared answer and a hidden question as null", () => {
    expect(
      buildHeartbeatAnswerUpdates(null, new Set([0, 2]), responses, [
        false,
        true,
        true,
      ])
    ).toEqual([
      [0, { answer: null, marked_for_review: false }],
      [2, { answer: null, marked_for_review: false }],
    ]);
  });
});

describe("isSentAnswerCurrent", () => {
  it("treats a missing review status as not marked", () => {
    const { marked_for_review: _, ...older } = response([1]);
    const sent = { answer: [1], marked_for_review: false };
    expect(
      isSentAnswerCurrent(0, sent, [older as SubmittedResponse], [true])
    ).toBe(true);
  });

  it("is false once the student edits the answer, even in place", () => {
    const responses = [response([1])];
    const [[, sent]] = buildHeartbeatAnswerUpdates(
      null,
      new Set([0]),
      responses,
      [true]
    );
    expect(isSentAnswerCurrent(0, sent, responses, [true])).toBe(true);
    (responses[0].answer as number[]).push(2);
    expect(isSentAnswerCurrent(0, sent, responses, [true])).toBe(false);
  });
});
