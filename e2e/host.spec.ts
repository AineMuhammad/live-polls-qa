import { expect, test } from "@playwright/test";
import { createEvent, createPoll, openPoll, pollCard } from "./helpers/flows";

test.describe("host console", () => {
  test("creates an event with a join code and QR code", async ({ page }) => {
    const event = await createEvent(page, "Product launch review");

    expect(event.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    await expect(page.getByRole("img", { name: /QR code linking to/ })).toBeVisible();
    await expect(page.getByText(`/e/${event.code}`)).toBeVisible();

    await page.getByRole("link", { name: "All events" }).click();
    await expect(page.getByRole("link", { name: /Product launch review/ })).toBeVisible();
  });

  test("validates, creates, edits and deletes polls of every type", async ({ page }) => {
    await createEvent(page, "Poll types");

    await expect(page.getByText("No polls yet")).toBeVisible();
    await page.getByRole("button", { name: "New poll" }).first().click();
    const form = page.getByRole("form", { name: "New poll" });
    await form.getByLabel("Question").fill("Only one option?");
    await form.getByLabel("Option 1", { exact: true }).fill("Lonely");
    await form.getByRole("button", { name: "Create poll" }).click();
    await expect(form.getByText("Add at least 2 options")).toBeVisible();
    await form.getByRole("button", { name: "Cancel" }).click();

    await createPoll(page, { question: "Pick a colour", options: ["Red", "Green", "Blue"] });
    await createPoll(page, { question: "Which tools do you use?", type: "Multiple choice", options: ["Figma", "VS Code"] });
    await createPoll(page, { question: "One word for today", type: "Word cloud" });
    await createPoll(page, { question: "Rate the talk", type: "Rating (1–5)" });

    const colour = pollCard(page, "Pick a colour");
    await colour.getByRole("button", { name: "Edit" }).click();
    const editForm = page.getByRole("form", { name: "Edit poll" });
    await editForm.getByLabel("Question").fill("Pick a favourite colour");
    await editForm.getByRole("button", { name: "Save poll" }).click();
    await expect(pollCard(page, "Pick a favourite colour")).toBeVisible();

    const rating = pollCard(page, "Rate the talk");
    await rating.getByRole("button", { name: "Delete" }).click();
    await rating.getByRole("button", { name: "Delete poll" }).click();
    await expect(pollCard(page, "Rate the talk")).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole("list", { name: "Polls" }).locator(":scope > li")).toHaveCount(3);
  });

  test("keeps one live poll at a time", async ({ page }) => {
    await createEvent(page, "One at a time");
    await createPoll(page, { question: "First poll", options: ["A", "B"] });
    await createPoll(page, { question: "Second poll", options: ["C", "D"] });

    await openPoll(page, "First poll");
    await openPoll(page, "Second poll");
    await expect(pollCard(page, "First poll").getByText("Closed", { exact: true })).toBeVisible();

    await pollCard(page, "Second poll").getByRole("button", { name: "Close" }).click();
    await expect(pollCard(page, "Second poll").getByText("Closed", { exact: true })).toBeVisible();
    await expect(pollCard(page, "First poll").getByRole("button", { name: "Reopen" })).toBeVisible();
  });

  test("updates settings and deletes the event", async ({ page }) => {
    await createEvent(page, "Temporary event");
    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("dialog").getByLabel("Title", { exact: true }).fill("Renamed event");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Renamed event" })).toBeVisible();

    await page.getByRole("button", { name: "Settings" }).click();
    await page.getByRole("button", { name: "Delete event" }).click();
    await page.getByRole("button", { name: "Delete forever" }).click();
    await expect(page).toHaveURL(/\/host$/);
    await expect(page.getByRole("link", { name: /Renamed event/ })).toHaveCount(0);
  });
});
