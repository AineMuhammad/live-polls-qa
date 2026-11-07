import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { createEvent, createPoll, joinAsAttendee, openPoll } from "./helpers/flows";

async function download(page: Page, linkName: string): Promise<{ name: string; text: string }> {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: linkName }).click()]);
  return { name: file.suggestedFilename(), text: await readFile((await file.path())!, "utf8") };
}

test("exports poll results and questions as CSV", async ({ page, browser, request }) => {
  const event = await createEvent(page, "Export me");
  await createPoll(page, { question: "Coffee or tea?", options: ["Coffee", "Tea"] });
  await openPoll(page, "Coffee or tea?");

  const { context, page: attendee } = await joinAsAttendee(browser, event.code, "Robin");
  await attendee.getByLabel("Coffee", { exact: true }).check();
  await attendee.getByRole("button", { name: "Submit answer" }).click();
  await expect(attendee.getByText("Thanks, your answer is in.")).toBeVisible();
  await attendee.getByRole("tab", { name: /Q&A/ }).click();
  await attendee.getByLabel("Ask the speaker").fill("Is there decaf, too?");
  await attendee.getByRole("button", { name: "Send" }).click();
  await expect(attendee.getByText("Question sent.")).toBeVisible();
  await context.close();

  const results = await download(page, "Results CSV");
  expect(results.name).toBe(`${event.code.toLowerCase()}-results.csv`);
  expect(results.text).toContain("Poll #,Question,Type,Status,Answer,Votes,Percent,Total responses");
  expect(results.text).toContain("1,Coffee or tea?,Single choice,open,Coffee,1,100%,1");
  expect(results.text).toContain("1,Coffee or tea?,Single choice,open,Tea,0,0%,1");

  const questions = await download(page, "Questions CSV");
  expect(questions.text).toMatch(/"Is there decaf, too\?",Robin,0,no,no,no,/);

  // Another host (or nobody) cannot download this event's data.
  const anonymous = await request.get(`/api/host/events/${event.id}/export/results`, { headers: { cookie: "" } });
  expect(anonymous.status()).toBe(401);
});
