# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
The household that runs the app: cooks, keeps food at home, rates flans around Lyon. Accounts share all data.

- Phone (installed PWA): follow a recipe in the kitchen, choose what to cook, fix the food inventory, enter expiry dates.
- Desktop: enter recipes (sometimes phone), manage flans, admin lists.

## Product Purpose
Keep the household's recipes, know what food is at home, cook from it, and remember which flans were good.

## Operating Context
- Groceries arrive by Carrefour Drive; the invoice import is the preferred way in. Expiry dates are added afterwards, on either device, mostly phone, standing at fridge or cupboard.
- Cooking: phone on the counter.
- Flans: mostly desktop; a tasting can be logged on the spot.

## Capabilities and Constraints
- Private app behind login; only `/lyon-flans` is public and read-only.
- UI in English, recipe content in French.
- Single light theme.
- Cleaning and cosmetic recipes live alongside food; left out of "With what we have" and the default list.
- Next: shopping list, nutrition estimate, expiry date from photo (drafts in `docs/superpowers/specs/`).
- Installed app runs on iPhone 13 Pro and iPhone 14 (iOS Safari, 390×844).

## Brand Commitments
Name: Foodyz. Visual identity open to replacement (decided 2026-12-27). Cook mode behaviour stays as is.

## Product Principles
1. The most frequent job of a screen is reachable without hunting; each screen owns its add action.
2. Never claim food is safe or a recipe cookable when the data is unknown.
3. Phone is for doing (cook, choose, fix), desktop for entering.
4. Never block an entry because a lookup failed.

## Accessibility & Inclusion
WCAG 2.2 AA: text 4.5:1, control borders 3:1, touch targets 44px, state never by colour alone, reduced motion respected.
