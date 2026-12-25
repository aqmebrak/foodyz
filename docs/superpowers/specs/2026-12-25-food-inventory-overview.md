# Food inventory — overview

Status: **draft, awaiting owner review.** Specs only, no code. Each spec gets its own plan in `docs/superpowers/plans/` once approved.

## Intent
Know what food is at home, cook from it, rebuy what runs out, and see roughly how we eat.

## Specs and build order

| # | Spec | Delivers | Needs |
|---|---|---|---|
| 1 | [Inventory + barcode scan](2026-12-25-inventory-design.md) | Scan, date, list, use / throw away | — |
| 2 | [Recipe matching](2026-12-25-recipe-matching-design.md) | "Can cook now", missing items, "Cooked it" deducts stock | 1 |
| 3 | [Shopping list + Carrefour Drive](2026-12-25-shopping-carrefour-design.md) | Regulars + recipe gaps → list → Drive cart | 1, 2 |
| 4 | [Nutrition estimate](2026-12-25-nutrition-design.md) | Protein, sugar, fibre, salt, saturated fat vs French references | 1, 2 |
| 5 | [Expiry date from photo](2026-12-25-expiry-photo-design.md) | Photo pre-fills the date | 1 |

3, 4 and 5 are independent of each other. Spec 1 records every use from day one, so 4 has history when it ships.

## Shared model
- **`Ingredient`** (exists): generic, what recipes ask for ("lait").
- **`Product`** (new): what is bought ("Lait demi-écrémé 1 L", barcode). Points to at most one `Ingredient`. This link joins inventory, recipes, shopping and nutrition.
- **`StockItem`** (new): one physical pack at home, with location, date and amount left.
- **`StockMovement`** (new): dated log of every change to a pack.
- **`CookEvent`** (new, spec 2): a recipe cooked on a date.
- **`ShoppingItem`** (new, spec 3).

One shared household, no per-user stock: the app already shares recipes between all accounts.

## Facts that shaped the design (checked 2026-12-25)
- A retail barcode (EAN) identifies the product, **not** its expiry date. The date is always a second step.
- iOS Safari does not enable the native `BarcodeDetector` API ([caniuse](https://caniuse.com/mdn-api_barcodedetector)), so scanning needs a bundled decoder.
- Open Food Facts: free, 15 product reads/min/IP, v3 recommended, attribution required ([docs](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/)).
- Carrefour's official connector for Claude was tested: product search returns barcodes, and searching a barcode finds the exact product, without sign-in. Checkout stays on carrefour.fr ([listing](https://claude.com/marketplace/connectors/carrefour)). It is offered for Claude; nothing found says other apps may call it.
- Recipe data is loose: in `data.json` the most common unit is "none" (137 rows, against 136 in grams), and quantity can be 0. Matching must work without exact quantities.

## Rollout constraints (all specs)
- **PR 21** (tags, drops `Category`) is on hold and owned elsewhere. Nothing here uses `Category`. Overlaps: `schema.prisma`, `nav-items.ts`, `seed.ts`, and `lib/validations/category.ts`, which it renames to `lookups.ts`. Put new schemas in new files.
- **Migration trap:** `prisma migrate deploy` runs *every* pending migration. Once PR 21 is merged, the first production migrate for inventory also drops `Category`. Do PR 21's backup and migration first.
- Vercel does not run migrations. These are additive, so migrate production **before** merging each feature (the reverse of PR 21).
- **Previews share the production database.** An inventory preview would fail on missing tables, or write test food into real stock. Give previews their own database before spec 1 is built.

## Decisions for the owner (default applies unless changed)
1. Cupboard included? **Yes**, plus freezer: same screen, a location per pack.
2. How precise is stock? **Rough**: full, ¾, half, ¼ or exact amount. No weighing.
3. Carrefour in v1? **Claude fills the cart** from the app's list; a button inside the app only if spec 3's check passes.
4. Nutrition for whom? **The household as a whole**, no body weight or per-person diary.
5. Photo date reading sends the photo to a paid AI service. **Built last**, and only if typing dates proves annoying.
