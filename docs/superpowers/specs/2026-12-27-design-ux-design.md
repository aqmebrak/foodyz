# Design and UX refresh — design

Status: approved 2026-12-28, built the same day. Comes before inventory specs 3–5.
Visual rules: [DESIGN.md](../../../DESIGN.md). Product facts: [PRODUCT.md](../../../PRODUCT.md).
Mockups (direction A, sample data): [`2026-12-27-design-mockups/`](2026-12-27-design-mockups/), or the [canvas](https://claude.ai/artifact/QrekWuJiVvzvQhmpGjmC12) (rows B and C were rejected).

## Intent
Phone is for cooking, choosing a meal and fixing the inventory; desktop for entering recipes and managing flans. Each of those should be obvious and legible.

## Goals / non-goals
- Goals: new palette with real contrast; four-tab navigation; one recipe view; meal choice up front; fast date entry after an invoice import; usable admin lists; tablet layout that works.
- Non-goals: dark mode, French UI, shopping / nutrition / photo dates, changes to cook-mode behaviour.
- Anti-goals: losing a feature silently; marking food dated or safe without the owner saying so.

## Assessment (2026-12-27)
24/40 on Nielsen heuristics, single reviewer, Chromium emulation, dev data.
No horizontal page overflow at 320–1440px. Problems: two identical "+" on the flan map; "+" tab meaning "new recipe" everywhere; admin table columns clipped on phone, 147 ingredients without search; flan map squeezed at 820px; literal "(empty)" unit in the drawer; steps numbered twice; card/page contrast 1.08:1, input borders 1.18:1, faded text below 4.5:1.

## Approaches (visual)
1. **A, Market (chosen):** near-white, forest green, colour marks state.
2. B, Enamelware: cobalt header bands. Rejected.
3. C, Pantry: beetroot, shelves by location. Rejected.

## Design

### Tokens
Values in DESIGN.md. Existing CSS variable names are kept, values change; new: `control`, `basil-tint`, `caramel`, `caramel-tint`, `paprika-tint`. Fonts unchanged.

### Navigation
- Phone tabs: Recipes, Inventory, Flans, More. No centre "+".
- "New recipe" button in the Recipes header on every width. Recipes stays highlighted on `/recipes/new`.
- Sidebar: icon rail at 768–1023px, labelled from 1024px.
- "Manage flans" and "Flan shops" become one entry with two tabs; URLs `/flans` and `/flans/shops` unchanged.

### Recipes
- No side drawer: a row opens the recipe page on every width. Old `?recipe=<slug>` links redirect. "Share" (copy link) moves to the recipe page.
- Delete only on the edit page.
- No photo: the tile shows total time instead of the first letter.
- "Cook with what we have" panel above the list replaces the chip; names up to two ingredients to use within 3 days.
- Row status: "Ready to cook", "Check amounts", "Missing …".
- Empty result says why, with a link to unlinked packs.
- Tags can be marked **household (not food)**. Their recipes are left out of the default list and of "with what we have"; a tag chip or a search shows them.

### Inventory
- **Add dates**: one pack at a time, in walking order (fridge, freezer, cupboard). Date or +3 days / +1 week / +1 month, then "Save and next"; "No date on this pack" (remembered); "Skip" (asked again later).
- Below 1024px: banner opens `/inventory/dates`. From 1024px: panel beside the list (at 768px it left the list 160px).
- The pass never overwrites a pack that was dated elsewhere meanwhile.
- No undo here; a wrong date is fixed from the item sheet.

### Admin lists
Search on ingredients, units, tags. On phone, secondary values sit under the name. "Always have" switch gets a 44px target. Slug column removed.

### Flans
Panel 300px at 768–1023px, 360px from 1024px.

### PWA
Theme colours, icons and offline page follow the tokens. Portrait lock removed. Shortcuts: What can we cook, Inventory, New recipe.

### Accessibility
Text 4.5:1, control borders 3:1, touch targets 44px, 16px inputs on touch screens, larger cook-mode step text.

## Data
`Tag.household Boolean @default(false)`, `StockItem.noDate Boolean @default(false)`. Additive migration.
Deploys don't run migrations: migrate preprod, test the preview, migrate production, then merge.
After deploy the owner switches "household" on for the cleaning and cosmetic tags.

## Delivery
Five PRs, each shippable: bugs → tokens → navigation and lists → inventory and meal choice → flans and PWA.

## Open
Nothing. Phones: iPhone 13 Pro and iPhone 14 (iOS Safari, 390×844). Camera, install and safe areas still need a check on the real devices.
