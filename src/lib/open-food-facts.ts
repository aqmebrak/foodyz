import type { BaseUnit } from "@prisma/client";

import { normalizeBarcode } from "@/lib/barcode";
import { parseQuantityText } from "@/lib/units";

/** Pinned: `/api/v3/` still answers with an older nutrition format. */
const API_PATH = "/api/v3.6/product";
const FIELDS =
  "code,product_name,product_name_fr,brands,quantity,product_quantity,product_quantity_unit,image_front_small_url,nutrition";
const TIMEOUT_MS = 3000;

/** Several barcodes in one request. Only the older API has it, with its flat `nutriments`. */
const SEARCH_PATH = "/api/v2/search";
const SEARCH_FIELDS =
  "code,product_name,product_name_fr,brands,quantity,product_quantity,product_quantity_unit,image_front_small_url,nutriments";
const SEARCH_TIMEOUT_MS = 8000;
export const SEARCH_MAX = 25;

export interface Nutrition {
  energyKcal: number | null;
  protein: number | null;
  carbs: number | null;
  sugars: number | null;
  lactose: number | null;
  fat: number | null;
  saturatedFat: number | null;
  fibre: number | null;
  salt: number | null;
}

export interface ProductDraft extends Nutrition {
  name: string;
  brand: string | null;
  imageUrl: string | null;
  packSize: number | null;
  baseUnit: BaseUnit;
  /** Packs inside the scanned item: 6 for "6x1L". */
  packs: number;
}

export function nutritionOf(d: Nutrition): Nutrition {
  const { energyKcal, protein, carbs, sugars, lactose, fat, saturatedFat, fibre, salt } = d;
  return { energyKcal, protein, carbs, sugars, lactose, fat, saturatedFat, fibre, salt };
}

export const NO_NUTRITION: Nutrition = {
  energyKcal: null,
  protein: null,
  carbs: null,
  sugars: null,
  lactose: null,
  fat: null,
  saturatedFat: null,
  fibre: null,
  salt: null,
};

export type LookupResult =
  | { status: "found"; draft: ProductDraft }
  | { status: "not_found" }
  | { status: "unavailable" };

function baseUrl(): string {
  return process.env.OFF_BASE_URL || "https://world.openfoodfacts.org";
}

function headers(): HeadersInit {
  const contact = process.env.OFF_CONTACT_EMAIL;
  return { "User-Agent": contact ? `Foodyz/1.0 (${contact})` : "Foodyz/1.0" };
}

/**
 * Requests allowed in any minute, a little under what Open Food Facts accepts from one address
 * (10 searches, 15 product reads): going over can get the address banned.
 * Counted per server instance, enough for one household.
 */
const PER_MINUTE = { search: 8, product: 12 };
const recent: Record<keyof typeof PER_MINUTE, number[]> = { search: [], product: [] };

