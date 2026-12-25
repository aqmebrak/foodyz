"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { type IngredientFormValues,ingredientSchema } from "@/lib/validations/category";

export async function getIngredients() {
  return db.ingredient.findMany({
    orderBy: { name: "asc" },
    include: {
      recipes: {
        include: { recipe: { select: { id: true, title: true, slug: true } } },
      },
    },
  });
}

export async function createIngredient(data: IngredientFormValues) {
  const parsed = ingredientSchema.safeParse(data);
  if (!parsed.success) {
    return { error: "Invalid form data." };
  }

  try {
    const created = await db.ingredient.create({ data: parsed.data });
    revalidatePath("/ingredients");
    return { ingredient: { id: created.id, name: created.name } };
  } catch (e) {
    console.error(e);
    return { error: "Failed to create ingredient. The slug may already exist." };
  }
}

export async function updateIngredient(id: string, data: IngredientFormValues) {
  const parsed = ingredientSchema.safeParse(data);
  if (!parsed.success) {
    return { error: "Invalid form data." };
  }

  try {
    await db.ingredient.update({ where: { id }, data: parsed.data });
  } catch (e) {
    console.error(e);
    return { error: "Failed to update ingredient. The slug may already be taken." };
  }

  revalidatePath("/ingredients");
}

export async function deleteIngredient(id: string) {
  try {
    await db.ingredient.delete({ where: { id } });
  } catch (e) {
    console.error(e);
    return { error: "Failed to delete ingredient. It may be in use by recipes." };
  }

  revalidatePath("/ingredients");
}

/** "Always at home" ingredients (water, salt...) never count as missing in a recipe. */
export async function setAlwaysHave(id: string, alwaysHave: boolean) {
  if (typeof id !== "string" || !id || typeof alwaysHave !== "boolean") {
    return { error: "Invalid data." };
  }
  try {
    await db.ingredient.update({ where: { id }, data: { alwaysHave } });
  } catch (e) {
    console.error(e);
    return { error: "Failed to update ingredient." };
  }

  revalidatePath("/ingredients");
  revalidatePath("/recipes");
  revalidatePath("/recipes/[slug]", "page");
}
