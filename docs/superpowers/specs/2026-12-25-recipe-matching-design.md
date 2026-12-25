# Recipe matching — design

Status: approved with changes, built 2026-12-25. Needs [inventory](2026-12-25-inventory-design.md).

## Intent
Answer "what can we cook tonight with what we have?", favouring food about to expire.

## Goals / non-goals
- Goals: availability per recipe and per ingredient; filter "With what we have"; surface expiring food; deduct stock after cooking.
- Non-goals: AI-invented recipes, automatic substitutions, meal calendar.
- Anti-goals: claiming a recipe is cookable when the amount is unknown; deducting stock without confirmation.

## Approaches
1. Compare product names with ingredient names on the fly — rejected: "Lait demi-écrémé UHT" vs "lait" is guesswork on every page load.
2. **Chosen:** explicit `Product → Ingredient` link, set once per product.
3. Link products to individual recipes — rejected: repeated for every recipe and brand.

## Data
- `Ingredient.alwaysHave`: water, salt, pepper. Never missing, not counted.
- `CookEvent` with `lines`, a snapshot, because editing a recipe recreates its ingredient rows.
- `StockMovement.cookEventId`.
- No change to `Unit`: `lib/units.ts` converts the app's own unit names to g / mL / piece. `IngredientUnit` stays unused, so a piece is never converted to grams.

## Matching
Pure function `lib/recipe-availability.ts`, after scaling servings and summing repeated ingredients:

| Status | When |
|---|---|
| staple | `alwaysHave` |
| have | stock ≥ needed, same dimension |
| check | in stock, but the amounts can't be compared |
| short | comparable, stock < needed |
| missing | none in stock |

| Recipe | When |
|---|---|
| ready | everything "have" |
| check | everything there, some amounts to look at |
| almost | at least 75% of non-staple ingredients are "have" or "check" |
| (not listed) | below 75% |

- Stock past `USE_BY` does not count.
- Sort: ready, check, almost; then fewest missing, then the food that expires soonest.
- Computed at read time.

## Screens
- `/recipes`: "With what we have" chip (`?home=1`), with the reason on each row.
- Recipe page: a status per ingredient, following the servings.
- **Cooked it**: proposed deductions, earliest date first, all editable. Saved in one transaction, with undo.
- `/ingredients`: "Always have" switch. `/inventory`: "Not linked" filter.

## Tests
- Unit: every status, repeated ingredient, quantity 0, servings, 75% limit, deduction across two packs.
- E2E: add stock → recipe listed → cook → undo restores.

## Risk
Value depends on products being linked to ingredients.
