import type { BaseUnit } from "@prisma/client";

import { normalizeStr } from "@/lib/utils";

export interface UnitRef {
  name: string;
  abbreviation: string;
}

export interface Amount {
  base: BaseUnit;
  value: number;
}

/** Keys are the names and abbreviations of the app's own Unit rows, accent- and case-insensitive. */
const TO_BASE: Record<string, { base: BaseUnit; factor: number }> = {
  milligramme: { base: "GRAM", factor: 0.001 },
  mg: { base: "GRAM", factor: 0.001 },
  gramme: { base: "GRAM", factor: 1 },
  g: { base: "GRAM", factor: 1 },
  kilogramme: { base: "GRAM", factor: 1000 },
  kg: { base: "GRAM", factor: 1000 },
  millilitre: { base: "MILLILITRE", factor: 1 },
  ml: { base: "MILLILITRE", factor: 1 },
  centilitre: { base: "MILLILITRE", factor: 10 },
  cl: { base: "MILLILITRE", factor: 10 },
  decilitre: { base: "MILLILITRE", factor: 100 },
  dl: { base: "MILLILITRE", factor: 100 },
  litre: { base: "MILLILITRE", factor: 1000 },
  l: { base: "MILLILITRE", factor: 1000 },
  "cuillere a cafe": { base: "MILLILITRE", factor: 5 },
  cac: { base: "MILLILITRE", factor: 5 },
  "cuillere a soupe": { base: "MILLILITRE", factor: 15 },
  cas: { base: "MILLILITRE", factor: 15 },
  piece: { base: "PIECE", factor: 1 },
  "(empty)": { base: "PIECE", factor: 1 },
};

/**
 * A recipe quantity in base units, or null when it can't be measured
 * (no quantity, or a unit like "pincée", "bol", "paquet"). No unit means pieces.
 */
export function toBaseAmount(quantity: number, unit: UnitRef | null): Amount | null {
  if (!(quantity > 0)) return null;
  const def = unit
    ? (TO_BASE[normalizeStr(unit.name).trim()] ?? TO_BASE[normalizeStr(unit.abbreviation).trim()])
    : TO_BASE.piece;
  return def ? { base: def.base, value: quantity * def.factor } : null;
}

function trim(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** "750 g", "1.5 L", "6 pcs". */
export function formatAmount(value: number, base: BaseUnit): string {
  if (base === "PIECE") return `${trim(value)} ${value === 1 ? "pc" : "pcs"}`;
  const [small, big] = base === "GRAM" ? ["g", "kg"] : ["mL", "L"];
  return value >= 1000 ? `${trim(value / 1000)} ${big}` : `${trim(value)} ${small}`;
}

/** Stock amount for display. Without a pack size, amounts are a share of one pack. */
export function formatStock(remaining: number, product: { packSize: number | null; baseUnit: BaseUnit }): string {
  if (product.packSize !== null) return formatAmount(remaining, product.baseUnit);
  return remaining >= 1 ? "1 pack" : `${Math.round(remaining * 100)}% of a pack`;
}

export interface PackAmount {
  packSize: number;
  baseUnit: BaseUnit;
}

/** First amount in a label: "Barq. 140g Pavés" -> 140 g, "12 pcs" -> 12 pieces. */
export function parseQuantityText(text: string): PackAmount | null {
  const m = normalizeStr(text)
    .replace(/œ/g, "oe")
    .match(/(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l|pieces?|pcs?|oeufs?)(?![a-z0-9])/);
  if (!m) return null;
  const value = Number(m[1].replace(",", "."));
  if (!(value > 0)) return null;
  const unit = TO_BASE[m[2]] ?? { base: "PIECE" as const, factor: 1 };
  return { packSize: Math.round(value * unit.factor * 100) / 100, baseUnit: unit.base };
}
