# Food inventory + recipe matching — plan

> **For agentic workers:** steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** know what food is at home (scan, type or import a Carrefour Drive invoice) and list the recipes it covers.

**Architecture:** pure libs (barcode, expiry, units, invoice, availability) under server actions that call `auth()`, validate with Zod and write stock + movement in one transaction.

**Tech Stack:** Next.js 16, Prisma 6, `zxing-wasm`, `unpdf`, Open Food Facts.

**Spec:** [inventory](../specs/2026-12-25-inventory-design.md), [recipe matching](../specs/2026-12-25-recipe-matching-design.md)

## Global Constraints
- Additive migration only; no `Unit` / `IngredientUnit` change.
- No real invoice, name or address in the repository.
- Unknown is null, never 0. Unknown amounts say "check", never "ready".

## Review Focus
- `lib/carrefour-invoice.ts` label and quantity reading; `setPackSize` conversion; `changeRemaining` concurrency guard; undo paths.

## Tasks
- [x] 1. Schema + migration `food_inventory`
- [x] 2. Pure libs + unit tests
- [x] 3. Open Food Facts client (single + batch)
- [x] 4. Inventory actions and screens
- [x] 5. Availability on `/recipes` and the recipe page, "Cooked it"
- [x] 6. Carrefour Drive invoice import
- [x] 7. E2E with a stubbed Open Food Facts
- [ ] 8. Migrate preprod and test the preview, migrate production, **then** merge
- [ ] 9. Switch "Always have" on for eau, sel, poivre in production
- [ ] 10. Try the camera on an iPhone, Safari and installed app
- [ ] 11. Row in `Plan.md` on merge
