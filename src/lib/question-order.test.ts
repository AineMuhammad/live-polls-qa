import { describe, expect, it } from "vitest";
import { sortQuestions } from "./question-order";

const question = (id: string, overrides: Partial<{ isPinned: boolean; isAnswered: boolean; upvotes: number; createdAt: string }>) => ({
  id,
  isPinned: false,
  isAnswered: false,
  upvotes: 0,
  createdAt: "2026-01-01T10:00:00.000Z",
  ...overrides,
});

const questions = [
  question("old-popular", { upvotes: 9, createdAt: "2026-01-01T10:00:00.000Z" }),
  question("new-quiet", { upvotes: 1, createdAt: "2026-01-01T10:05:00.000Z" }),
  question("answered-top", { upvotes: 20, isAnswered: true }),
  question("pinned", { upvotes: 0, isPinned: true }),
  question("mid", { upvotes: 4, createdAt: "2026-01-01T10:02:00.000Z" }),
];

describe("sortQuestions", () => {
  it("orders popular: pinned, then by votes, answered last", () => {
    expect(sortQuestions(questions, "popular").map((q) => q.id)).toEqual([
      "pinned",
      "old-popular",
      "mid",
      "new-quiet",
      "answered-top",
    ]);
  });

  it("orders recent: pinned, then newest first, answered last", () => {
    expect(sortQuestions(questions, "recent").map((q) => q.id)).toEqual([
      "pinned",
      "new-quiet",
      "mid",
      "old-popular",
      "answered-top",
    ]);
  });

  it("does not mutate its input", () => {
    const copy = [...questions];
    sortQuestions(questions, "popular");
    expect(questions).toEqual(copy);
  });
});
