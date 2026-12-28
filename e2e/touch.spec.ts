import { expect, test } from "@playwright/test";

test.describe("iPhone-sized touch screen", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("form fields are at least 44px tall and 16px (no iOS zoom)", async ({ page }) => {
    await page.context().clearCookies();
    await page.goto("/login");
    const email = page.getByLabel("Email");
    expect((await email.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await email.evaluate((e) => getComputedStyle(e).fontSize)).toBe("16px");
  });

  test("cook mode shows the current step as a taller progress segment", async ({ page }) => {
    await page.goto("/recipes/gateau-au-chocolat");
    await page.getByRole("button", { name: /(Start|Resume) cooking/ }).click();
    const segments = page.getByRole("progressbar", { name: "Recipe progress" }).locator("span");
    const height = async (i: number) => (await segments.nth(i).boundingBox())!.height;
    expect(await height(0)).toBeGreaterThan(await height(1));
  });
});
