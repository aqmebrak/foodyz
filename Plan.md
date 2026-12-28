# Foodyz — Plan

Status as of 2026-12-21, verified against the code on `main`. Finished phases are kept as one-liners;
history lives in git.

**Going forward, new work is planned with the Superpowers workflow, not in this file:**
brainstorm → spec in `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md` → plan in
`docs/superpowers/plans/YYYY-MM-DD-<topic>.md` (checkbox tasks) → implement on a `feat/…` / `fix/…` branch → PR.
This file only keeps the history table and the small open-items list below.

---

## Done

| Phase | Summary |
|---|---|
| 1 Scaffolding | Next.js 16 App Router, TS strict, Tailwind v4, shadcn/ui, Zod. |
| 2 Database | Prisma 6 + Postgres. Models: Recipe, Ingredient, Unit, Tag (+ junctions), RecipeImage, User, PastryLocation, Flan. |
| 3 Auth | Auth.js v5, split Edge/Node config, `src/proxy.ts` protects **every** route except `/login` and `/api/auth/*`, login rate limit (10 / 15 min / IP, in-memory). |
| 4 App shell | `(admin)` route group = shell only (sidebar md+, bottom tab bar on mobile). No `/admin` URL prefix. |
| 5–6 Recipes | Browse list, detail page `/recipes/[slug]` (+ cook mode), CRUD via Server Actions, dedicated `/recipes/[slug]/edit` route, Blob image upload, client-side image compression. |
| 7 Lookups | Ingredients, units CRUD (categories later removed, see 27). |
| 8 UX polish | `loading` / `error` / `not-found` states, empty states. |
| 9 Deployment | Vercel (not verifiable from the repo). |
| 10 Hardening | `robots.ts` disallows all; `sitemap.ts` is intentionally empty (private app). |
| 11 UX | Sticky mobile Ingredients / Steps tab switcher; admin filters (tag, difficulty, status, times, servings). |
| 12 Features | Diacritic-insensitive search (`normalizeStr`), ingredient combobox with inline create. |
| 13 Cooking mode | Ingredient + step tick-off persisted in localStorage (`recipe-progress-<slug>`), servings scaling. |
| 14–15 Ergonomics | "Edit recipe" / "View on site" links, "Used in" links, ingredient reorder, hidden zero quantities, usage-sorted ingredient list. |
| 16 Tags | Recipes organised by tags; tag creation in the form; tag filter. |
| 17–18 Mobile / dark mode | Mobile layouts, share URL. Dark mode later removed in Phase 21. |
| 19 FlanFan | `/flan` Leaflet map + filters, `/flans` CRUD for flans and pastry locations. |
| 20 DB isolation | Docker dev DB `:5433` + disposable test DB `:5434`; `.env` points at dev, prod URL only in Vercel and gitignored `.env.production.local`; `.env.test` force-loaded by Playwright outside CI; `prisma/guard.ts` makes seed and Playwright refuse non-local hosts; seed adds 9 flans / 7 Lyon locations and tags every recipe. Scripts: `db:up/down/setup/test:setup/test:reset`. |
| 21 Sage design | Sage-mist page `#EDF1E8`, paper cards `#F7F9F3` (no pure white), sage-basil primary `#3D6B50`, light leaf sidebar, sage-tinted gray overrides, contrast ≥ AA. **Dark mode removed — single light theme** (`dark:` variant neutralised). PR #15. |
| 22 Map pins + e2e | `parseGoogleMapsUrl` prefers the `!3d!4d` place pin over the `@` camera centre (fixes shops drawn in the river); short Maps links expanded on save (`lib/maps-url.ts`, allowlisted hosts); `slugify` strips accents properly; `/flan` revalidated on location create/delete; id validation on deletes; lookup forms now show server errors; e2e grew from 20 to 63 tests (auth, recipe delete, cook mode, lookups, full create/edit, flan quick-log + marker position); flan delete test race fixed. |
| 23 Shop editing + sidebar | `/flans/shops` (under Flans, in the Admin submenu): every shop with its flans (tried / not tried, read-only) and editable **name** + Maps URL via `updatePastryLocation` (live position preview, warning when no position found). Short links (`maps.app.goo.gl`) are expanded on save by following only the short-link hop(s) (the first redirect already holds the `!3d!4d` pin; fetching the full URL only bounces through `consent.google.com`), keeping the last good URL on any failure. Desktop sidebar split into everyday items + collapsible "Admin" submenu pinned at the bottom (shared `nav-items.ts` with the mobile More sheet). |
| 24 Public flan map | Unauthenticated read-only `/lyon-flans` (noindex) fed by `lib/public-flans.ts`, `FlanPageClient readOnly`; proxy exempts only that exact path. Spec/plan: `docs/superpowers/{specs,plans}/2026-11-15-public-flan-map*`. PR #18. |
| 25 PWA | Richer manifest, hand-written `public/sw.js` (shell precache + network-first cache of recent recipes / `/flan`), `offline.html`, install prompt in `MoreSheet`, caches cleared on sign-out. Spec/plan: `docs/superpowers/{specs,plans}/2026-11-15-pwa*`. PR #19. |
| 26 Cleanup | Fixed the `IngredientCombobox` set-state-in-effect lint error (autoOpen now seeds initial state); recipe delete from the list shows a toast; tags on the recipe detail page link to `/recipes?tag=…`. |
| 27 Tags | `/tags` CRUD replaces the unused `/categories`; `Category` dropped (names copied into tags, so prod needs `prisma migrate deploy` after the code). Recipe save matches tags by name or slug. Spec/plan: `docs/superpowers/{specs,plans}/2026-12-21-tags-crud*`. |
| 28 Food inventory | `/inventory`: packs at home by location with expiry dates, barcode scan or typing, Carrefour Drive invoice import, "cooked it" takes stock out, recipes matched to stock from 75% (no AI). Products from Open Food Facts. Specs 3 to 5 (cart, nutrition, date photos) are drafts. Spec/plan: `docs/superpowers/specs/2026-12-25-food-inventory-overview.md`, `docs/superpowers/plans/2026-12-25-food-inventory.md`. PR #22. |
| 29 Design and UX | "Market" palette with a contrast test; four phone tabs; one recipe view; household tags; meal panel; date pass; flan admin tabs; landscape safe areas. New columns `Tag.household`, `StockItem.noDate`. Spec/plan: `docs/superpowers/{specs,plans}/2026-12-27-design-ux*`. |

