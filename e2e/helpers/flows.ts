import { expect, type Browser, type Page } from "@playwright/test";

export type CreatedEvent = { id: string; code: string; url: string };

export async function createEvent(page: Page, title: string): Promise<CreatedEvent> {
  await page.goto("/host");
  // The form starts open only while the host has no events.
  const titleField = page.getByLabel("Title").filter({ visible: true });
  const newEvent = page.getByRole("button", { name: "New event" });
  await expect(titleField.or(newEvent)).toBeVisible();
  if (await newEvent.isVisible()) await newEvent.click();
  await titleField.fill(title);
  await page.getByRole("button", { name: "Create event" }).click();
  await expect(page).toHaveURL(/\/host\/events\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  const code = (await page.getByTestId("join-code").textContent())!.trim();
  const id = page.url().split("/").at(-1)!;
  return { id, code, url: page.url() };
}

type PollSpec = {
  question: string;
  type?: "Single choice" | "Multiple choice" | "Word cloud" | "Rating (1–5)";
  options?: string[];
};

export async function createPoll(page: Page, { question, type = "Single choice", options = [] }: PollSpec) {
  await page.getByRole("button", { name: "New poll" }).first().click();
  const form = page.getByRole("form", { name: "New poll" });
  await form.getByLabel("Question").fill(question);
  await form.getByText(type, { exact: true }).click();

  for (let index = 0; index < options.length; index++) {
    if (index >= 2) await form.getByRole("button", { name: "Add option" }).click();
    await form.getByLabel(`Option ${index + 1}`, { exact: true }).fill(options[index]);
  }
  await form.getByRole("button", { name: "Create poll" }).click();
  await expect(pollCard(page, question)).toBeVisible();
}

export function pollCard(page: Page, question: string) {
  return page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: question }) });
}

export async function openPoll(page: Page, question: string) {
  const card = pollCard(page, question);
  await card.getByRole("button", { name: /^(Open|Reopen)$/ }).click();
  await expect(card.getByText("Live", { exact: true })).toBeVisible();
}

/** A fresh browser context with no host session, i.e. an anonymous attendee. */
export async function joinAsAttendee(browser: Browser, code: string, name?: string) {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto(`/e/${code}`);
  if (name) await page.getByLabel("Your name (optional)").fill(name);
  await page.getByRole("button", { name: "Join event" }).click();
  await expect(page.getByText("Participating as")).toBeVisible();
  await expect(page.getByText("Live", { exact: true })).toBeVisible();
  return { context, page };
}
