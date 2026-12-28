import { expect, test } from "@playwright/test";

test.describe("320px phone", () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });

  for (const path of ["/tags", "/units", "/ingredients"]) {
    test(`${path}: row actions stay on screen and the title clears its button`, async ({ page }) => {
      await page.goto(path);
      const title = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
      const add = (await page.getByRole("button", { name: /^New / }).boundingBox())!;
      const sideBySide = add.y < title.y + title.height;
      if (sideBySide) expect(add.x).toBeGreaterThanOrEqual(title.x + title.width + 8);

      const actions = page.getByRole("row").nth(1).getByRole("button").last();
      const box = (await actions.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(320);
    });
  }

  test("a household tag with a long name keeps its actions on screen", async ({ page }) => {
    const name = `Maison (non-culinaire) ${Date.now() % 1000}`;
    await page.goto("/tags");
    await page.getByRole("button", { name: "New tag" }).click();
    await page.getByLabel("Name").fill(name);
    await page.getByRole("switch", { name: "Household (not food)" }).click();
    await page.getByRole("button", { name: "Create tag" }).click();

    const row = page.getByRole("row").filter({ hasText: name });
    const box = (await row.getByRole("button").last().boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(320);

    await row.getByRole("button").last().click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(row).toHaveCount(0);
  });

  test("an inventory name keeps room beside a long due label", async ({ page }) => {
    const name = `E2E Narrow ${Date.now()}`;
    await page.goto("/inventory/add");
    await page.getByRole("button", { name: "Add without a barcode" }).click();
    await page.getByLabel("Product name").fill(name);
    await page.getByLabel("Amount in one pack").fill("100");
    await page.getByLabel("Expiry date", { exact: true }).fill("2026-01-01");
    await page.getByRole("button", { name: "Best before (DDM)" }).click();
    await page.getByRole("button", { name: "Add to inventory" }).click();
    await expect(page.getByText(`${name} added`)).toBeVisible();

    await page.goto("/inventory");
    const row = page.getByRole("listitem").filter({ hasText: name });
    await expect(row).toContainText("Check before eating");
    expect((await row.getByText(name).boundingBox())!.width).toBeGreaterThanOrEqual(90);

    await row.getByRole("button").click();
    await page.getByRole("button", { name: "Added by mistake: remove" }).click();
    await expect(row).toHaveCount(0);
  });
});