**Manual follow-up for Phase 20:** open Prisma Studio against production and delete orphan `E2E Recipe …` rows left by past e2e runs.

---

## Current test coverage

- **Unit (Vitest):** 290 tests, 26 files — Server Actions (mocked `db`), pure libs (utils incl. Maps URL parsing + slugify, maps-url short-link expansion, rate-limit, steps, timers, parse-ingredients, filters, recipe-progress, form-draft).
- **E2E (Playwright, test DB):** 78 tests — `public`, `auth`, `recipe-create` / `recipe-edit` / `recipe-delete`, `cook-mode`, `lookups`, `flan` (admin CRUD), `flan-map` (quick-log, marker position), `shops` (shop URL editing), `navigation` (sidebar). Skipped: photo upload (needs Vercel Blob).

---

## Open items

1. **Verify map fix on real data** (owner, 10 min): open `/flan` against production and check no pin sits in water. Fix wrong or missing pins from `/flans/shops` (paste a full or `maps.app.goo.gl` link and save).
2. **Mobile Safari e2e logs** an uncaught `TypeError at measure` from the dev server on `/flan`; tests pass. Not reproduced yet (likely `useSheetMetrics` in `FlanSheet.tsx`, dev-only). Investigate if it shows up in real use.
3. **Manual (Phase 20):** delete orphan `E2E Recipe …` rows from production via Prisma Studio.

**Dropped as not worth it:** OG image generation (app is private); Lighthouse audit.
