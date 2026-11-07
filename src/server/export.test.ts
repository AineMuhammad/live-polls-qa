import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDb } from "@/db";
import { createHost, createHostWithEvent, createParticipants, createPollFor, resetDatabase } from "../../tests/helpers/factories";
import { exportEventCsv } from "./export";
import { moderateQuestion, submitQuestion } from "./questions";
import { openPoll } from "./polls";
import { buildSnapshot } from "./snapshot";
import { castVote } from "./votes";

beforeEach(resetDatabase);
afterAll(closeDb);

const lines = (csv: string) => csv.replace(/^﻿/, "").trim().split("\r\n");

describe("exportEventCsv", () => {
  it("exports every poll type with counts", async () => {
    const { host, event } = await createHostWithEvent();
    const voters = await createParticipants(event.id, 3);
    const choice = await createPollFor(host.id, event.id, { question: "Favourite colour?", options: ["Red", "Blue"] });
    const words = await createPollFor(host.id, event.id, { question: "One word?", type: "word_cloud", options: [] });
    await createPollFor(host.id, event.id, { question: "Rate us", type: "rating", options: [] });

    await openPoll(host.id, choice.id);
    const [red] = (await buildSnapshot(event.id, "host"))!.polls[0].options;
    for (const voter of voters) {
      await castVote({ eventId: event.id, participantId: voter.id, pollId: choice.id, answer: { type: "single_choice", optionId: red.id } });
    }
    await openPoll(host.id, words.id);
    await castVote({ eventId: event.id, participantId: voters[0].id, pollId: words.id, answer: { type: "word_cloud", text: "=cmd" } });

    const { filename, csv } = await exportEventCsv(host.id, event.id, "results");
    expect(filename).toBe(`${event.code.toLowerCase()}-results.csv`);
    expect(lines(csv)).toEqual([
      "Poll #,Question,Type,Status,Answer,Votes,Percent,Total responses",
      "1,Favourite colour?,Single choice,closed,Red,3,100%,3",
      "1,Favourite colour?,Single choice,closed,Blue,0,0%,3",
      "2,One word?,Word cloud,open,'=cmd,1,100%,1",
      "3,Rate us,Rating (1–5),draft,1 / 5,0,0%,0",
      "3,Rate us,Rating (1–5),draft,2 / 5,0,0%,0",
      "3,Rate us,Rating (1–5),draft,3 / 5,0,0%,0",
      "3,Rate us,Rating (1–5),draft,4 / 5,0,0%,0",
      "3,Rate us,Rating (1–5),draft,5 / 5,0,0%,0",
      "3,Rate us,Rating (1–5),draft,Average,,,0",
    ]);
  });

  it("exports questions including hidden ones", async () => {
    const { host, event } = await createHostWithEvent();
    const [, named] = await createParticipants(event.id, 2);
    const { id } = await submitQuestion({ eventId: event.id, participantId: named.id, ip: null, body: "Is this, quoted?", anonymous: false });
    await moderateQuestion(host.id, id, { isHidden: true, isAnswered: true });

    const { csv } = await exportEventCsv(host.id, event.id, "questions");
    const [header, row] = lines(csv);
    expect(header).toBe("Question,Asked by,Upvotes,Answered,Pinned,Hidden,Asked at (UTC)");
    expect(row).toMatch(/^"Is this, quoted\?",Attendee 2,0,yes,no,yes,\d{4}-\d{2}-\d{2}T/);
  });

  it("refuses other hosts", async () => {
    const { event } = await createHostWithEvent();
    const intruder = await createHost();
    await expect(exportEventCsv(intruder.id, event.id, "results")).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});
