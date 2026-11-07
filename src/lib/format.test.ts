import { describe, expect, it } from "vitest";
import { pluralize, timeAgo } from "./format";

describe("format", () => {
  const now = new Date("2026-03-01T12:00:00.000Z");

  it("formats relative times", () => {
    expect(timeAgo("2026-03-01T11:59:30.000Z", now)).toBe("just now");
    expect(timeAgo("2026-03-01T11:55:00.000Z", now)).toBe("5 min. ago");
    expect(timeAgo("2026-03-01T10:00:00.000Z", now)).toBe("2 hr. ago");
    expect(timeAgo("2026-02-27T12:00:00.000Z", now)).toBe("2 days ago");
  });

  it("pluralizes", () => {
    expect(pluralize(1, "vote")).toBe("1 vote");
    expect(pluralize(1200, "vote")).toBe("1,200 votes");
    expect(pluralize(0, "reply", "replies")).toBe("0 replies");
  });
});
