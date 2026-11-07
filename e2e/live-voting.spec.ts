import { expect, test } from "@playwright/test";
import { createEvent, createPoll, joinAsAttendee, openPoll, pollCard } from "./helpers/flows";

test.describe("live voting", () => {
  test("many attendees vote at once and every view shows the correct totals live", async ({ page, browser, context }) => {
    const event = await createEvent(page, "Live voting");
    await createPoll(page, { question: "Best season?", options: ["Summer", "Winter"] });

    const presenter = await context.newPage();
    await presenter.goto(`/host/events/${event.id}/present`);
    await expect(presenter.getByText("Ask your questions")).toBeVisible();

    const attendees = await Promise.all(
      ["Ada", "Grace", "Linus", undefined, "Margaret", "Alan"].map((name) => joinAsAttendee(browser, event.code, name)),
    );
    await expect(page.getByText("6 joined")).toBeVisible();

    // Opening the poll pushes it to attendees and the projector without a reload.
    await openPoll(page, "Best season?");
    for (const { page: attendee } of attendees) {
      await expect(attendee.getByRole("heading", { name: "Best season?" })).toBeVisible();
    }
    await expect(presenter.getByRole("heading", { name: "Best season?" })).toBeVisible();

    // 4 × Summer, 2 × Winter, submitted simultaneously.
    await Promise.all(
      attendees.map(async ({ page: attendee }, index) => {
        await attendee.getByLabel(index < 4 ? "Summer" : "Winter", { exact: true }).check();
        await attendee.getByRole("button", { name: "Submit answer" }).click();
      }),
    );

    for (const { page: attendee } of attendees) {
      await expect(attendee.getByText("Thanks, your answer is in.")).toBeVisible();
      await expect(attendee.getByText("6 responses")).toBeVisible();
    }
    const card = pollCard(page, "Best season?");
    await expect(card.getByText("6 responses").first()).toBeVisible();
    await expect(card.getByText("67%")).toBeVisible();
    await expect(card.getByText("33%")).toBeVisible();
    await expect(presenter.getByText("67%")).toBeVisible();
    await expect(presenter.getByText("6 responses")).toBeVisible();

    await Promise.all(attendees.map(({ context: attendeeContext }) => attendeeContext.close()));
  });

  test("rejects a second vote from the same attendee", async ({ page, browser }) => {
    const event = await createEvent(page, "Duplicate votes");
    await createPoll(page, { question: "Tabs or spaces?", options: ["Tabs", "Spaces"] });
    await openPoll(page, "Tabs or spaces?");

    const { context, page: firstTab } = await joinAsAttendee(browser, event.code);
    const secondTab = await context.newPage();
    await secondTab.goto(`/e/${event.code}`);
    await expect(secondTab.getByRole("button", { name: "Submit answer" })).toBeVisible();

    await firstTab.getByLabel("Tabs", { exact: true }).check();
    await firstTab.getByRole("button", { name: "Submit answer" }).click();
    await expect(firstTab.getByText("Thanks, your answer is in.")).toBeVisible();

    // The second tab still shows the ballot; the server refuses the second vote.
    await secondTab.getByLabel("Spaces", { exact: true }).check();
    await secondTab.getByRole("button", { name: "Submit answer" }).click();
    await expect(secondTab.getByText("You've already answered this poll.")).toBeVisible();

    await expect(pollCard(page, "Tabs or spaces?").getByText("1 response").first()).toBeVisible();
    await expect(pollCard(page, "Tabs or spaces?").getByText("100%")).toBeVisible();

    // After a reload the attendee sees results instead of a ballot.
    await firstTab.reload();
    await expect(firstTab.getByRole("button", { name: "Submit answer" })).toHaveCount(0);
    await expect(firstTab.getByText("1 response")).toBeVisible();
    await context.close();
  });

  test("supports multiple choice, word cloud and rating polls", async ({ page, browser }) => {
    const event = await createEvent(page, "Poll formats");
    await createPoll(page, { question: "Which snacks?", type: "Multiple choice", options: ["Fruit", "Crisps", "Cake"] });
    await createPoll(page, { question: "Mood in one word", type: "Word cloud" });
    await createPoll(page, { question: "Rate the venue", type: "Rating (1–5)" });
    const { context, page: attendee } = await joinAsAttendee(browser, event.code, "Sam");

    await openPoll(page, "Which snacks?");
    await attendee.getByLabel("Fruit", { exact: true }).check();
    await attendee.getByLabel("Cake", { exact: true }).check();
    await attendee.getByRole("button", { name: "Submit answer" }).click();
    await expect(attendee.getByText("Thanks, your answer is in.")).toBeVisible();
    await expect(pollCard(page, "Which snacks?").getByText("100%")).toHaveCount(2);

    await openPoll(page, "Mood in one word");
    await expect(attendee.getByRole("heading", { name: "Mood in one word" })).toBeVisible();
    await attendee.getByLabel("Your answer").fill("Energised");
    await attendee.getByRole("button", { name: "Submit answer" }).click();
    await expect(attendee.getByRole("list", { name: "Word cloud answers" }).getByText("energised")).toBeVisible();

    await openPoll(page, "Rate the venue");
    await expect(attendee.getByRole("heading", { name: "Rate the venue" })).toBeVisible();
    await attendee.getByLabel("4 out of 5").check();
    await attendee.getByRole("button", { name: "Submit answer" }).click();
    await expect(attendee.getByText("4.0")).toBeVisible();
    await expect(pollCard(page, "Rate the venue").getByText("4.0")).toBeVisible();

    await context.close();
  });
});
