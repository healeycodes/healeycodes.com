import { test, expect } from "@playwright/test";

test("vercel changelogs page renders", async ({ page }) => {
  await page.goto("/vercel-changelogs");

  // Intro visible
  await expect(page.getByText("keep a note of all the changelogs")).toBeVisible();

  // An entry links off-site to Vercel's changelog
  const entry = page.locator('a[href="https://vercel.com/changelog/faster-pnpm-installs"]');
  await expect(entry).toBeVisible();
  await expect(entry.locator("svg.external-icon")).toBeVisible();
});
