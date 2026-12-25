# Shopping list + Carrefour Drive — design

Status: draft. Needs [inventory](2026-12-25-inventory-design.md) and [recipe matching](2026-12-25-recipe-matching-design.md).

## Intent
Turn "what we always buy" and "what these recipes need" into a Drive cart without retyping.

## Goals / non-goals
- Goals: one shared list; regulars proposed when low; add gaps from chosen recipes; send to Carrefour; bought items flow into inventory.
- Non-goals: price comparison, other shops, slot booking.
- Anti-goals: **paying or ordering automatically**; storing Carrefour credentials; the list being useless when Carrefour is unavailable.

## What the Carrefour connector does (tested 2026-12-25, search only)
Official, offered for Claude, address `https://claude.mcp.carrefour.fr/v1.2/mcp`.
- **Works without signing in**: finding Drive stores and searching products. Results give label, `gtin` (barcode), packaging and price.
- **Searching a barcode works**: `3017620422003` returned exactly the matching 400 g Nutella. So a product scanned at home can be found again precisely.
- `add_to_cart` takes `{gtin, quantity}`, up to 100 products, and is documented to return a link to the cart on carrefour.fr. **Not tested**: it writes a cart.
- `get_user_info` reports signed out; signing in is what adds purchase history to searches.
- No tool pays or books a slot.
- `search_multiple_products` shows a list that **copies itself into the cart**. `search_products` does not.
- Loose vegetables have shop codes (`3000000041185` for 400 g of onions) that will not match anything we scan.
- Milk came back as packs of 6. The brick scanned at home may carry another barcode than the pack.

Not known: whether Carrefour allows clients other than Claude (their documentation page refused automated access; open [it](https://www.carrefour.fr/services/claude) in a browser).

## Approaches
1. **Chosen for v1 — Claude fills the cart.** The app builds the list; "Copy for Claude" produces a ready prompt; the owner pastes it in Claude with the Carrefour connector on, reviews, and checks out on carrefour.fr. Uses the connector as published; nothing to maintain.
2. **Possible v2 — app calls the connector directly.** One tap, no pasting. Technically plausible: store and product search answered without sign-in. But the service is offered for Claude and could change or block us. Only after the check below.
3. App calls the Claude API, which uses the connector — rejected for now: same permission question as 2, plus a cost per cart.
4. Unofficial Carrefour servers ([example](https://github.com/maximeallanic/CarrefourDriveMCP)) — rejected: they hold a logged-in session, disguise an automated browser to pass Cloudflare, and some can charge a real payment.

## Check before v2
1. Does Carrefour permit a personal app? Read the connector documentation, ask support if silent. **No clear yes → stay on v1.**
2. Can it be called without Claude, and from Vercel?
3. Does the returned cart link open the filled cart in the owner's account? Test with one item, with the owner's go-ahead; v1 needs this answer too.

All yes → write a v2 spec. v1 stays as fallback.

## Data
- `Product.isRegular Boolean @default(false)`, `Product.restockBelow Float?` (base unit; null = when none left), `Product.buyPacks Int @default(1)`.
- `Product.carrefourGtin String?`: what to order when it differs from the scanned barcode (pack of 6, loose vegetables). Typed or pasted by the owner after a first order; empty = use `barcode`.
- `ShoppingItem { id, label, productId?, ingredientId?, packs Int, neededAmount Float?, neededUnit BaseUnit?, sources ShoppingSource[], checkedAt?, createdAt }`, `enum ShoppingSource { REGULAR RECIPE MANUAL }`.
- One open list. "Finish shopping" deletes checked rows; the stock log is the history.

## Behaviour
- **Regulars**: a panel proposes regulars below threshold. One tap adds all; nothing is added silently.
- **From recipes**: pick recipes and servings. Needs are summed across recipes **before** subtracting stock, so two recipes cannot both claim the same butter. SHORT adds the gap, MISSING the full need, UNSURE is listed unticked.
- Same product or ingredient merges into one row. Packs = gap ÷ pack size of the usual product (latest bought for that ingredient), rounded up; unknown size → 1.
- **Copy for Claude**: French text with product name, brand, size, order barcode if known, packs. Instructs: use the owner's usual Drive store, search by barcode first and by name otherwise, show the matches and substitutions **before** adding, never pay. Also "Share" as plain text for a normal shop.
- **Put away**: checked items open the date + count step from spec 1, pre-filled. Nothing enters stock before this confirmation.

## Code
- `/shopping` page in `publicNav` (mobile: More sheet, plus a link from Inventory). `actions/shopping.ts`.
- Pure, unit-tested: `lib/shopping.ts` (sum, subtract, merge, packs), `lib/carrefour-prompt.ts`.

## Tests
- Unit: two recipes sharing an ingredient, rounding up, merging, unknown pack size, prompt always contains the no-payment instruction.
- E2E: recipe gap → list → check → put away → visible in inventory.
