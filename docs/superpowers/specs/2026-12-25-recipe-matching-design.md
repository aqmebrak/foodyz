# Recipe matching — design

Status: draft. Needs [inventory](2026-12-25-inventory-design.md).

## Intent
Answer "what can we cook tonight with what we have?", favouring food about to expire.

## Goals / non-goals
- Goals: availability per recipe and per ingredient; filter "Can cook now" / "Missing 1–2"; surface expiring food; deduct stock after cooking.
- Non-goals: AI-invented recipes, automatic substitutions, meal calendar.
- Anti-goals: claiming a recipe is cookable when the amount is unknown; deducting stock without confirmation.

## Approaches
1. Compare product names with ingredient names on the fly — rejected: "Lait demi-écrémé UHT" vs "lait" is guesswork on every page load.
2. **Chosen:** explicit `Product → Ingredient` link, set once per product.
3. Link products to individual recipes — rejected: repeated for every recipe and brand.

## Data
- `Ingredient.alwaysHave Boolean @default(false)`: water, salt, pepper. Never missing.
- `Ingredient.parentId String?` (self relation, one level): "lait entier" is a "lait". A recipe asking for the parent accepts its children, not the reverse.
- `Unit.baseUnit BaseUnit?` + `Unit.toBase Float?`: g 1, kg 1000, mL 1, cL 10, L 1000, cas 15 mL, cac 5 mL, pièce 1. Null = not convertible (pincée, bol). The migration fills units by known abbreviation.
- `IngredientUnit` (exists, unused): reuse for ingredient-specific weights. `conversionFactor` = **grams** for 1 unit: 1 pièce of oignon = 110, 1 mL of huile = 0.92. Existing rows, if any, must be checked: the column defaults to 1.
- `CookEvent { id, recipeId? (SetNull), recipeTitle, servings, cookedAt, countsAsMeal, lines Json }`. `lines` is a snapshot (ingredientId, name, grams or null) because editing a recipe recreates its ingredient rows.
- `StockMovement.cookEventId String?`.

## Matching
Pure function `lib/recipe-availability.ts`. Per recipe row, after scaling servings and summing repeated ingredients:

| Status | When |
|---|---|
| `STAPLE` | `alwaysHave` |
| `HAVE` | stock ≥ needed, same dimension after conversion |
| `SHORT` | comparable, stock < needed (gives the gap) |
| `UNSURE` | in stock, but quantity is 0 or not convertible |
| `MISSING` | no unfinished stock |

- Conversion: same `BaseUnit` directly; otherwise through grams with `IngredientUnit`; otherwise `UNSURE`.
- Recipe: **Can cook** = only STAPLE / HAVE / UNSURE, with "check amounts" if any UNSURE. **Almost** = 1–2 SHORT or MISSING.
- Stock past `USE_BY` does not count. Past `BEST_BEFORE` counts, flagged.
- Sort: uses food expiring within 3 days, then fewest missing, then title.
- Computed at read time: two queries, no cached table. Fine for hundreds of recipes.

## Screens
- `/recipes`: `avail=now|almost` in `recipe-filters.ts`, plus a badge per card.
- Recipe page: icon and text per ingredient, following the servings stepper. "Add missing to shopping list" arrives with spec 3.
- `/inventory`: "Cook with this" on expiring items.
- **Cooked it** (recipe page and end of cook mode): sheet with proposed deductions, earliest date first, all editable. UNSURE rows ask for the level left. "Count as a meal" toggle, remembered per recipe: the collection also holds cleaning and cosmetic recipes. Saves the event and movements in one transaction, with undo.
- `/ingredients`: always-have toggle, parent, weight per piece. "Products to link" list for unlinked products.

## Tests
- Unit: every status, conversions, parent/child, repeated ingredient, quantity 0, servings scaling, expired stock, deduction across two packs.
- E2E: add stock → recipe turns "Can cook" → cook → stock drops → undo restores.

## Risk
Value depends on links and piece weights. Ship a short list of common weights in the seed, and ask only when a recipe needs one.
