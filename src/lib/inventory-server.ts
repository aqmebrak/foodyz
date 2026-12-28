import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";

import { auth } from "@/lib/auth";

/** Shared by the inventory server actions. Server only. */

export const SIGNED_OUT = { error: "Please sign in again." };
/** Ignore float dust: 0.1 + 0.2 g left is an empty pack. */
export const EMPTY = 1e-6;

/** Its message is shown to the user as is. */
export class UserError extends Error {}

export async function signedIn(): Promise<boolean> {
  return !!(await auth())?.user;
}

export function fail(e: unknown, fallback: string): { error: string } {
  if (e instanceof UserError) return { error: e.message };
  console.error(e);
  return { error: fallback };
}

export function revalidateStock() {
  revalidatePath("/inventory");
  revalidatePath("/inventory/dates");
  revalidatePath("/recipes");
  revalidatePath("/recipes/[slug]", "page");
}

export function toDate(iso: string | null): Date | null {
  return iso ? new Date(`${iso}T00:00:00Z`) : null;
}

export const knownProductSelect = {
  id: true,
  name: true,
  brand: true,
  imageUrl: true,
  packSize: true,
  baseUnit: true,
  ingredientId: true,
  defaultLocation: true,
} satisfies Prisma.ProductSelect;

export type KnownProduct = Prisma.ProductGetPayload<{ select: typeof knownProductSelect }>;

/** Amounts were shares of a pack until now: turns them into real quantities. The caller saves the size itself. */
export async function setPackSize(tx: Prisma.TransactionClient, productId: string, packSize: number) {
  await tx.stockMovement.updateMany({
    where: { stockItem: { productId } },
    data: { delta: { multiply: packSize } },
  });
  await tx.stockItem.updateMany({
    where: { productId },
    data: { initial: { multiply: packSize }, remaining: { multiply: packSize } },
  });
}
