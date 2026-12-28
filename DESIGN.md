---
name: Foodyz
description: Household kitchen app; near-white base, forest green actions, colour marks state.
colors:
  page: "#FBFCFA"
  card: "#FFFFFF"
  panel: "#F0F3EF"
  ink: "#16201A"
  muted: "#4F5B53"
  line: "#E2E6E0"
  control: "#7D877F"
  basil: "#1C5B3B"
  on-basil: "#FFFFFF"
  basil-tint: "#E6F0E9"
  caramel: "#8A4B00"
  caramel-tint: "#FCEFD9"
  paprika: "#A8301A"
  paprika-tint: "#FBE9E5"
  yolk: "#F2B630"
typography:
  headline:
    fontFamily: "Bricolage Grotesque, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
  body:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
rounded:
  md: "10px"
  full: "999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "28px"
components:
  button-primary:
    backgroundColor: "{colors.basil}"
    textColor: "{colors.on-basil}"
    rounded: "{rounded.md}"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "44px"
---

# Design System: Foodyz

Direction "Market", chosen 2026-12-27, built 2026-12-28. Values live in `src/app/globals.css`.

## Overview
**Creative North Star: "Market labels"**: calm white shelf, short bold labels that say what needs attention.

- Colour means something: green = act or available, caramel = check or soon, red = missing or unsafe.
- One light theme.

## Colors
- **Basil** (#1C5B3B): primary actions, current selection, "available".
- **Caramel** (#8A4B00 on #FCEFD9): check amounts, use this week, meal panel.
- **Paprika** (#A8301A on #FBE9E5): missing, past date, destructive.
- **Yolk** (#F2B630): decoration only (icon dot, map pins); never text or state.
- **Neutrals**: page, card, panel (sidebar), ink, muted, line (dividers), control (input and button borders).

**The State Rule.** Never colour alone: every state also has a word or an icon.

## Typography
Bricolage Grotesque for headings and time tiles; Atkinson Hyperlegible Next for everything else.
- Headline 700, 1.875rem (desktop 2.125rem). Title 700, 1.125–1.25rem. Body 1rem. Label 600, 0.8125rem.
- Secondary text uses `muted`, never faded ink. Cook-mode step: `clamp(26px, 7.5vw, 36px)`.

## Layout
- Phone (<768px): four tabs (Recipes, Inventory, Flans, More); each screen's add action in its header.
- 768–1023px: icon rail sidebar, 300px flan panel. ≥1024px: 224px labelled sidebar, 360px panel, date panel beside the inventory.
- Safe-area insets on every edge that touches the screen.
- Rhythm 8 / 16 / 28px.

## Elevation & Depth
Flat. Separation by line and tone; shadows only on floating things (sheets, map overlays, FAB).

## Shapes
10px radius; full round for chips and steppers.

## Components
- **Buttons**: 44px min height; primary filled basil, secondary card with control border.
- **Inputs**: card background, control border, 16px text on touch.
- **Time tile** (signature): basil-tint square showing total cooking time when a recipe has no photo.
- **Lists**: hairline-separated rows, not stacked cards.
- **Due label**: tinted pill with the words ("2 days", "Check before eating").

## Do's and Don'ts
### Do:
- **Do** keep text at 4.5:1 and control borders at 3:1.
- **Do** put the add action on the screen it belongs to.
### Don't:
- **Don't** add a global "+" button.
- **Don't** use `gray-*`, `emerald-*` or `text-ink/60`; use tokens.
