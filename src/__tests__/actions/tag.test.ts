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
const sucre = { id: "s", name: "Sucré", slug: "sucre-tag" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(db.tag.findMany).mockResolvedValue([sucre]);
});

describe("createTag", () => {
  it("trims the name, slugifies it and revalidates", async () => {
    await createTag({ name: "  Crème  " });
    expect(db.tag.create).toHaveBeenCalledWith({ data: { name: "Crème", slug: "creme" } });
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
