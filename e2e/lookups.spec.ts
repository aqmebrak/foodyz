import { expect, type Page, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

// Tags, ingredients and units share the same CRUD table pattern.
// Each test creates its own uniquely named row and deletes it through the UI;
// afterAll is a safety net for rows left behind by a failed run.

const runId = Date.now();
const prefix = "E2E Lookup";
const abbr = `e2e${runId}`; // unit abbreviation (max 20 chars)

test.afterAll(async () => {
  const db = new PrismaClient();
  await db.recipe.deleteMany({ where: { title: { startsWith: prefix } } });
  await db.tag.deleteMany({ where: { name: { startsWith: prefix } } });
  await db.ingredient.deleteMany({ where: { name: { startsWith: prefix } } });
  await db.unit.deleteMany({ where: { name: { startsWith: prefix } } });
  await db.$disconnect();
});

const row = (page: Page, name: string) => page.getByRole("row").filter({ hasText: name });

async function deleteRow(page: Page, name: string) {
  await row(page, name).getByRole("button").last().click(); // trash icon
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Delete" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(row(page, name)).toHaveCount(0);
}

async function rename(page: Page, from: string, to: string) {
  await row(page, from).getByRole("button").first().click(); // pencil icon
  await page.getByLabel("Name").fill(to);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(row(page, to)).toHaveCount(1);
  await expect(row(page, from)).toHaveCount(0);
  await page.reload();
  await expect(row(page, to)).toHaveCount(1);
}

/** Submits the open create form and waits for the Server Action round trip. */
async function submitAndWait(page: Page, buttonName: string) {
  const done = page.waitForResponse((r) => r.request().method() === "POST");
  await page.getByRole("button", { name: buttonName }).click();
  await done;
}

test.describe("Tags", () => {
  async function createTag(page: Page, name: string) {
    await page.getByRole("button", { name: "New tag" }).click();
    await page.getByLabel("Name").fill(name);
    await page.getByRole("button", { name: "Create tag" }).click();
  }

  test("creates, renames and deletes a tag", async ({ page }) => {
    const name = `${prefix} Tag ${runId}`;
    const renamed = `${prefix} Tag Renamed ${runId}`;
    await page.goto("/tags");
    await createTag(page, name);
    await expect(row(page, name)).toHaveCount(1);

    await rename(page, name, renamed);
    await deleteRow(page, renamed);
  });

  test("a duplicate name is rejected with a message", async ({ page }) => {
    const dup = `${prefix} Tag Dup ${runId}`;
    await page.goto("/tags");
    await createTag(page, dup);
    await expect(row(page, dup)).toHaveCount(1);

    await createTag(page, dup.toUpperCase());
    await expect(page.getByText("A tag with this name already exists.")).toBeVisible();
    await page.reload();
    await expect(row(page, dup)).toHaveCount(1);

    await deleteRow(page, dup);
  });

  test("shows the usage count, and deleting a used tag keeps the recipe", async ({ page }) => {
    const name = `${prefix} Tag Used ${runId}`;
    const title = `${prefix} Tagged recipe ${runId}`;
    const db = new PrismaClient();
    await db.recipe.create({
      data: {
        title,
        slug: `e2e-tagged-${runId}`,
        instructions: "Mix.",
        prepTime: 1,
        cookTime: 1,
        servings: 1,
        tags: { create: { tag: { create: { name, slug: `e2e-tag-used-${runId}` } } } },
      },
    });

    await page.goto("/tags");
    await expect(row(page, name).getByRole("cell").nth(1)).toHaveText("1");

    await row(page, name).getByRole("button").last().click();
    await expect(page.getByRole("dialog")).toContainText("will be removed from 1 recipe(s). Recipes are kept.");
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(row(page, name)).toHaveCount(0);

    expect(await db.recipe.count({ where: { title } })).toBe(1);
    await db.$disconnect();
  });
});

test.describe("Ingredients", () => {
  const name = `${prefix} Ingredient ${runId}`;
  const renamed = `${prefix} Ingredient Renamed ${runId}`;

  test("creates, renames and deletes an ingredient", async ({ page }) => {
    await page.goto("/ingredients");
    await page.getByRole("button", { name: "New ingredient" }).click();
    await page.getByLabel("Name").fill(name);
    await page.getByRole("button", { name: "Create ingredient" }).click();
    await expect(row(page, name)).toHaveCount(1);

    await rename(page, name, renamed);
    await deleteRow(page, renamed);
  });

  test("a duplicate ingredient is rejected and not created twice", async ({ page }) => {
    const dup = `${prefix} Ingredient Dup ${runId}`;
    await page.goto("/ingredients");
    await page.getByRole("button", { name: "New ingredient" }).click();
    await page.getByLabel("Name").fill(dup);
    await page.getByRole("button", { name: "Create ingredient" }).click();
    await expect(row(page, dup)).toHaveCount(1);

    await page.getByRole("button", { name: "New ingredient" }).click();
    await page.getByLabel("Name").fill(dup);
    await submitAndWait(page, "Create ingredient");
    await page.reload();
    await expect(row(page, dup)).toHaveCount(1);

    await deleteRow(page, dup);
  });
});

test.describe("Units", () => {
  const name = `${prefix} Unit ${runId}`;
  const renamed = `${prefix} Unit Renamed ${runId}`;

  test("creates, renames and deletes a unit", async ({ page }) => {
    await page.goto("/units");
    await page.getByRole("button", { name: "New unit" }).click();
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Abbreviation").fill(abbr);
    await page.getByRole("button", { name: "Create unit" }).click();
    await expect(row(page, name)).toHaveCount(1);
    await expect(row(page, name)).toContainText(abbr);

    await rename(page, name, renamed);
    await deleteRow(page, renamed);
  });

  test("a duplicate unit is rejected and not created twice", async ({ page }) => {
    const dup = `${prefix} Unit Dup ${runId}`;
    await page.goto("/units");
    await page.getByRole("button", { name: "New unit" }).click();
    await page.getByLabel("Name").fill(dup);
    await page.getByLabel("Abbreviation").fill(`${abbr}d`);
    await page.getByRole("button", { name: "Create unit" }).click();
    await expect(row(page, dup)).toHaveCount(1);

    await page.getByRole("button", { name: "New unit" }).click();
    await page.getByLabel("Name").fill(dup);
    await page.getByLabel("Abbreviation").fill(`${abbr}d`);
    await submitAndWait(page, "Create unit");
    await page.reload();
    await expect(row(page, dup)).toHaveCount(1);

    await deleteRow(page, dup);
  });
});

test.describe("Household tags", () => {
  test("a tag can be marked as household, not food", async ({ page }) => {
    const name = `${prefix} Household ${runId}`;
    await page.goto("/tags");
    await page.getByRole("button", { name: "New tag" }).click();
    await page.getByLabel("Name").fill(name);
    await page.getByRole("switch", { name: "Household (not food)" }).click();
    await submitAndWait(page, "Create tag");
    await expect(row(page, name)).toContainText("Household");

    await page.reload();
    await row(page, name).getByRole("button").first().click(); // pencil icon
    await expect(page.getByRole("switch", { name: "Household (not food)" })).toBeChecked();
    await page.getByRole("button", { name: "Cancel" }).click();
    await deleteRow(page, name);
  });
});

test.describe("Lists on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("ingredients can be searched and their switch is reachable", async ({ page }) => {
    await page.goto("/ingredients");
    await expect(page.getByRole("columnheader", { name: "Slug" })).toHaveCount(0);

    await page.getByRole("searchbox", { name: "Search ingredients" }).fill("farin");
    await expect(row(page, "farine")).toHaveCount(1);
    await expect(row(page, "chocolat")).toHaveCount(0);

    const toggle = page.getByRole("switch", { name: "Always have farine" });
    const box = (await toggle.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(390);

    await page.getByRole("searchbox", { name: "Search ingredients" }).fill("zzzz");
    await expect(page.getByText("Nothing matches.")).toBeVisible();
  });

  test("an item created while searching is shown", async ({ page }) => {
    const name = `${prefix} Created ${runId}`;
    await page.goto("/tags");
    await page.getByRole("searchbox", { name: "Search tags" }).fill("zzzz");
    await page.getByRole("button", { name: "New tag" }).click();
    await page.getByLabel("Name").fill(name);
    await submitAndWait(page, "Create tag");
    await expect(row(page, name)).toBeVisible();
    await deleteRow(page, name);
  });

  for (const [path, label] of [["/units", "Search units"], ["/tags", "Search tags"]]) {
    test(`${path} can be searched`, async ({ page }) => {
      await page.goto(path);
      await page.getByRole("searchbox", { name: label }).fill("zzzz");
      await expect(page.getByText("Nothing matches.")).toBeVisible();
    });
  }
});
