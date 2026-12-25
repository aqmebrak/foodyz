# Nutrition estimate — design

Status: draft. Needs [inventory](2026-12-25-inventory-design.md) and [recipe matching](2026-12-25-recipe-matching-design.md).

## Intent
See the direction of our diet (enough protein? too much sugar?) and what to buy or cook to improve it.

## Goals / non-goals
- Goals: 4-week household view of protein, sugars, fibre, saturated fat, salt; top contributors; concrete suggestions.
- Non-goals: calorie counting, weight goals, per-person diary, vitamins, medical advice.
- Anti-goals: precise-looking numbers on thin data; showing missing data as zero.

## Approaches
1. Per-person meal diary — rejected: daily effort, quickly abandoned.
2. Daily totals ÷ people — rejected: restaurants, canteen and guests are invisible, so every total looks too low.
3. **Chosen: composition of what we eat at home**, per 2,000 kcal or as a share of energy. Meals eaten out shrink the sample but do not fake a deficit. Needs neither headcount nor body weight.

## Sources
- Packaged food: values on `Product` (Open Food Facts).
- Raw or generic ingredients: Ciqual, the Anses table ([2025 edition](https://www.anses.fr/fr/content/table-ciqual-une-nouvelle-version-enrichie-et-plus-representative), 3,484 foods). `CiqualFood { code, name, nutrients per 100 g }`, imported by script; `Ingredient.ciqualCode String?` chosen once with search. The 2020 edition is under [Licence Ouverte](https://www.data.gouv.fr/datasets/5369a15fa3a729239d2065b7/); confirm 2025 terms at import.

## What counts as eaten
- `CookEvent` with `countsAsMeal`: its `lines` snapshot, so oil, sugar and salt from the recipe count even when not tracked in stock. Uses the values of the product deducted, otherwise the ingredient's.
- Plus `CONSUMED` movements **without** `cookEventId` (yoghurt, bread). Those with one are skipped, or they would count twice.
- Never: `DISCARDED`, `ADJUSTED`.
- Amounts in pieces or mL convert to grams as in spec 2. Not convertible → uncovered, not zero.

## References (adults)

| Nutrient | Shown as | Reference | Source |
|---|---|---|---|
| Protein | % of energy | 10–20 % | [Anses](https://www.anses.fr/fr/content/proteines-role-sources-et-apports-recommandes) |
| Saturated fat | % of energy | ≤ 12 % | [Cerin, quoting Anses](https://www.cerin.org/articles/references-nutritionnelles-proteines-lipides-glucides-fibres-adultes-personnes-agees/) |
| Total sugars | g / 2,000 kcal | ≤ 100 g/day, excluding lactose and galactose | [sante.fr](https://www.sante.fr/sucres-dans-lalimentation) |
| Fibre | g / 2,000 kcal | 30 g/day | Cerin, as above |
| Salt | g / 2,000 kcal | ≤ 5 g/day | [sante.fr](https://www.sante.fr/limiter-les-produits-sales-et-le-sel-pour-preserver-sa-sante) |

2,000 kcal is our reading aid for daily limits, not a personal target. Labels count lactose as sugar: subtract it where Ciqual or Open Food Facts gives it (the latter is an estimate), otherwise mark sugars "may include milk sugar". Children, pregnancy and medical diets have other references: state it on the page.

## Screen `/nutrition`
- Five rows: value, reference band, plain verdict ("Low in fibre"). Colour is never the only signal.
- **Coverage**: share of eaten entries with usable data. Under 60 %, or fewer than 14 days recorded: no verdicts, only what to complete.
- Salt always carries "excludes salt added at the table".
- **Where it comes from**: top 5 contributors per nutrient.
- **What to add**: rules, not AI. For a low nutrient: foods in stock, regulars and recipes richest in it per 100 kcal, with "Add to shopping list" once spec 3 exists. For an excess: main contributor, and a lower one already bought with the same ingredient link.
- 4 weeks by default, with the previous 4 for comparison.

## Code
- Pure, unit-tested: `lib/nutrition.ts` (aggregation, coverage, verdicts), `lib/nutrition-references.ts` (values with source URLs), `lib/nutrition-suggestions.ts`.
- Computed at read time; no stored aggregates.
- `scripts/import-ciqual.ts`, using `assertLocalDatabase`; production import is a separate step approved by the owner.

## Tests
- Unit: no double count for cooked items, unknown ≠ 0, threshold edges, discarded food ignored, share of energy computed with 4 kcal/g protein and 9 kcal/g fat.
- E2E: thin data shows no verdict; seeded month shows five rows.

## Limits to accept
Only food recorded in the app counts, cooking losses are ignored, and food given to guests counts as ours. Good for trends and habits, not for a health decision.
