"use server";

import { Prisma } from "@prisma/client";

import { isStoreCode, normalizeBarcode } from "@/lib/barcode";
import { db } from "@/lib/db";
import {
  EMPTY,
  fail,
  type KnownProduct,
  knownProductSelect,
  revalidateStock,
  setPackSize,
  SIGNED_OUT,
  signedIn,
  toDate,
  UserError,
} from "@/lib/inventory-server";
import { fetchOffProduct, type ProductDraft } from "@/lib/open-food-facts";
import {
  addStockSchema,
  type AddStockValues,
  cookSchema,
  type CookValues,
  idSchema,
  setExpirySchema,
  type SetExpiryValues,
  setRemainingSchema,
  type SetRemainingValues,
  updateProductSchema,
  type UpdateProductValues,
  updateStockSchema,
  type UpdateStockValues,
} from "@/lib/validations/inventory";

export type BarcodeResult =
  | { status: "known"; barcode: string; product: KnownProduct }
  | { status: "found"; barcode: string; draft: ProductDraft }
  | { status: "not_found" | "unavailable"; barcode: string }
  | { status: "store_code" }
  | { error: string };

/** Our own products first; Open Food Facts only for a barcode we have never seen. */
export async function lookupBarcode(raw: string): Promise<BarcodeResult> {
  if (!(await signedIn())) return SIGNED_OUT;
  const barcode = typeof raw === "string" ? normalizeBarcode(raw) : null;
  if (!barcode) return { error: "That isn't a valid barcode. Check the digits." };
  if (isStoreCode(barcode)) return { status: "store_code" };

  const product = await db.product.findUnique({ where: { barcode }, select: knownProductSelect });
  if (product) return { status: "known", barcode, product };

  const result = await fetchOffProduct(barcode);
  return result.status === "found"
    ? { status: "found", barcode, draft: result.draft }
    : { status: result.status, barcode };
}

export async function addStock(data: AddStockValues): Promise<{ ids: string[] } | { error: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  const parsed = addStockSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid data" };
  const { productId, product, packs, location, expiresAt, dateKind } = parsed.data;

  let barcode: string | null = null;
  if (product?.barcode) {
    barcode = normalizeBarcode(product.barcode);
    if (!barcode || isStoreCode(barcode)) return { error: "That isn't a valid barcode." };
  }

  try {
    const ids = await db.$transaction(async (tx) => {
      let target: { id: string; packSize: number | null };
      if (product) {
        const { lookedUp, ...fields } = product;
        target = await tx.product.create({
          data: {
            ...fields,
            barcode,
            brand: fields.brand || null,
            baseUnit: fields.packSize === null ? "PIECE" : fields.baseUnit,
            defaultLocation: location,
            fetchedAt: lookedUp ? new Date() : null,
          },
          select: { id: true, packSize: true },
        });
      } else {
        // Next time this product is scanned, propose where it went last.
        target = await tx.product.update({
          where: { id: productId },
          data: { defaultLocation: location },
          select: { id: true, packSize: true },
        });
      }
      const amount = target.packSize ?? 1;
      const created: string[] = [];
      for (let i = 0; i < packs; i++) {
        const item = await tx.stockItem.create({
          data: {
            productId: target.id,
            location,
            initial: amount,
            remaining: amount,
            expiresAt: toDate(expiresAt),
            dateKind: expiresAt ? (dateKind ?? "BEST_BEFORE") : null,
            movements: { create: { delta: amount, reason: "ADDED" } },
          },
          select: { id: true },
        });
        created.push(item.id);
      }
      return created;
    });
    revalidateStock();
    return { ids };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "This barcode was just added. Scan it again." };
    }
    return fail(e, "Could not save. Try again.");
  }
}

/**
 * Takes packs added by mistake back out, history included. Refused once a pack was used,
 * because that history feeds the nutrition estimate.
 */
