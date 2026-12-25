# Inventory + barcode scan — design

Status: draft. Part of the [food inventory overview](2026-12-25-food-inventory-overview.md).

## Intent
Putting groceries away takes seconds per item, and one screen shows what we have and what expires soon.

## Goals / non-goals
- Goals: scan or type a barcode; pre-filled product; expiry date; fridge / freezer / cupboard; list sorted by urgency; use, throw away, adjust; items without barcode (vegetables, market).
- Non-goals: offline scanning, push notifications, price tracking, receipt import, per-user stock.
- Anti-goals: blocking an add because a lookup failed; losing consumption history (spec 4 needs it).

## Approaches
**Scanner**
1. Native `BarcodeDetector` only — rejected: not enabled on iOS Safari.
2. **Chosen:** [`barcode-detector`](https://github.com/Sec-ant/barcode-detector) ponyfill (MIT, WebAssembly) on every browser. One new dependency, loaded only on the scan screen. It fetches its `.wasm` from a CDN by default: self-host it.
3. Photo upload decoded on the server — rejected: slow for a bag of 20 items.

**Product data**
1. **Chosen:** Open Food Facts from a server action, saved in `Product` on first scan. Later scans of the same barcode never leave our database.
2. From the browser — rejected: cannot set the identifying `User-Agent` they ask for.
3. Import the full dump — rejected: huge for one household.

**Stock**
1. A quantity per product — rejected: two milks with different dates cannot be represented.
2. **Chosen:** one row per pack plus a movement log.

## Data
```prisma
enum BaseUnit        { GRAM MILLILITRE PIECE }
enum StorageLocation { FRIDGE FREEZER CUPBOARD }
enum DateKind        { USE_BY BEST_BEFORE }   // DLC / DDM
enum MovementReason  { ADDED CONSUMED DISCARDED ADJUSTED }

model Product {
  id              String    @id @default(cuid())
  barcode         String?   @unique  // normalised; null = no barcode
  name            String
  brand           String?
  imageUrl        String?
  packSize        Float?              // in baseUnit; null = unknown
  baseUnit        BaseUnit  @default(PIECE)
  ingredientId    String?             // onDelete: SetNull
  defaultLocation StorageLocation @default(CUPBOARD)
  // per 100 g / 100 mL; null = unknown, never 0
  energyKcal Float?  protein Float?  carbs Float?  sugars Float?
  fat Float?  saturatedFat Float?  fibre Float?  salt Float?
  fetchedAt       DateTime?           // last Open Food Facts read
  createdAt / updatedAt
}

model StockItem {
  id, productId
  location   StorageLocation
  initial    Float                    // in product.baseUnit
  remaining  Float
  expiresAt  DateTime? @db.Date
  dateKind   DateKind?
  openedAt   DateTime?
  finishedAt DateTime?                // set when remaining hits 0
  createdAt / updatedAt
  @@index([finishedAt, expiresAt])
}

model StockMovement {
  id, stockItemId
  delta Float                         // negative when used
  reason MovementReason
  at    DateTime @default(now())
  @@index([at])
}
```
(Shorthand; the plan writes valid Prisma.) Unknown pack size: `baseUnit = PIECE`, `initial = 1`. Once a product has stock, `baseUnit` is locked. Deleting a product with stock history is refused.

## Flow
1. **Scan** (`/inventory/scan`): rear camera; formats EAN-13, EAN-8, UPC-A, UPC-E. Checksum validated; UPC-A stored as EAN-13 with a leading 0.
2. **Resolve**: known product → straight to 4. Unknown → Open Food Facts → 3.
3. **Confirm product** (first time only): name, pack size, location, suggested ingredient (reuse `normalizeStr` matching from `parse-ingredients.ts`; never linked without a tap).
4. **Date + count**: date input, +3 d / +1 wk / +1 mo shortcuts, "no date", number of packs. Save → back to scanning, with undo in the toast.

Not found, timeout (3 s) or rate limited: same form, empty, barcode kept. Manual add skips the scan. Store-printed codes (EAN-13 starting `02` or `20`–`29`, weighed items) are never looked up or saved as barcode: manual form.

## Screens
- `/inventory`: grouped Expired / Next 3 days / This week / Later / No date. Location filter, search. Past `USE_BY` reads "Do not eat"; past `BEST_BEFORE` reads "Check before eating".
- Item sheet: Used all · Used some (¾, ½, ¼ left, or exact) · Threw away · Edit · Move. Moving to the freezer prompts for a new date.
- Navigation: "Inventory" in `publicNav`; mobile tab bar becomes Recipes, Inventory, New, Flans, More.

## Code
- `actions/inventory.ts`, `actions/product.ts`; `lib/validations/inventory.ts`.
- Pure, unit-tested: `lib/barcode.ts` (checksum, normalise, store-printed), `lib/expiry.ts` (grouping, days left), `lib/open-food-facts.ts` (response → product, units kg/cl/L → base).
- Every stock change writes `StockItem` and `StockMovement` in one `db.$transaction`; `remaining` never goes below 0.
- "Today" is Europe/Paris, since the server runs in UTC.
- Lookup action calls `auth()`: it triggers outside traffic, and server actions can be posted through the app's public routes.
- Env: `OFF_CONTACT_EMAIL` for `User-Agent: Foodyz/1.0 (…)`. `images.openfoodfacts.org` in `next.config.ts`. "Data: Open Food Facts" credit on product screens.
- `sw.js` does not cache `/inventory`: stale stock misleads.

## Open Food Facts, as tested 2026-12-25
Five products from a Carrefour search looked up through `GET /api/v3/product/{barcode}`:
- All five found. Four had full nutrition; red onions had only a name and a photo. An unknown code gives 404 with `result.id = product_not_found`.
- `/api/v3/` returns flat `nutriments` (`proteins_100g`, `saturated-fat_100g`, `fiber_100g`…), while `/api/v3.6/` returns the documented nested `nutrition.aggregated_set.nutrients`. Use the pinned `/api/v3.6/` path.
- `product_quantity` is the **whole pack**: 6000 ml for 6 × 1 L of milk. When `quantity` looks like `6x1L`, offer to save it as 6 packs of 1 L.
- Absent nutrient = null: the milk has no fibre value.
- `nutriments_estimated.lactose_100g` exists on some products (4.66 on one milk). Store it as `Product.lactose Float?` for spec 4.
- Names are crowd-sourced ("Ognion rouge"), hence the editable confirm step.

## Tests
- Unit: pure libs above, actions with mocked `db`, saved Open Food Facts responses (complete, no nutrition, not found).
- E2E: manual add, typed barcode with lookup stubbed, partial use, throw away, two packs with different dates. Camera decoding: a unit test on a barcode image.

## Check first in the plan
- Camera on a real iPhone, both in Safari and as the **installed app**. If the installed app fails: photo capture input decoded on the device.
- Share of our own groceries found, on about 20 items.
