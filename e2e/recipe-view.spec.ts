import { expect, test } from "@playwright/test";

test.describe("Recipe view", () => {
  test("an old drawer link opens the recipe page", async ({ page }) => {
    await page.goto("/recipes");
    const href = await page.locator('main ul li a[href^="/recipes/"]').first().getAttribute("href");
    await page.goto(`/recipes?recipe=${href!.split("/").pop()}`);
    await expect(page).toHaveURL(new RegExp(`${href}$`));
  });

  test("an old drawer link to a missing recipe shows not found", async ({ page }) => {
    await page.goto("/recipes?recipe=nope-nope");
    await expect(page.getByRole("heading", { name: /not found/i })).toBeVisible();
  });

  test("a published recipe can be shared by link", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/recipes");
    await page.locator('main ul li a[href^="/recipes/"]').first().click();
    await page.getByRole("button", { name: "Share" }).click();
    await expect(page.getByText("Link copied")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
  });
});