export async function removeStock(ids: string[]): Promise<{ error?: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  const parsed = idSchema.array().min(1).max(50).safeParse(ids);
  if (!parsed.success) return { error: "Invalid id" };
  try {
    const { count } = await db.stockItem.deleteMany({
      where: { id: { in: parsed.data }, movements: { none: { reason: { not: "ADDED" } } } },
    });
    if (count === 0) return { error: "Already used, so it can't be removed. Mark it as used up instead." };
    revalidateStock();
    return {};
  } catch (e) {
    return fail(e, "Could not remove it. Try again.");
  }
}

/** Sets what is left in a pack. More than before is a correction, less is food used or thrown away. */
export async function setRemaining(id: string, data: SetRemainingValues): Promise<{ error?: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  const parsedId = idSchema.safeParse(id);
  const parsed = setRemainingSchema.safeParse(data);
  if (!parsedId.success || !parsed.success) return { error: "Enter a valid amount" };
  const { left, reason } = parsed.data;

  try {
    await db.$transaction(async (tx) => {
      const item = await tx.stockItem.findUnique({ where: { id }, select: { remaining: true } });
      if (!item) throw new UserError("This item no longer exists.");
      const delta = left - item.remaining;
      if (Math.abs(delta) < EMPTY) return;
      await changeRemaining(tx, id, item.remaining, left);
      await tx.stockMovement.create({
        data: { stockItemId: id, delta, reason: delta > 0 ? "ADJUSTED" : reason },
      });
    });
    revalidateStock();
    return {};
  } catch (e) {
    return fail(e, "Could not save. Try again.");
  }
}

/** Only writes if nobody changed the pack since it was read. */
async function changeRemaining(tx: Prisma.TransactionClient, id: string, from: number, to: number) {
  const empty = to < EMPTY;
  const { count } = await tx.stockItem.updateMany({
    where: { id, remaining: from },
    data: { remaining: empty ? 0 : to, finishedAt: empty ? new Date() : null },
  });
  if (count === 0) throw new UserError("The stock just changed. Reload and try again.");
}

export async function updateStockItem(id: string, data: UpdateStockValues): Promise<{ error?: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  const parsedId = idSchema.safeParse(id);
  const parsed = updateStockSchema.safeParse(data);
  if (!parsedId.success) return { error: "Invalid id" };
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid data" };
  const { location, expiresAt, dateKind } = parsed.data;
  try {
    await db.stockItem.update({
      where: { id },
      data: {
        location,
        expiresAt: toDate(expiresAt),
        dateKind: expiresAt ? (dateKind ?? "BEST_BEFORE") : null,
        ...(expiresAt && { noDate: false }),
      },
    });
    revalidateStock();
    return {};
  } catch (e) {
    return fail(e, "Could not save. Try again.");
  }
}

/** One step of the date pass. A null date means the pack carries none. */
export async function setExpiry(id: string, data: SetExpiryValues): Promise<{ error?: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  const parsedId = idSchema.safeParse(id);
  const parsed = setExpirySchema.safeParse(data);
  if (!parsedId.success) return { error: "Invalid id" };
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid data" };
  const { expiresAt, dateKind } = parsed.data;
  try {
    // Only a pack nobody has spoken for: a stale screen must not erase a date saved elsewhere.
    const { count } = await db.stockItem.updateMany({
      where: { id, expiresAt: null, noDate: false },
      data: {
        expiresAt: toDate(expiresAt),
        dateKind: expiresAt ? (dateKind ?? "BEST_BEFORE") : null,
        noDate: expiresAt === null,
      },
    });
    revalidateStock();
    return count === 0 ? { error: "This pack was already dated." } : {};
  } catch (e) {
    return fail(e, "Could not save. Try again.");
  }
}

