import { expect, type Page, test } from "@playwright/test";

// iPhone 13 Pro / 14 turned on their side: notch inset left and right, home indicator below.
const INSET = { left: 47, right: 47, bottom: 21 };
const WIDTH = 844;

test.use({ viewport: { width: WIDTH, height: 390 }, hasTouch: true, isMobile: true });

async function open(page: Page, path: string) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride" as never, { insets: INSET } as never);
  await page.goto(path);
}

const box = async (page: Page, selector: ReturnType<Page["getByRole"]>) => (await selector.first().boundingBox())!;

test("the sidebar and the page stay clear of the notch", async ({ page }) => {
  await open(page, "/recipes");
  const nav = page.getByRole("navigation", { name: "Main" });
  expect((await box(page, nav.getByRole("link", { name: "Recipes" }))).x).toBeGreaterThanOrEqual(INSET.left);
  const add = await box(page, page.getByRole("link", { name: "New recipe" }));
  expect(add.x + add.width).toBeLessThanOrEqual(WIDTH - INSET.right);
  const home = await box(page, page.getByRole("link", { name: "Foodyz" }));
  expect(Math.min(home.width, home.height)).toBeGreaterThanOrEqual(44);
});

test("the public flan map keeps its title clear of the notch", async ({ page }) => {
  await open(page, "/lyon-flans");
  expect((await box(page, page.getByRole("heading", { level: 1 }))).x).toBeGreaterThanOrEqual(INSET.left);
});

test("cook mode keeps its controls clear of the notch and home indicator", async ({ page }) => {
  await open(page, "/recipes/gateau-au-chocolat");
  const start = page.getByRole("button", { name: /(Start|Resume) cooking/ });
  const bar = await box(page, start);
  expect(bar.y + bar.height).toBeLessThanOrEqual(390 - INSET.bottom);
  await start.click();
  const dialog = page.getByRole("dialog", { name: "Cooking mode" });
  expect((await box(page, dialog.getByRole("button", { name: "Close cooking mode" }))).x).toBeGreaterThanOrEqual(INSET.left);
  const next = await box(page, dialog.getByRole("button", { name: /Next|Finish/ }));
  expect(next.x + next.width).toBeLessThanOrEqual(WIDTH - INSET.right);
});
