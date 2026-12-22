import { db } from "@/lib/db";
import { slugify } from "@/lib/utils";

/**
 * Tag matching `name`: exact name first, else ignoring case and accents. The stored slug is
 * not a match, since seeded or migrated rows can hold a slug unrelated to their name.
 * Tags are few.
 */
export async function findTag(name: string, excludeId?: string) {
  const slug = slugify(name);
  const tags = (await db.tag.findMany()).filter((t) => t.id !== excludeId);
  return tags.find((t) => t.name === name) ?? tags.find((t) => slugify(t.name) === slug);
}

/** `slugify(name)`, suffixed if another tag already holds it. */
export async function freeTagSlug(name: string, excludeId?: string) {
  const taken = new Set((await db.tag.findMany()).filter((t) => t.id !== excludeId).map((t) => t.slug));
  const base = slugify(name);
  let slug = base;
  for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
  return slug;
}
