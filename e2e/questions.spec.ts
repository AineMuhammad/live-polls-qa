import { expect, test, type Page } from "@playwright/test";
import { createEvent, joinAsAttendee } from "./helpers/flows";

async function ask(page: Page, body: string) {
  await page.getByLabel("Ask the speaker").fill(body);
  await page.getByRole("button", { name: "Send" }).click();
}

function question(page: Page, body: string) {
  return page.getByRole("listitem").filter({ hasText: body });
}

test.describe("audience Q&A", () => {
  test("attendees ask and upvote; the host pins, answers and hides live", async ({ page, browser, context }) => {
    const event = await createEvent(page, "Town hall Q&A");
    const asker = await joinAsAttendee(browser, event.code, "Priya");
    const voter = await joinAsAttendee(browser, event.code);
    const presenter = await context.newPage();
    await presenter.goto(`/host/events/${event.id}/present`);

    await asker.page.getByRole("tab", { name: /Q&A/ }).click();
    await expect(asker.page.getByText("No questions yet")).toBeVisible();
    await ask(asker.page, "When does the new office open?");
    await expect(asker.page.getByText("Question sent.")).toBeVisible();

    await asker.page.getByLabel("Post anonymously").check();
    await ask(asker.page, "Is the roadmap public?");

    await voter.page.getByRole("tab", { name: /Q&A/ }).click();
    const officeForVoter = question(voter.page, "When does the new office open?");
    await expect(officeForVoter.getByText("Priya")).toBeVisible();
    await expect(question(voter.page, "Is the roadmap public?").getByText("Anonymous")).toBeVisible();

    await officeForVoter.getByRole("button", { name: "Upvote (0)" }).click();
    await expect(officeForVoter.getByRole("button", { name: "Remove upvote (1)" })).toHaveAttribute("aria-pressed", "true");
    await expect(question(page, "When does the new office open?").getByText("1upvotes")).toBeVisible();
    await expect(presenter.getByText("When does the new office open?")).toBeVisible();

    const hostOffice = question(page, "When does the new office open?");
    await hostOffice.getByRole("button", { name: "Pin" }).click();
    await expect(question(asker.page, "When does the new office open?").getByText("Pinned")).toBeVisible();
    await expect(presenter.getByText("Now answering")).toBeVisible();

    await hostOffice.getByRole("button", { name: "Mark answered" }).click();
    await expect(question(voter.page, "When does the new office open?").getByText("Answered")).toBeVisible();
    await page.getByRole("tab", { name: /Answered \(1\)/ }).click();
    await expect(question(page, "When does the new office open?")).toBeVisible();

    await page.getByRole("tab", { name: /Open/ }).click();
    await question(page, "Is the roadmap public?").getByRole("button", { name: "Hide" }).click();
    await expect(question(voter.page, "Is the roadmap public?")).toHaveCount(0);
    await expect(presenter.getByText("Is the roadmap public?")).toHaveCount(0);
    await page.getByRole("tab", { name: /Hidden \(1\)/ }).click();
    await expect(question(page, "Is the roadmap public?")).toBeVisible();

    await asker.context.close();
    await voter.context.close();
  });

  test("rate-limits question submissions", async ({ page, browser }) => {
    const event = await createEvent(page, "Rate limits");
    const { context, page: attendee } = await joinAsAttendee(browser, event.code, "Eager");
    await attendee.getByRole("tab", { name: /Q&A/ }).click();

    for (let i = 1; i <= 3; i++) {
      await ask(attendee, `Question number ${i}?`);
      await expect(attendee.getByText("Question sent.")).toBeVisible();
    }
    await ask(attendee, "One more question?");
    await expect(attendee.getByText("You're asking questions too quickly")).toBeVisible();
    await expect(question(attendee, "One more question?")).toHaveCount(0);
    await context.close();
  });

  test("the host can close and reopen questions", async ({ page, browser }) => {
    const event = await createEvent(page, "Closing Q&A");
    const { context, page: attendee } = await joinAsAttendee(browser, event.code);
    await attendee.getByRole("tab", { name: /Q&A/ }).click();
    await expect(attendee.getByLabel("Ask the speaker")).toBeVisible();

    await page.getByRole("button", { name: "Questions open" }).click();
    await expect(page.getByRole("button", { name: "Questions closed" })).toBeVisible();
    await expect(attendee.getByText("The host has closed questions for now.")).toBeVisible();
    await expect(attendee.getByLabel("Ask the speaker")).toHaveCount(0);

    await page.getByRole("button", { name: "Questions closed" }).click();
    await expect(attendee.getByLabel("Ask the speaker")).toBeVisible();
    await context.close();
  });

  test("attendees can change their display name", async ({ page, browser }) => {
    const event = await createEvent(page, "Names");
    const { context, page: attendee } = await joinAsAttendee(browser, event.code);
    await expect(attendee.getByText("Participating as Anonymous")).toBeVisible();
    await attendee.getByRole("button", { name: "Change" }).click();
    await attendee.getByLabel("Your name (leave empty to be anonymous)").fill("Jordan");
    await attendee.getByRole("button", { name: "Save" }).click();
    await expect(attendee.getByText("Participating as Jordan")).toBeVisible();
    await context.close();
  });
});
