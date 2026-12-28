import { expect, type Page, test } from "@playwright/test";

import { INVOICE_PAGES } from "../src/__tests__/fixtures/carrefour-invoice";
import { buildPdf } from "./invoice-pdf";

const run = Date.now();

const row = (page: Page, name: string) => page.getByRole("listitem").filter({ hasText: name });

async function addByHand(page: Page, name: string, size: string, options: { ingredient?: string; packs?: number } = {}) {
  await page.goto("/inventory/add");
  await page.getByRole("button", { name: "Add without a barcode" }).click();
  await page.getByLabel("Product name").fill(name);
  await page.getByLabel("Amount in one pack").fill(size);
  if (options.ingredient) {
    await page.getByRole("button", { name: `Link to “${options.ingredient}”` }).click();
  }
  for (let i = 1; i < (options.packs ?? 1); i++) await page.getByRole("button", { name: "One pack more" }).click();
  await page.getByRole("button", { name: "Add to inventory" }).click();
  await expect(page.getByText(`${name} added`)).toBeVisible();
}

/** Chooses the file again until the page reacts: a file set before hydration goes unnoticed. */
async function chooseInvoice(page: Page, file: { name: string; mimeType: string; buffer: Buffer }, expected: string) {
  await expect(async () => {
    await page.getByLabel("Choose the invoice PDF").setInputFiles(file, { timeout: 1000 });
    await expect(page.getByText(expected)).toBeVisible({ timeout: 4000 });
  }).toPass({ timeout: 20_000 });
}

/** Marks every pack with this name as added by mistake. */
async function removeAll(page: Page, name: string) {
  await page.goto("/inventory");
  const item = row(page, name).first();
  while (await item.count()) {
    const before = await row(page, name).count();
    await item.getByRole("button").click();
    await page.getByRole("button", { name: "Added by mistake: remove" }).click();
    await expect(row(page, name)).toHaveCount(before - 1);
  }
}

/**
 * Removes the one pack with this name. Unlike removeAll, waits for the list: counting right after
 * navigation can read 0 and silently remove nothing.
 */
async function removeAdded(page: Page, name: string) {
  await page.goto("/inventory");
  await row(page, name).getByRole("button").click();
  await page.getByRole("button", { name: "Added by mistake: remove" }).click();
  await expect(row(page, name)).toHaveCount(0);
}

test("dates the packs that have none, one at a time", async ({ page }) => {
  const first = `E2E Date A ${run}`;
  const second = `E2E Date B ${run}`;
  await addByHand(page, first, "100");
  await addByHand(page, second, "100");

  await page.goto("/inventory");
  await expect(page.getByRole("complementary", { name: "Add missing dates" })).toBeVisible();

  // Tablet: the list keeps the full width, the pass is one tap away.
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(page.getByRole("complementary", { name: "Add missing dates" })).toBeHidden();
  await expect(page.getByRole("link", { name: "Add dates" })).toBeVisible();
  expect((await row(page, first).boundingBox())!.width).toBeGreaterThan(400);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText("2 packs have no date")).toBeVisible();
  await page.getByRole("link", { name: "Add dates" }).click();

  await expect(page.getByText("Pack 1 of 2")).toBeVisible();
  await expect(page.getByRole("heading", { name: first })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save and next" })).toBeDisabled();
  await page.getByRole("button", { name: "+1 week" }).click();
  await page.getByRole("button", { name: "Save and next" }).click();

  await expect(page.getByText("Pack 2 of 2")).toBeVisible();
  await page.getByRole("button", { name: "No date on this pack" }).click();
  await expect(page.getByText("Every pack has a date.")).toBeVisible();

  await page.goto("/inventory");
  await expect(row(page, first)).toContainText("7 days");
  await expect(page.getByText(/have no date|has no date/)).toHaveCount(0);

  await page.setViewportSize({ width: 1280, height: 720 });
  await removeAdded(page, first);
  await removeAdded(page, second);
});

test("adds packs by hand, uses some, throws the rest away", async ({ page }) => {
  const name = `E2E Skyr ${run}`;
  await addByHand(page, name, "450", { packs: 2 });
  await page.goto("/inventory");
  await expect(row(page, name)).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Open Food Facts" })).toBeVisible();
  await expect(page.getByRole("link", { name: "CC BY-SA" })).toBeVisible();

  await row(page, name).first().getByRole("button").click();
  await page.getByLabel("Amount left (g)").fill("200");
  await page.getByRole("button", { name: "Update", exact: true }).click();
  await expect(row(page, name).filter({ hasText: "200 g" })).toHaveCount(1);

  await row(page, name).filter({ hasText: "200 g" }).getByRole("button").click();
  await page.getByRole("button", { name: /threw/i }).click();
  await expect(row(page, name)).toHaveCount(1);
  await removeAll(page, name);
});

