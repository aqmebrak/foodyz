import { beforeEach,describe, expect, it, vi } from "vitest";

import { createRecipe, deleteRecipe, getRecipeBySlug, updateRecipe } from "@/actions/recipe";

vi.mock("@/lib/db", () => ({
  db: {
    recipe: {
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    recipeTag: { deleteMany: vi.fn(), create: vi.fn() },
    tag: { findMany: vi.fn(), create: vi.fn() },
  },
}));

const { db } = await import("@/lib/db");
const { redirect } = await import("next/navigation");
const { revalidatePath } = await import("next/cache");

const validRecipe = {
  title: "Pasta Carbonara",
  slug: "pasta-carbonara",
  difficulty: "EASY" as const,
  prepTime: 10,
  cookTime: 20,
  servings: 4,
  instructions: "Cook pasta.\n\nMix eggs and cheese.",
  published: false,
  description: undefined,
  featuredImage: undefined,
  ingredients: [],
  tags: [],
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getRecipeBySlug", () => {
  it("finds drafts too — create/update redirect to the detail page of unpublished recipes", async () => {
    vi.mocked(db.recipe.findUnique).mockResolvedValueOnce(null);
    await getRecipeBySlug("my-draft");
    const where = vi.mocked(db.recipe.findUnique).mock.calls[0][0].where;
    expect(where).toEqual({ slug: "my-draft" });
  });
});

describe("createRecipe", () => {
  it("returns error on invalid input", async () => {
    const result = await createRecipe({
      ...validRecipe,
      title: "", // required — should fail
    });
    expect(result).toEqual({ error: expect.any(String) });
    expect(db.recipe.create).not.toHaveBeenCalled();
  });

  it("calls db.recipe.create on valid input", async () => {
    vi.mocked(db.recipe.create).mockResolvedValueOnce({} as never);
    await createRecipe(validRecipe);
    expect(db.recipe.create).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledWith("/recipes/pasta-carbonara?created=1");
  });

  it("returns error when db.recipe.create throws", async () => {
    vi.mocked(db.recipe.create).mockRejectedValueOnce(new Error("unique constraint"));
    const result = await createRecipe(validRecipe);
    expect(result).toEqual({ error: expect.any(String) });
  });
});

describe("updateRecipe", () => {
  it("returns error on invalid input", async () => {
    const result = await updateRecipe("id-1", { ...validRecipe, slug: "!!bad slug!!" });
    expect(result).toEqual({ error: expect.any(String) });
    expect(db.recipe.update).not.toHaveBeenCalled();
  });

  it("calls db.recipe.update on valid input", async () => {
    vi.mocked(db.recipe.update).mockResolvedValueOnce({} as never);
    await updateRecipe("id-1", validRecipe);
    expect(db.recipe.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "id-1" } })
    );
    expect(redirect).toHaveBeenCalledWith("/recipes/pasta-carbonara?saved=1");
  });

  it("revalidates the old slug path when the slug changes", async () => {
    vi.mocked(db.recipe.findUnique).mockResolvedValueOnce({ slug: "old-slug" } as never);
    vi.mocked(db.recipe.update).mockResolvedValueOnce({} as never);
    await updateRecipe("id-1", validRecipe);
    expect(revalidatePath).toHaveBeenCalledWith("/recipes/old-slug");
    expect(revalidatePath).toHaveBeenCalledWith("/recipes/pasta-carbonara");
  });

  it("returns error when db throws", async () => {
    vi.mocked(db.recipe.update).mockRejectedValueOnce(new Error("not found"));
    const result = await updateRecipe("id-1", validRecipe);
    expect(result).toEqual({ error: expect.any(String) });
  });
});

describe("deleteRecipe", () => {
  it("calls db.recipe.delete with the given id", async () => {
    vi.mocked(db.recipe.delete).mockResolvedValueOnce({} as never);
    await deleteRecipe("id-1");
    expect(db.recipe.delete).toHaveBeenCalledWith({ where: { id: "id-1" } });
  });

  it("returns error when db throws", async () => {
    vi.mocked(db.recipe.delete).mockRejectedValueOnce(new Error("foreign key"));
    const result = await deleteRecipe("id-1");
    expect(result).toEqual({ error: expect.any(String) });
  });
});

describe("recipe tags", () => {
  beforeEach(() => {
    vi.mocked(db.recipe.create).mockResolvedValue({ id: "r1" } as never);
    vi.mocked(db.tag.findMany).mockResolvedValue([{ id: "t1", name: "Sucré", slug: "sucre-tag", household: false }]);
    vi.mocked(db.tag.create).mockResolvedValue({ id: "t2" } as never);
  });

  it("reuses a tag whose stored slug differs from its name", async () => {
    await createRecipe({ ...validRecipe, tags: ["Sucré"] });
    expect(db.tag.create).not.toHaveBeenCalled();
    expect(db.recipeTag.create).toHaveBeenCalledWith({ data: { recipeId: "r1", tagId: "t1" } });
  });

  it("creates a missing tag on update", async () => {
    await updateRecipe("r1", { ...validRecipe, tags: ["Été"] });
    expect(db.tag.create).toHaveBeenCalledWith({ data: { name: "Été", slug: "ete" } });
    expect(db.recipeTag.create).toHaveBeenCalledWith({ data: { recipeId: "r1", tagId: "t2" } });
  });
});

describe("recipe tags that look alike", () => {
  const accented = { id: "a", name: "Sucré", slug: "sucre-tag", household: false };
  const plain = { id: "p", name: "Sucre", slug: "sucre", household: false };

  beforeEach(() => {
    vi.mocked(db.recipe.create).mockResolvedValue({ id: "r1" } as never);
  });

  it.each([[[accented, plain]], [[plain, accented]]])("prefers the exact name", async (rows) => {
    vi.mocked(db.tag.findMany).mockResolvedValue(rows);
    await createRecipe({ ...validRecipe, tags: ["Sucre"] });
    expect(db.recipeTag.create).toHaveBeenCalledWith({ data: { recipeId: "r1", tagId: "p" } });
  });

  it.each([
    ["create", () => createRecipe({ ...validRecipe, tags: ["Sucré", "sucre"] })],
    ["update", () => updateRecipe("r1", { ...validRecipe, tags: ["Sucré", "sucre"] })],
  ])("links a tag once when two names resolve to it (%s)", async (_, save) => {
    vi.mocked(db.tag.findMany).mockResolvedValue([accented]);
    await save();
    expect(db.recipeTag.create).toHaveBeenCalledTimes(1);
  });

  it("does not attach a differently named tag that only holds the slug", async () => {
    vi.mocked(db.tag.findMany).mockResolvedValue([{ id: "g", name: "Gâteaux", slug: "dessert", household: false }]);
    vi.mocked(db.tag.create).mockResolvedValue({ id: "new" } as never);
    await createRecipe({ ...validRecipe, tags: ["Dessert"] });
    expect(db.tag.create).toHaveBeenCalledWith({ data: { name: "Dessert", slug: "dessert-2" } });
    expect(db.recipeTag.create).toHaveBeenCalledWith({ data: { recipeId: "r1", tagId: "new" } });
  });
});
