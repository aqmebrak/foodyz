import { expect, test } from "@playwright/test";

import { createRecipeViaUi } from "./helpers";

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

  test("an unpublished recipe says it is a draft", async ({ page }) => {
    const slug = await createRecipeViaUi(page, `E2E Draft ${Date.now()}`);
    await expect(page.getByRole("article").getByText("Draft", { exact: true })).toBeVisible();

    // cleanup
    await page.goto(`/recipes/${slug}/edit`);
    await page.getByRole("button", { name: "Delete recipe" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await page.waitForURL(/\/recipes(\?deleted=1)?$/);
  });
});