test("finds a typed barcode, then knows it the second time", async ({ page }) => {
  await page.goto("/inventory/add");
  await page.getByLabel("Or type the barcode").fill("3017620422004");
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByText("That isn't a valid barcode")).toBeVisible();

  await page.getByLabel("Or type the barcode").fill("3017620422003");
  await page.getByRole("button", { name: "Look up" }).click();
  // On a second run against the same database the product is already known.
  const fresh = page.getByLabel("Product name");
  await expect(page.getByRole("button", { name: "Add to inventory" })).toBeVisible();
  if (await fresh.count()) {
    await expect(fresh).toHaveValue("Pâte à tartiner E2E");
    await expect(page.getByLabel("Amount in one pack")).toHaveValue("400");
  }
  await page.getByRole("button", { name: "Add to inventory" }).click();
  await expect(page.getByText("Pâte à tartiner E2E added")).toBeVisible();

  await page.getByLabel("Or type the barcode").fill("3017620422003");
  await page.getByRole("button", { name: "Look up" }).click();
  await expect(page.getByRole("heading", { name: "Pâte à tartiner E2E" })).toBeVisible();
  await expect(page.getByText("Testeur · 400 g")).toBeVisible();
  await removeAll(page, "Pâte à tartiner E2E");
});

test("reads a barcode from a photo", async ({ page }) => {
  await page.goto("/inventory/add");
  // Set by the page's own script: until then a chosen file would go unnoticed.
  await expect(page.getByText("The camera isn't available here").or(page.getByText("Point at the barcode"))).toBeVisible();
  const png = await page.evaluate(() => {
    const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
    const G = ["0100111", "0110011", "0011011", "0100001", "0011101", "0111001", "0000101", "0010001", "0001001", "0010111"];
    const PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
    const d = [..."3017620422003"].map(Number);
    const left = d.slice(1, 7).map((n, i) => (PARITY[d[0]][i] === "L" ? L : G)[n]);
    const right = d.slice(7).map((n) => [...L[n]].map((b) => (b === "1" ? "0" : "1")).join(""));
    const bars = `101${left.join("")}01010${right.join("")}101`;
    const canvas = document.createElement("canvas");
    canvas.width = 500;
    canvas.height = 240;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 500, 240);
    ctx.fillStyle = "#000";
    [...bars].forEach((b, i) => b === "1" && ctx.fillRect(60 + i * 4, 30, 4, 180));
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page
    .getByLabel("Use a photo of the barcode")
    .setInputFiles({ name: "code.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await expect(page.getByRole("button", { name: "Add to inventory" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Pâte à tartiner E2E").or(page.locator("#product-name"))).toBeVisible();
});

test("an empty meal list points at the packs that are not linked", async ({ page }) => {
  const name = `E2E Unlinked ${run}`;
  await addByHand(page, name, "100");

  await page.goto("/recipes?home=1");
  await expect(page.getByText("Nothing to cook from what’s at home")).toBeVisible();
  await page.getByRole("link", { name: /linked to an ingredient/ }).click();
  await expect(page).toHaveURL(/\/inventory\?filter=unlinked$/);
  await expect(page.getByRole("button", { name: /^Not linked \(\d+\)$/ })).toHaveAttribute("aria-pressed", "true");

  await removeAdded(page, name);
});

test("the meal panel stays when nothing is cookable, and filters don't blame the stock", async ({ page }) => {
  const name = `E2E Alone ${run}`;
  await addByHand(page, name, "100");

  await page.goto("/recipes");
  await expect(page.getByText("Nothing to cook yet")).toBeVisible();
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(page.getByText("Nothing to cook from what’s at home")).toBeVisible();

  await page.goto("/recipes?home=1&diff=HARD");
  await expect(page.getByText("No recipes match these filters")).toHaveCount(1);
  await expect(page.getByRole("link", { name: /linked to an ingredient/ })).toHaveCount(0);

  await removeAdded(page, name);
});

test("the meal panel filters the list to what can be cooked", async ({ page }) => {
  const title = `E2E Meal ${run}`;
  const flour = `Farine Meal ${run}`;
  await page.goto("/recipes/new");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Step 1", { exact: true }).fill("Mix everything.");
  await page.getByRole("button", { name: "Add ingredient" }).click();
  await page.getByRole("option", { name: "farine", exact: true }).click();
  await page.getByPlaceholder("Qty").last().fill("300");
  await page.getByLabel("Unit").last().click();
  await page.getByRole("option", { name: "g", exact: true }).click();
  await page.getByRole("switch", { name: "Published" }).click();
  await page.getByRole("button", { name: "Create recipe" }).first().click();
  await page.waitForURL(/\/recipes\/e2e-meal[^/?]+/);
  const recipeUrl = new URL(page.url()).pathname;
  await addByHand(page, flour, "1000", { ingredient: "farine" });

  await page.goto("/recipes");
  await expect(page.getByRole("button", { name: "With what we have" })).toHaveCount(0);
  await expect(page.getByText("Cook with what we have")).toBeVisible();
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(page).toHaveURL(/home=1/);
  await expect(page.locator("main ul li").filter({ hasText: title })).toContainText("Ready to cook");
  await page.getByRole("button", { name: "Show all" }).click();
  await expect(page).not.toHaveURL(/home=1/);

  await removeAdded(page, flour);
  await page.goto(`${recipeUrl}/edit`);
  await page.getByRole("button", { name: "Delete recipe" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await page.waitForURL(/\/recipes(\?deleted=1)?$/);
});

test("finds a recipe from the stock, cooks it and undoes it", async ({ page }) => {
  const title = `E2E Pancakes ${run}`;
  const flour = `Farine E2E ${run}`;
  await page.goto("/recipes/new");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Step 1", { exact: true }).fill("Mix everything.");
  await page.getByRole("button", { name: "Add ingredient" }).click();
  await page.getByRole("option", { name: "farine", exact: true }).click();
  await page.getByPlaceholder("Qty").last().fill("300");
  await page.getByLabel("Unit").last().click();
  await page.getByRole("option", { name: "g", exact: true }).click();
  await page.getByRole("button", { name: "Create recipe" }).first().click();
  await page.waitForURL(/\/recipes\/e2e-pancakes[^/?]+/);
  const recipeUrl = new URL(page.url()).pathname;

  await addByHand(page, flour, "1000", { ingredient: "farine" });

  await page.goto("/recipes?home=1&drafts=1");
  await expect(page.getByText(title).first()).toBeVisible();

  await page.goto(recipeUrl);
  await page.getByRole("button", { name: "Cooked it: update the inventory" }).click();
  const used = page.getByLabel(new RegExp(flour));
  await expect(used).toHaveValue("300");
  await page.getByRole("button", { name: "Update inventory" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Put back in the inventory")).toBeVisible();

  await page.goto("/inventory");
  await expect(row(page, flour)).toContainText("1 kg");
  await removeAll(page, flour);

  await page.goto(`${recipeUrl}/edit`);
  await page.getByRole("button", { name: "Delete recipe" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await page.waitForURL(/\/recipes(\?deleted=1)?$/);
});

test("imports a Carrefour invoice once, and can undo it", async ({ page, context }) => {
  test.slow();
  await page.goto("/inventory/import");
  const pages = INVOICE_PAGES.map((p) => p.map((t) => (t.text === "TEST0001" ? { ...t, text: `TEST${run}` } : t)));
  const file = { name: "facture.pdf", mimeType: "application/pdf", buffer: buildPdf(pages) };

  await chooseInvoice(page, { ...file, buffer: Buffer.from("not a pdf") }, "This file can't be read");
  await chooseInvoice(page, file, "Delivered on 3 February 2026");
  await expect(page.getByText(/articles but/)).toHaveCount(0);
  await expect(page.getByText("1 left out: not food")).toBeVisible();
  // Delivered as a replacement; the salmon that never came isn't listed.
  await expect(row(page, "Barq. 140g Paves")).toContainText("2 × 140 g · 0 ordered");
  await expect(page.getByText("Pavé de Saumon")).toHaveCount(0);
  await expect(row(page, "Pecorino")).toContainText("228 g");
  await expect(row(page, "Kiwi Hayward")).toContainText("4 pcs");
  // The size arrives in the background, after a refused first call.
  await expect(row(page, "Farine De Blé T65")).toContainText("2 × 1 kg", { timeout: 20_000 });
  await expect(row(page, "Farine De Blé T65")).toContainText("farine");

  await page.getByLabel("Expiry date of Houmous Extra").fill("2026-02-10");
  await page.getByRole("checkbox", { name: /Compote/ }).uncheck();
  await page.getByRole("button", { name: "Add 5 products" }).click();
  await page.waitForURL(/\/inventory$/);
  await expect(page.getByText("10 packs added")).toBeVisible();
  await expect(row(page, "Kiwi Hayward")).toHaveCount(4);
  await expect(row(page, "Houmous Extra")).toHaveCount(1);
  await expect(row(page, "Compote Pomme Poire")).toHaveCount(0);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Kiwi Hayward")).toHaveCount(0);

  // Undone, so it can be imported again; then a second time is refused.
  await page.goto("/inventory/import");
  await chooseInvoice(page, file, "Delivered on 3 February 2026");
  await page.getByRole("button", { name: /^Add \d+ products$/ }).click();
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(undo).toBeVisible();

  const second = await context.newPage();
  await second.goto("/inventory/import");
  await chooseInvoice(second, file, "This invoice is already in your inventory");

  await undo.click();
  await expect(row(page, "Kiwi Hayward")).toHaveCount(0);
});
