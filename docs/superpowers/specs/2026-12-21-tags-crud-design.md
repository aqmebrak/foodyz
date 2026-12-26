# Tags CRUD, remove Category — design

Approved 2026-12-21. Built on top of PR #20.

## Intent
Categories page is a leftover: no link to recipes since `20260309000000_remove_category_from_recipe`. Owner created a category expecting it in the recipe form. Keep one concept, Tags, and make it manageable.

## Goals / non-goals
- Goals: `/tags` page (list + recipe count, create, rename, delete); remove `Category` everywhere; keep existing category names as tags.
- Non-goals: merging tags, tag descriptions/images, changing recipe form or listing filter.
- Anti-goals: deleting a recipe or silently dropping a category name.

## Approaches
1. **Manage the existing `Tag` table (chosen).** Rename once, applies to all recipes.
2. String list per recipe + distinct query — rejected: rename = rewrite every recipe; table already exists.
3. Re-link Category to Recipe — rejected: two similar concepts.

## Design
- `/tags` replaces `/categories` in the admin nav (same mobile More sheet).
- Rename recomputes slug with `slugify()`; duplicate name/slug refused with a form error.
- Delete: confirm dialog shows usage count; removes `RecipeTag` rows then the tag, in one transaction.
- Listing filter unchanged (only tags used by recipes).
- Migration: copy `Category` (name, slug) into `Tag`, then drop `Category`. A name is skipped only if a tag already has it; if only the slug collides it gets a suffixed slug. Descriptions/images lost.
- Tag matching: exact name, else case/accent-insensitive name; a link per tag once.

## Constraints
- Deploys don't run migrations: owner deploys code first, then `prisma migrate deploy` on prod.
