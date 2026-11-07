import { describe, expect, it } from "vitest";
import {
  displayNameSchema,
  eventInputSchema,
  joinCodeSchema,
  pollInputSchema,
  questionInputSchema,
  questionModerationSchema,
  redirectPathSchema,
  voteAnswerSchema,
} from "./validation";

describe("pollInputSchema", () => {
  it("drops blank options and requires at least two for choice polls", () => {
    const parsed = pollInputSchema.safeParse({ question: "Pick", type: "single_choice", options: ["Yes", " ", ""] });
    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues[0].message).toBe("Add at least 2 options");
  });

  it("rejects duplicate options regardless of case", () => {
    const parsed = pollInputSchema.safeParse({ question: "Pick", type: "multiple_choice", options: ["Yes", "yes"] });
    expect(parsed.success).toBe(false);
  });

  it("rejects more than ten options", () => {
    const options = Array.from({ length: 11 }, (_, index) => `Option ${index}`);
    expect(pollInputSchema.safeParse({ question: "Pick", type: "single_choice", options }).success).toBe(false);
  });

  it("ignores options for word cloud and rating polls", () => {
    const parsed = pollInputSchema.parse({ question: "  One word?  ", type: "word_cloud", options: ["stale"] });
    expect(parsed).toEqual({ question: "One word?", type: "word_cloud", options: [] });
  });

  it("requires a question", () => {
    expect(pollInputSchema.safeParse({ question: "  ", type: "rating" }).success).toBe(false);
  });
});

describe("voteAnswerSchema", () => {
  const id = "4f8d3a6e-2a1b-4c3d-9e8f-0a1b2c3d4e5f";

  it("accepts each answer shape", () => {
    expect(voteAnswerSchema.safeParse({ type: "single_choice", optionId: id }).success).toBe(true);
    expect(voteAnswerSchema.safeParse({ type: "multiple_choice", optionIds: [id] }).success).toBe(true);
    expect(voteAnswerSchema.safeParse({ type: "word_cloud", text: "great" }).success).toBe(true);
    expect(voteAnswerSchema.safeParse({ type: "rating", rating: 5 }).success).toBe(true);
  });

  it("rejects out-of-range ratings, empty selections and duplicate picks", () => {
    expect(voteAnswerSchema.safeParse({ type: "rating", rating: 6 }).success).toBe(false);
    expect(voteAnswerSchema.safeParse({ type: "rating", rating: 2.5 }).success).toBe(false);
    expect(voteAnswerSchema.safeParse({ type: "multiple_choice", optionIds: [] }).success).toBe(false);
    expect(voteAnswerSchema.safeParse({ type: "multiple_choice", optionIds: [id, id] }).success).toBe(false);
    expect(voteAnswerSchema.safeParse({ type: "word_cloud", text: "   " }).success).toBe(false);
    expect(voteAnswerSchema.safeParse({ type: "single_choice", optionId: "not-a-uuid" }).success).toBe(false);
  });
});

describe("other schemas", () => {
  it("normalizes join codes", () => {
    expect(joinCodeSchema.parse(" team-26 ")).toBe("TEAM26");
    expect(joinCodeSchema.safeParse("nope").success).toBe(false);
  });

  it("treats a blank display name as anonymous", () => {
    expect(displayNameSchema.parse("   ")).toBeNull();
    expect(displayNameSchema.parse(undefined)).toBeNull();
    expect(displayNameSchema.parse(" Ada ")).toBe("Ada");
    expect(displayNameSchema.safeParse("x".repeat(41)).success).toBe(false);
  });

  it("validates questions", () => {
    expect(questionInputSchema.safeParse({ body: "Hi" }).success).toBe(false);
    expect(questionInputSchema.safeParse({ body: "x".repeat(281) }).success).toBe(false);
    expect(questionInputSchema.parse({ body: " What's next? " })).toEqual({ body: "What's next?", anonymous: false });
  });

  it("requires at least one moderation flag", () => {
    expect(questionModerationSchema.safeParse({}).success).toBe(false);
    expect(questionModerationSchema.safeParse({ isPinned: true }).success).toBe(true);
  });

  it("allows only same-site redirect paths", () => {
    expect(redirectPathSchema.parse("/host/events/1")).toBe("/host/events/1");
    expect(redirectPathSchema.parse("https://evil.example")).toBe("/host");
    expect(redirectPathSchema.parse("//evil.example")).toBe("/host");
    expect(redirectPathSchema.parse(undefined)).toBe("/host");
  });

  it("stores an empty event description as null", () => {
    expect(eventInputSchema.parse({ title: " Town hall ", description: "" })).toEqual({
      title: "Town hall",
      description: null,
    });
  });
});
