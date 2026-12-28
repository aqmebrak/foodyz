import type { BaseUnit, DateKind, StorageLocation } from "@prisma/client";

import { db } from "@/lib/db";
import { isUnsafe, todayInParis } from "@/lib/expiry";
import type { StockPack } from "@/lib/recipe-availability";

/**
 * Inventory reads. Plain server functions, not server actions, so they are never
 * reachable from the browser.
 */

export interface InventoryItem {
  id: string;
  location: StorageLocation;
  remaining: number;
  expiresAt: string | null;
  dateKind: DateKind | null;
  /** The owner said this pack carries no date. */
  noDate: boolean;
  product: {
    id: string;
    barcode: string | null;
    name: string;
    brand: string | null;
    imageUrl: string | null;
    packSize: number | null;
    baseUnit: BaseUnit;
    ingredientId: string | null;
  };
}

function isoDate(d: Date | null): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

/** Every pack that isn't finished, soonest date first. */
export async function getInventory(): Promise<InventoryItem[]> {
  const items = await db.stockItem.findMany({
    where: { finishedAt: null },
    orderBy: [{ expiresAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    select: {
      id: true,
      location: true,
      remaining: true,
      expiresAt: true,
      dateKind: true,
      noDate: true,
      product: {
        select: {
          id: true,
          barcode: true,
          name: true,
          brand: true,
          imageUrl: true,
          packSize: true,
          baseUnit: true,
          ingredientId: true,
        },
      },
    },
  });
  return items.map((i) => ({ ...i, expiresAt: isoDate(i.expiresAt) }));
}

/** Products whose barcode the product database hasn't answered about yet. */
export async function countIncompleteProducts(): Promise<number> {
  return db.product.count({ where: { barcode: { not: null }, fetchedAt: null } });
}

/** Packs recipes can use: linked to an ingredient and not past a "use by" date. */
export function toUsableStock(items: InventoryItem[], today: string): StockPack[] {
  return items.flatMap((i) =>
    i.product.ingredientId && !isUnsafe(i, today)
      ? [
          {
            id: i.id,
            ingredientId: i.product.ingredientId,
            productName: i.product.name,
            remaining: i.remaining,
            baseUnit: i.product.baseUnit,
            packSize: i.product.packSize,
            expiresAt: i.expiresAt,
          },
        ]
      : [],
  );
}

export async function getUsableStock(): Promise<StockPack[]> {
  return toUsableStock(await getInventory(), todayInParis());
}
