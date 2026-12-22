import { db } from "@/lib/db";
import { slugify } from "@/lib/utils";

/**
 * Tag matching `name`, ignoring case and accents. Stored slugs do not always equal
 * `slugify(name)` (seeded or migrated rows), so both are compared. Tags are few.
 */
export async function findTag(name: string, excludeId?: string) {
  const slug = slugify(name);
  const tags = await db.tag.findMany();
  return tags.find(
    (t) => t.id !== excludeId && (t.name === name || t.slug === slug || slugify(t.name) === slug),
  );
}
