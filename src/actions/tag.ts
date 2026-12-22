"use server";

import { revalidatePath } from "next/cache";

import { db } from "@/lib/db";
import { findTag } from "@/lib/tags";
import { slugify } from "@/lib/utils";
import { type TagFormValues, tagSchema } from "@/lib/validations/tag";

const DUPLICATE = "A tag with this name already exists.";

function revalidate() {
  revalidatePath("/tags");
  revalidatePath("/recipes");
}

export async function getTags() {
  return db.tag.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { recipes: true } } },
  });
}

export async function createTag(data: TagFormValues) {
  const parsed = tagSchema.safeParse(data);
  if (!parsed.success) return { error: "Invalid tag name." };
  const { name } = parsed.data;

  try {
    if (await findTag(name)) return { error: DUPLICATE };
    await db.tag.create({ data: { name, slug: slugify(name) } });
  } catch (e) {
    console.error(e);
    return { error: "Failed to create tag." };
  }

  revalidate();
}

export async function updateTag(id: string, data: TagFormValues) {
  const parsed = tagSchema.safeParse(data);
  if (!id || !parsed.success) return { error: "Invalid tag name." };
  const { name } = parsed.data;

  try {
    if (await findTag(name, id)) return { error: DUPLICATE };
    await db.tag.update({ where: { id }, data: { name, slug: slugify(name) } });
  } catch (e) {
    console.error(e);
    return { error: "Failed to update tag." };
  }

  revalidate();
}

export async function deleteTag(id: string) {
  if (!id) return { error: "Invalid tag." };

  try {
    await db.$transaction([
      db.recipeTag.deleteMany({ where: { tagId: id } }),
      db.tag.delete({ where: { id } }),
    ]);
  } catch (e) {
    console.error(e);
    return { error: "Failed to delete tag." };
  }

  revalidate();
}