function mayCall(kind: keyof typeof PER_MINUTE): boolean {
  const now = Date.now();
  recent[kind] = recent[kind].filter((t) => now - t < 60_000);
  if (recent[kind].length >= PER_MINUTE[kind]) return false;
  recent[kind].push(now);
  return true;
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function rec(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

function nutrient(nutrients: Record<string, unknown>, key: string, allowEstimate = false): number | null {
  const n = rec(nutrients[key]);
  // Estimates are guessed from the ingredient list, not read on the label.
  if (n.source === "estimate" && !allowEstimate) return null;
  const v = typeof n.value === "number" ? n.value : n.value_computed;
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v * 1000) / 1000 : null;
}

const UNIT: Record<string, { base: BaseUnit; factor: number }> = {
  g: { base: "GRAM", factor: 1 },
  kg: { base: "GRAM", factor: 1000 },
  ml: { base: "MILLILITRE", factor: 1 },
  cl: { base: "MILLILITRE", factor: 10 },
  l: { base: "MILLILITRE", factor: 1000 },
};

function parsePack(p: Record<string, unknown>): Pick<ProductDraft, "packSize" | "baseUnit" | "packs"> {
  const total = Number(p.product_quantity);
  const unit = UNIT[(str(p.product_quantity_unit) ?? "").toLowerCase()];
  if (!unit || !Number.isFinite(total) || total <= 0) {
    // Eggs and the like: "12 pcs".
    const text = parseQuantityText(str(p.quantity) ?? "");
    return text ? { ...text, packs: 1 } : { packSize: null, baseUnit: "PIECE", packs: 1 };
  }
  // product_quantity is the whole multipack: "6x1L" -> 6000 ml.
  const multi = (str(p.quantity) ?? "").match(/^(\d{1,2})\s*[x×*]\s*\d/i);
  const packs = multi && Number(multi[1]) > 1 ? Number(multi[1]) : 1;
  return {
    packSize: Math.round(((total * unit.factor) / packs) * 100) / 100,
    baseUnit: unit.base,
    packs,
  };
}

function safeImage(v: unknown): string | null {
  const url = str(v);
  return url?.startsWith("https://images.openfoodfacts.org/") ? url : null;
}

function parseIdentity(p: Record<string, unknown>): Omit<ProductDraft, keyof Nutrition> | null {
  const name = str(p.product_name_fr) ?? str(p.product_name);
  if (!name) return null;
  return {
    name: name.slice(0, 200),
    brand: (str(p.brands)?.split(",")[0].trim() || null)?.slice(0, 100) ?? null,
    imageUrl: safeImage(p.image_front_small_url),
    ...parsePack(p),
  };
}

/** Null when the entry has no usable name. */
export function parseOffProduct(body: unknown): ProductDraft | null {
  const p = rec(rec(body).product);
  const identity = parseIdentity(p);
  if (!identity) return null;

  const set = rec(rec(p.nutrition).aggregated_set);
  // Only values for 100 g / 100 ml of the product as sold are comparable.
  const usable = /^100\s?(g|ml)$/i.test(str(set.per) ?? "") && set.preparation !== "prepared";
  const n = usable ? rec(set.nutrients) : {};

  return {
    ...identity,
    energyKcal: nutrient(n, "energy-kcal"),
    protein: nutrient(n, "proteins"),
    carbs: nutrient(n, "carbohydrates"),
    sugars: nutrient(n, "sugars"),
    lactose: nutrient(n, "lactose", true),
    fat: nutrient(n, "fat"),
    saturatedFat: nutrient(n, "saturated-fat"),
    fibre: nutrient(n, "fiber"),
    salt: nutrient(n, "salt"),
  };
}

/** One entry of the multi-barcode search, keyed by our own form of its barcode. */
export function parseSearchHit(hit: unknown): { barcode: string; draft: ProductDraft } | null {
  const p = rec(hit);
  const barcode = normalizeBarcode(str(p.code) ?? "");
  const identity = parseIdentity(p);
  if (!barcode || !identity) return null;
  const n = rec(p.nutriments);
  const per100 = (key: string) => {
    const v = n[`${key}_100g`];
    return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1000 ? Math.round(v * 1000) / 1000 : null;
  };
  return {
    barcode,
    draft: {
      ...identity,
      energyKcal: per100("energy-kcal"),
      protein: per100("proteins"),
      carbs: per100("carbohydrates"),
      sugars: per100("sugars"),
      lactose: per100("lactose"),
      fat: per100("fat"),
      saturatedFat: per100("saturated-fat"),
      fibre: per100("fiber"),
      salt: per100("salt"),
    },
  };
}

/**
 * Looks up to SEARCH_MAX barcodes up at once. Barcodes missing from the result are unknown there.
 * Null when the service didn't answer, which is common under load, or when we reached our own limit:
 * try again later (see `retryDelay`).
 */
export async function fetchOffProducts(barcodes: string[]): Promise<Record<string, ProductDraft> | null> {
  if (!mayCall("search")) return null;
  const query = new URLSearchParams({
    code: barcodes.slice(0, SEARCH_MAX).join(","),
    fields: SEARCH_FIELDS,
    page_size: String(SEARCH_MAX),
  });
  try {
    const res = await fetch(`${baseUrl()}${SEARCH_PATH}?${query}`, {
      headers: headers(),
      signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const { products } = rec(await res.json());
    if (!Array.isArray(products)) return null;
    return Object.fromEntries(
      products.flatMap((p) => {
        const hit = parseSearchHit(p);
        return hit ? [[hit.barcode, hit.draft]] : [];
      }),
    );
  } catch {
    return null;
  }
}

/** `barcode` must already be validated (digits only). Never throws. */
export async function fetchOffProduct(barcode: string): Promise<LookupResult> {
  if (!mayCall("product")) return { status: "unavailable" };
  try {
    const res = await fetch(`${baseUrl()}${API_PATH}/${barcode}?fields=${FIELDS}`, {
      headers: headers(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (res.status === 404) return { status: "not_found" };
    if (!res.ok) return { status: "unavailable" };
    const draft = parseOffProduct(await res.json());
    return draft ? { status: "found", draft } : { status: "not_found" };
  } catch {
    return { status: "unavailable" };
  }
}
