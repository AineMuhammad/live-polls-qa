import { describe, expect, it } from "vitest";
import {
  buildChoiceResult,
  buildRatingResult,
  buildWordCloudResult,
  cleanWordCloudAnswer,
  wholePercentages,
  wordWeight,
} from "./results";

describe("wholePercentages", () => {
  it("always sums to 100 using the largest remainder", () => {
    expect(wholePercentages([1, 1, 1])).toEqual([34, 33, 33]);
    expect(wholePercentages([2, 1])).toEqual([67, 33]);
    expect(wholePercentages([1, 2, 3, 4, 5, 6, 7])).toSatisfy((values: number[]) =>
      values.reduce((sum, value) => sum + value, 0) === 100,
    );
  });

  it("returns zeros when there are no votes", () => {
    expect(wholePercentages([0, 0])).toEqual([0, 0]);
    expect(wholePercentages([])).toEqual([]);
  });
});

describe("buildChoiceResult", () => {
  const options = [
    { id: "a", label: "A" },
    { id: "b", label: "B" },
    { id: "c", label: "C" },
  ];

  it("uses vote share for single choice", () => {
    const result = buildChoiceResult(options, new Map([["a", 3], ["b", 1]]), 4, "single");
    expect(result.options.map((option) => [option.count, option.percent])).toEqual([
      [3, 75],
      [1, 25],
      [0, 0],
    ]);
  });

  it("uses respondent share for multiple choice", () => {
    const result = buildChoiceResult(options, new Map([["a", 4], ["b", 2], ["c", 1]]), 4, "multiple");
    expect(result.options.map((option) => option.percent)).toEqual([100, 50, 25]);
  });

  it("handles a poll with no responses", () => {
    const result = buildChoiceResult(options, new Map(), 0, "multiple");
    expect(result.totalResponses).toBe(0);
    expect(result.options.every((option) => option.percent === 0)).toBe(true);
  });
});

describe("word cloud", () => {
  it("cleans whitespace before storing", () => {
    expect(cleanWordCloudAnswer("  very   cool \n")).toBe("very cool");
  });

  it("merges answers case-insensitively and sorts by frequency then alphabetically", () => {
    const result = buildWordCloudResult(
      [
        { text: "Great", count: 2 },
        { text: "great", count: 1 },
        { text: "Busy", count: 3 },
        { text: "Agile", count: 3 },
        { text: "   ", count: 5 },
      ],
      9,
    );
    expect(result.words).toEqual([
      { text: "agile", count: 3 },
      { text: "busy", count: 3 },
      { text: "great", count: 3 },
    ]);
  });

  it("limits the number of words", () => {
    const answers = Array.from({ length: 10 }, (_, index) => ({ text: `w${index}`, count: 10 - index }));
    expect(buildWordCloudResult(answers, 55, 3).words.map((word) => word.text)).toEqual(["w0", "w1", "w2"]);
  });

  it("scales word weight relative to the top word", () => {
    expect(wordWeight(10, 10)).toBe(5);
    expect(wordWeight(1, 10)).toBe(1);
    expect(wordWeight(5, 10)).toBe(3);
    expect(wordWeight(0, 0)).toBe(1);
  });
});

describe("buildRatingResult", () => {
  it("computes average rounded to one decimal and fills missing values", () => {
    const result = buildRatingResult([
      { rating: 5, count: 2 },
      { rating: 4, count: 1 },
    ]);
    expect(result.average).toBe(4.7);
    expect(result.totalResponses).toBe(3);
    expect(result.distribution.map((entry) => entry.count)).toEqual([0, 0, 0, 1, 2]);
    expect(result.distribution.map((entry) => entry.percent)).toEqual([0, 0, 0, 33, 67]);
  });

  it("has no average without responses", () => {
    expect(buildRatingResult([]).average).toBeNull();
  });
});