export async function updateProduct(id: string, data: UpdateProductValues): Promise<{ error?: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  const parsedId = idSchema.safeParse(id);
  const parsed = updateProductSchema.safeParse(data);
  if (!parsedId.success) return { error: "Invalid id" };
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid data" };
  const { packSize, baseUnit, ...fields } = parsed.data;

  try {
    await db.$transaction(async (tx) => {
      const current = await tx.product.findUnique({
        where: { id },
        select: { packSize: true, baseUnit: true },
      });
      if (!current) throw new UserError("This product no longer exists.");
      if (current.packSize !== null && (packSize === null || baseUnit !== current.baseUnit)) {
        throw new UserError("The unit can't change once the pack size is known.");
      }
      if (current.packSize === null && packSize !== null) {
        await setPackSize(tx, id, packSize);
      }
      await tx.product.update({
        where: { id },
        data: { ...fields, brand: fields.brand || null, packSize, baseUnit: packSize === null ? "PIECE" : baseUnit },
      });
    });
    revalidateStock();
    return {};
  } catch (e) {
    return fail(e, "Could not save. Try again.");
  }
}

// ---------------------------------------------------------------------------
// Cooking
// ---------------------------------------------------------------------------

export async function cookRecipe(data: CookValues): Promise<{ eventId: string } | { error: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  const parsed = cookSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid data" };
  const { recipeId, servings, used } = parsed.data;

  try {
    const eventId = await db.$transaction(async (tx) => {
      const recipe = await tx.recipe.findUnique({
        where: { id: recipeId },
        select: {
          title: true,
          servings: true,
          ingredients: {
            orderBy: { order: "asc" },
            select: {
              ingredientId: true,
              quantity: true,
              ingredient: { select: { name: true } },
              unit: { select: { name: true, abbreviation: true } },
            },
          },
        },
      });
      if (!recipe) throw new UserError("This recipe no longer exists.");
      const ratio = servings / recipe.servings;
      const event = await tx.cookEvent.create({
        data: {
          recipeId,
          recipeTitle: recipe.title,
          servings,
          lines: recipe.ingredients.map((i) => ({
            ingredientId: i.ingredientId,
            name: i.ingredient.name,
            quantity: i.quantity * ratio,
            unit: i.unit?.name ?? null,
          })),
        },
        select: { id: true },
      });
      for (const { stockItemId, amount } of used) {
        const item = await tx.stockItem.findUnique({
          where: { id: stockItemId },
          select: { remaining: true, finishedAt: true },
        });
        if (!item || item.finishedAt) throw new UserError("The stock just changed. Reload and try again.");
        const taken = Math.min(amount, item.remaining);
        await changeRemaining(tx, stockItemId, item.remaining, item.remaining - taken);
        await tx.stockMovement.create({
          data: { stockItemId, delta: -taken, reason: "CONSUMED", cookEventId: event.id },
        });
      }
      return event.id;
    });
    revalidateStock();
    return { eventId };
  } catch (e) {
    return fail(e, "Could not save. Try again.");
  }
}

/** Puts back everything a cooked recipe took. */
export async function undoCook(eventId: string): Promise<{ error?: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  if (!idSchema.safeParse(eventId).success) return { error: "Invalid id" };
  try {
    await db.$transaction(async (tx) => {
      const movements = await tx.stockMovement.findMany({
        where: { cookEventId: eventId },
        select: { id: true, stockItemId: true, delta: true },
      });
      // Deleting the event first makes a double tap harmless: the second one finds nothing.
      const { count } = await tx.cookEvent.deleteMany({ where: { id: eventId } });
      if (count === 0) throw new UserError("Already undone.");
      for (const m of movements) {
        await tx.stockItem.update({
          where: { id: m.stockItemId },
          data: { remaining: { increment: -m.delta }, finishedAt: null },
        });
      }
      await tx.stockMovement.deleteMany({ where: { id: { in: movements.map((m) => m.id) } } });
    });
    revalidateStock();
    return {};
  } catch (e) {
    return fail(e, "Could not undo. Try again.");
  }
}
