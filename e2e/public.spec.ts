import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test.describe("public pages", () => {
  test("landing page validates join codes", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.getByLabel("Event code").fill("abc");
    await page.getByRole("button", { name: "Join" }).click();
    await expect(page.getByText("Enter the 6-character code shown by the host")).toBeVisible();

    await page.getByLabel("Event code").fill("ZZZZZZ");
    await page.getByRole("button", { name: "Join" }).click();
    await expect(page.getByText("No event found with that code")).toBeVisible();
  });

  test("unknown event links show a not-found page", async ({ page }) => {
    await page.goto("/e/ZZZZZZ");
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });

  test("host pages require sign-in", async ({ page, request }) => {
    await page.goto("/host/events/00000000-0000-4000-8000-000000000000");
    await expect(page).toHaveURL(/\/signin\?callbackUrl=/);

    expect((await request.get("/api/host/events/00000000-0000-4000-8000-000000000000/live")).status()).toBe(401);
    expect((await request.get("/api/host/events/00000000-0000-4000-8000-000000000000/export/results")).status()).toBe(401);
  });

  for (const path of ["/", "/signin"]) {
    test(`${path} fits a 375px screen without horizontal scrolling`, async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 740 });
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
