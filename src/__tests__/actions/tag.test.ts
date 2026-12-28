import { beforeEach, describe, expect, it, vi } from "vitest";

import { createTag, deleteTag, updateTag } from "@/actions/tag";

vi.mock("@/lib/db", () => ({
  db: {
    tag: { findMany: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    recipeTag: { deleteMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

const { db } = await import("@/lib/db");
const { revalidatePath } = await import("next/cache");

const duplicate = { error: "A tag with this name already exists." };
const sucre = { id: "s", name: "Sucré", slug: "sucre-tag", household: false };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(db.tag.findMany).mockResolvedValue([sucre]);
});

describe("createTag", () => {
  it("trims the name, slugifies it and revalidates", async () => {
    await createTag({ name: "  Crème  " });
    expect(db.tag.create).toHaveBeenCalledWith({ data: { name: "Crème", slug: "creme", household: false } });
    expect(revalidatePath).toHaveBeenCalledWith("/tags");
    expect(revalidatePath).toHaveBeenCalledWith("/recipes");
  });

  it.each(["!!!", "  ", "x".repeat(51)])("rejects the name %j", async (name) => {
    expect(await createTag({ name })).toEqual({ error: expect.any(String) });
    expect(db.tag.create).not.toHaveBeenCalled();
  });

  it.each(["Sucré", "sucre", "SUCRÉ"])("rejects %j as a duplicate of Sucré", async (name) => {
    expect(await createTag({ name })).toEqual(duplicate);
    expect(db.tag.create).not.toHaveBeenCalled();
  });
});

describe("slug held by a differently named tag", () => {
  beforeEach(() => {
    vi.mocked(db.tag.findMany).mockResolvedValue([
      { id: "g", name: "Gâteaux", slug: "dessert", household: false },
      { id: "h", name: "Autre", slug: "dessert-2", household: false },
    ]);
  });

  it("creates the tag with the next free slug", async () => {
    expect(await createTag({ name: "Dessert" })).toBeUndefined();
    expect(db.tag.create).toHaveBeenCalledWith({ data: { name: "Dessert", slug: "dessert-3", household: false } });
  });

  it("renames with the next free slug", async () => {
    expect(await updateTag("x", { name: "Dessert" })).toBeUndefined();
    expect(db.tag.update).toHaveBeenCalledWith({ where: { id: "x" }, data: { name: "Dessert", slug: "dessert-3" } });
  });
});

describe("updateTag", () => {
  it("renames and recomputes the slug, ignoring the tag itself", async () => {
    expect(await updateTag("s", { name: "Sucrée" })).toBeUndefined();
    expect(db.tag.update).toHaveBeenCalledWith({ where: { id: "s" }, data: { name: "Sucrée", slug: "sucree" } });
  });

  it("rejects the name of another tag", async () => {
    expect(await updateTag("other", { name: "sucré" })).toEqual(duplicate);
    expect(db.tag.update).not.toHaveBeenCalled();
  });
});

describe("household flag", () => {
  it("is stored when a new tag is marked", async () => {
    await createTag({ name: "Ménage", household: true });
    expect(db.tag.create).toHaveBeenCalledWith({ data: { name: "Ménage", slug: "menage", household: true } });
  });

  it("is left alone by a rename that doesn't mention it", async () => {
    await updateTag("s", { name: "Sucrée" });
    expect(vi.mocked(db.tag.update).mock.calls[0][0].data).not.toHaveProperty("household");
  });

  it("can be switched on and off", async () => {
    await updateTag("s", { name: "Sucré", household: true });
    await updateTag("s", { name: "Sucré", household: false });
    expect(vi.mocked(db.tag.update).mock.calls.map((c) => c[0].data.household)).toEqual([true, false]);
  });
});

describe("deleteTag", () => {
  it("removes the recipe links and the tag in one transaction", async () => {
    await deleteTag("s");
    expect(db.recipeTag.deleteMany).toHaveBeenCalledWith({ where: { tagId: "s" } });
    expect(db.tag.delete).toHaveBeenCalledWith({ where: { id: "s" } });
    expect(db.$transaction).toHaveBeenCalledTimes(1);
  });

  it("rejects an empty id", async () => {
    expect(await deleteTag("")).toEqual({ error: expect.any(String) });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
