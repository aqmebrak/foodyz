import { expect, test } from "@playwright/test";

test("Back from a recipe keeps the search, even when the app was opened by address", async ({ page }) => {
  await page.goto("/recipes");
  const search = page.getByRole("searchbox", { name: "Search recipes or ingredients" });
  await search.fill("chocolat");
  await expect(page).toHaveURL(/q=chocolat/);
  await page.locator('main ul li a[href^="/recipes/"]').first().click();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();

  await page.getByRole("button", { name: "Back to recipes" }).click();
  await expect(page).toHaveURL(/\/recipes\?q=chocolat$/);
  await expect(search).toHaveValue("chocolat");
});
