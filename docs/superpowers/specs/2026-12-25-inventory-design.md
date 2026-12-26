# Inventory + barcode scan — design

Status: approved with changes, built 2026-12-25. Part of the [food inventory overview](2026-12-25-food-inventory-overview.md).

## Intent
Putting groceries away takes seconds per item, and one screen shows what we have and what expires soon.

## Goals / non-goals
- Goals: scan or type a barcode; pre-filled product; expiry date; fridge / freezer / cupboard; list sorted by urgency; use, throw away, adjust; items without barcode (vegetables, market); add a whole Carrefour Drive order from its invoice.
- Non-goals: offline scanning, push notifications, price tracking, receipts from other shops, per-user stock.
- Anti-goals: blocking an add because a lookup failed; losing consumption history (spec 4 needs it).

## Approaches
**Scanner**
1. Native `BarcodeDetector` only — rejected: not enabled on iOS Safari.
2. **Chosen:** [`zxing-wasm`](https://github.com/Sec-ant/zxing-wasm) (MIT, WebAssembly) on every browser, loaded only on the scan screen, its `.wasm` served by us. The camera needs no install; a photo of the barcode works too.
3. Photo upload decoded on the server — rejected: slow for a bag of 20 items.

**Product data**
1. **Chosen:** Open Food Facts from a server action, saved in `Product` on first scan. Later scans of the same barcode never leave our database.
2. From the browser — rejected: cannot set the identifying `User-Agent` they ask for.
3. Import the full dump — rejected: huge for one household.

**Stock**
1. A quantity per product — rejected: two milks with different dates cannot be represented.
2. **Chosen:** one row per pack plus a movement log.

## Data
See `prisma/schema.prisma`: `Product`, `StockItem`, `StockMovement`, `Delivery`, `CookEvent`.
- Unknown pack size: `packSize = null` and amounts are a share of one pack (1 = full). When the size is filled in later, stock and movements are multiplied by it.
- Once the size is known, `baseUnit` is locked.
- Nutrients are per 100 g / 100 mL; null = unknown, never 0.

## Flow
1. **Scan** (`/inventory/add`): rear camera; formats EAN-13, EAN-8, UPC-A, UPC-E. Checksum validated; UPC-A stored as EAN-13 with a leading 0.
2. **Resolve**: known product → straight to 4. Unknown → Open Food Facts → 3.
3. **Confirm product** (first time only): name, pack size, location, suggested ingredient (`lib/ingredient-match.ts`; linked by a tap).
4. **Date + count**: date input, +3 d / +1 wk / +1 mo shortcuts, "no date", number of packs. Save → back to scanning, with undo in the toast.

Not found, timeout (3 s) or rate limited: same form, empty, barcode kept. Manual add skips the scan. Store-printed codes (EAN-13 starting `02` or `20`–`29`, weighed items) are never looked up or saved as barcode: manual form.

## Invoice import (`/inventory/import`)
Built against six real Drive invoices; the fixture in the repository is invented.
- The PDF is read on the server with `unpdf` and never stored. `lib/carrefour-invoice.ts` works on text positions and is pure.
- **Delivered** quantity only: missing items are dropped, replacements (ordered 0) are kept. Bags and non-food sections are left out, and the latter listed.
- Food sold by weight ("0.228 kg à 26.90/kg") takes that weight. Fruit and vegetables delivered by 2 or more count as pieces ("Kiwi" × 4 = 4 kiwis).
- The article count printed on the invoice is compared with what was read; a difference shows a warning.
- Review before saving: untick, type dates, change location, size, ingredient. An ingredient is preselected only when the product name starts with it. No date is allowed.
- Invoices carry no pack size: up to 25 barcodes go to Open Food Facts per request (`/api/v2/search`), in the background. That search often answers 503, so it retries with growing pauses, and products saved without an answer can be completed later from `/inventory`.
- Saved in one transaction, once per invoice number, with undo.

## Screens
- `/inventory`: grouped Expired / Next 3 days / This week / Later / No date. Location filter, search. Past `USE_BY` reads "Do not eat"; past `BEST_BEFORE` reads "Check before eating".
- Item sheet: Used up · Threw away · Amount left · Edit details · Remove (added by mistake).
- Navigation: "Inventory" in `publicNav`; mobile tab bar becomes Recipes, Inventory, New, Flans, More.

## Code
- `actions/inventory.ts`, `actions/delivery.ts`; `lib/validations/inventory.ts`. Reads live in `lib/inventory.ts`, not in actions.
- Pure, unit-tested: `lib/barcode.ts` (checksum, normalise, store-printed), `lib/expiry.ts` (grouping, days left), `lib/open-food-facts.ts` (response → product, units kg/cl/L → base).
- Every stock change writes `StockItem` and `StockMovement` in one `db.$transaction`; `remaining` never goes below 0.
- "Today" is Europe/Paris, since the server runs in UTC.
- Every inventory action calls `auth()`: server actions can be posted through the app's public routes.
- Env: `OFF_CONTACT_EMAIL` for `User-Agent: Foodyz/1.0 (…)`. `images.openfoodfacts.org` in `next.config.ts`. Credit and licences (ODbL, photos CC BY-SA) on every inventory screen (`OffCredit`). At most 8 searches and 12 product reads per minute, under their limits of 10 and 15.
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

## Still to check by hand
Camera on a real iPhone, in Safari and as the **installed app**. The photo button is the fallback.
