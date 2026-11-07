import { expect, test as setup } from "@playwright/test";
import { HOST_STORAGE_STATE } from "./helpers/paths";
import { waitForMagicLink } from "./helpers/mailpit";

setup("host signs in with an email magic link", async ({ page }) => {
  const email = `host-${Date.now()}@example.com`;

  await page.goto("/host");
  await expect(page).toHaveURL(/\/signin\?callbackUrl=%2Fhost/);
  await expect(page.getByRole("heading", { name: "Sign in to host" })).toBeVisible();
  // Google is not configured in tests, so its button must be hidden.
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);

  await page.getByLabel("Email").fill("not-an-email");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByText("Enter a valid email address")).toBeVisible();

  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page).toHaveURL(/\/signin\/check-email$/);
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();

  await page.goto(await waitForMagicLink(email));
  await expect(page).toHaveURL(/\/host$/);
  await expect(page.getByRole("heading", { name: "Your events" })).toBeVisible();
  await expect(page.getByText("No events yet")).toBeVisible();

  await page.context().storageState({ path: HOST_STORAGE_STATE });
});
