# Food inventory — overview

Status: specs 1 and 2 **approved with changes and built** ([plan](../plans/2026-12-25-food-inventory.md)); specs 3, 4 and 5 are drafts.

## Intent
Know what food is at home, cook from it, rebuy what runs out, and see roughly how we eat.

## Specs and build order

| # | Spec | Delivers | Needs |
|---|---|---|---|
| 1 | [Inventory + barcode scan](2026-12-25-inventory-design.md) | Scan, date, list, use / throw away, Carrefour Drive invoice import | — |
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
- **`Delivery`** (new): an imported Carrefour Drive invoice, so that it can't be imported twice.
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
- **Migrations:** `prisma migrate deploy` runs every migration present on the branch. PR 21 isn't on `main`, so migrating from the inventory branch applies the inventory tables only. Once PR 21 is merged, a deploy from `main` also drops `Category`: back up first.
- Vercel does not run migrations. These are additive, so migrate production **before** merging each feature (the reverse of PR 21).
- **Previews share the production database.** An inventory preview would fail on missing tables, or write test food into real stock. Until production is migrated, recipe and inventory pages fail on previews.

## Owner's decisions (2026-12-25)
1. Fridge, freezer and cupboard: same screen, a location per pack.
2. Stock precision: the pack size from the product information. No ¾ / ½ / ¼ picker.
3. Carrefour: read the Drive invoices now, fill the cart later.
4. Nutrition for the household as a whole.
5. Dates are typed first; reading them from a photo maybe later.
6. Recipe matching: recipes in the database only, no AI, existing `Unit` rows. A recipe whose amounts can't be judged is still listed, from about 75% of its ingredients.

Nutrition can't come from Carrefour: the connector returns none, and its product pages refuse automated reads (403). Open Food Facts stays the source.
