"use server";

import type { StorageLocation } from "@prisma/client";
import { Prisma } from "@prisma/client";

import { isStoreCode, normalizeBarcode } from "@/lib/barcode";
import { guessLocation, type InvoiceLine, isFoodSection, isProduceSection, parseInvoice } from "@/lib/carrefour-invoice";
import { db } from "@/lib/db";
import {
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
import { fetchOffProducts, nutritionOf, type ProductDraft, SEARCH_MAX } from "@/lib/open-food-facts";
import { readPdfText } from "@/lib/pdf-text";
import { idSchema, importDeliverySchema,type ImportDeliveryValues } from "@/lib/validations/inventory";

const MAX_BYTES = 4 * 1024 * 1024;

export interface ReviewLine extends Pick<InvoiceLine, "name" | "brand" | "ordered" | "delivered" | "weight" | "size"> {
  /** Null for a code we can't trust to mean one product. */
  barcode: string | null;
  location: StorageLocation;
  produce: boolean;
  known: KnownProduct | null;
}

export interface InvoiceReview {
  invoiceNumber: string;
  deliveredAt: string;
  announced: number | null;
  read: number;
  lines: ReviewLine[];
  /** Names of the delivered articles that aren't food. */
  notFood: string[];
}

/** Reads an invoice PDF. Nothing is saved, the file included. */
export async function readInvoice(formData: FormData): Promise<{ review: InvoiceReview } | { error: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  const file = formData.get("invoice");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an invoice PDF." };
  if (file.size > MAX_BYTES) return { error: "This file is too large to be an invoice." };

  let invoice;
  try {
    invoice = parseInvoice(await readPdfText(new Uint8Array(await file.arrayBuffer())));
  } catch {
    return { error: "This file can't be read. Choose the PDF downloaded from Carrefour." };
  }
  if (!invoice || invoice.lines.length === 0) return { error: "This isn't a Carrefour Drive invoice." };

  try {
    const done = await db.delivery.findUnique({ where: { invoiceNumber: invoice.number }, select: { id: true } });
    if (done) return { error: "This invoice is already in your inventory." };

    const food = invoice.lines
      .filter((l) => isFoodSection(l.section))
      .map((l) => {
        const code = normalizeBarcode(l.ean);
        return { ...l, barcode: code && !isStoreCode(code) ? code : null };
      });
    const products = await db.product.findMany({
      where: { barcode: { in: food.flatMap((l) => l.barcode ?? []) } },
      select: { ...knownProductSelect, barcode: true },
    });
    const known = new Map(products.map(({ barcode, ...p }) => [barcode, p]));

    return {
      review: {
        invoiceNumber: invoice.number,
        deliveredAt: invoice.deliveredAt,
        announced: invoice.announced,
        read: invoice.read,
        lines: food.map((l) => {
          const product = (l.barcode && known.get(l.barcode)) || null;
          return {
            name: l.name,
            brand: l.brand,
            ordered: l.ordered,
            delivered: l.delivered,
            weight: l.weight,
            size: l.size,
            barcode: l.barcode,
            location: product?.defaultLocation ?? guessLocation(l.section, l.name),
            produce: isProduceSection(l.section),
            known: product,
          };
        }),
        notFood: invoice.lines.filter((l) => !isFoodSection(l.section)).map((l) => l.name),
      },
    };
  } catch (e) {
    return fail(e, "Could not read the invoice. Try again.");
  }
}

function cleanBarcodes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const codes = raw.flatMap((c) => (typeof c === "string" ? (normalizeBarcode(c) ?? []) : []));
  return [...new Set(codes)].filter((c) => !isStoreCode(c)).slice(0, SEARCH_MAX);
}

/** Null drafts: the product database didn't answer, ask again a little later. */
export async function lookupProducts(
  barcodes: string[],
): Promise<{ drafts: Record<string, ProductDraft> | null } | { error: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  const codes = cleanBarcodes(barcodes);
  return { drafts: codes.length ? await fetchOffProducts(codes) : {} };
}

/** Adds the reviewed lines in one go: all of them, or none. */
export async function importDelivery(
  data: ImportDeliveryValues,
): Promise<{ deliveryId: string; packs: number } | { error: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  const parsed = importDeliverySchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid data" };
  const { invoiceNumber, deliveredAt, lines } = parsed.data;

  try {
    const result = await db.$transaction(
      async (tx) => {
        const delivery = await tx.delivery.create({
          data: { invoiceNumber, deliveredAt: toDate(deliveredAt)! },
          select: { id: true },
        });

        const select = { id: true, barcode: true, packSize: true, baseUnit: true } as const;
        const codes = lines.map((l) => {
          const code = l.product?.barcode ? normalizeBarcode(l.product.barcode) : null;
          return code && !isStoreCode(code) ? code : null;
        });
        const existing = await tx.product.findMany({
          where: {
            OR: [{ id: { in: lines.flatMap((l) => l.productId ?? []) } }, { barcode: { in: codes.flatMap((c) => c ?? []) } }],
          },
          select,
        });
        const byId = new Map(existing.map((p) => [p.id, p]));
        const byBarcode = new Map(existing.flatMap((p) => (p.barcode ? [[p.barcode, p]] : [])));

        const stock: Prisma.StockItemCreateManyInput[] = [];
        const placed = new Map<StorageLocation, string[]>();
        for (const [i, line] of lines.entries()) {
          const barcode = codes[i];
          let product = line.productId ? byId.get(line.productId) : barcode ? byBarcode.get(barcode) : undefined;
          if (product) {
            placed.set(line.location, [...(placed.get(line.location) ?? []), product.id]);
          } else {
            if (!line.product) throw new UserError("A product no longer exists. Open the invoice again.");
            const { lookedUp, ...fields } = line.product;
            product = await tx.product.create({
              data: {
                ...fields,
                barcode,
                brand: fields.brand || null,
                baseUnit: fields.packSize === null ? "PIECE" : fields.baseUnit,
                defaultLocation: line.location,
                fetchedAt: lookedUp ? new Date() : null,
              },
              select,
            });
            if (barcode) byBarcode.set(barcode, product);
          }
          const weighed = line.weight !== null && product.packSize !== null && product.baseUnit === "GRAM";
          const amount = weighed ? line.weight! : (product.packSize ?? 1);
          for (let n = 0; n < line.packs; n++) {
            stock.push({
              productId: product.id,
              deliveryId: delivery.id,
              location: line.location,
              initial: amount,
              remaining: amount,
              expiresAt: toDate(line.expiresAt),
              dateKind: line.expiresAt ? (line.dateKind ?? "BEST_BEFORE") : null,
            });
          }
        }
        // Next time these products come in, propose where they went last.
        for (const [defaultLocation, ids] of placed) {
          await tx.product.updateMany({ where: { id: { in: ids } }, data: { defaultLocation } });
        }

        const created = await tx.stockItem.createManyAndReturn({ data: stock, select: { id: true, initial: true } });
        await tx.stockMovement.createMany({
          data: created.map((s) => ({ stockItemId: s.id, delta: s.initial, reason: "ADDED" as const })),
        });
        return { deliveryId: delivery.id, packs: created.length };
      },
      { timeout: 30_000 },
    );
    revalidateStock();
    return result;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { error: "This invoice is already in your inventory." };
    }
    return fail(e, "Could not save. Nothing was added, try again.");
  }
}

/** Takes an imported delivery back out, so that it can be imported again. Refused once a pack was used. */
export async function undoDelivery(id: string): Promise<{ error?: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  if (!idSchema.safeParse(id).success) return { error: "Invalid id" };
  try {
    await db.$transaction(async (tx) => {
      const used = await tx.stockMovement.count({
        where: { stockItem: { deliveryId: id }, reason: { not: "ADDED" } },
      });
      if (used > 0) throw new UserError("Some of it was already used, so it can't be undone.");
      await tx.stockItem.deleteMany({ where: { deliveryId: id } });
      await tx.delivery.deleteMany({ where: { id } });
    });
    revalidateStock();
    return {};
  } catch (e) {
    return fail(e, "Could not undo. Try again.");
  }
}

/** Fills in products saved while the product database wasn't answering, one batch per call. */
export async function completeProducts(): Promise<{ updated: number; left: number } | { error: string }> {
  if (!(await signedIn())) return SIGNED_OUT;
  try {
    const where = { barcode: { not: null }, fetchedAt: null };
    const batch = await db.product.findMany({
      where,
      take: SEARCH_MAX,
      orderBy: { createdAt: "asc" },
      select: { id: true, barcode: true, packSize: true, imageUrl: true },
    });
    if (batch.length === 0) return { updated: 0, left: 0 };
    const drafts = await fetchOffProducts(batch.map((p) => p.barcode!));
    if (!drafts) return { error: "The product database is busy. Try again in a minute." };

    let updated = 0;
    for (const p of batch) {
      const draft = drafts[p.barcode!];
      await db.$transaction(async (tx) => {
        // Claim it first: a second run at the same time must not convert the stock twice.
        const { count } = await tx.product.updateMany({
          where: { id: p.id, fetchedAt: null },
          data: { fetchedAt: new Date() },
        });
        if (count === 0 || !draft) return;
        // The name and link were reviewed by a person: only missing facts are filled in.
        const { packs, packSize, baseUnit, imageUrl } = draft;
        const { count: unsized } = packSize
          ? await tx.product.updateMany({
              where: { id: p.id, packSize: null },
              data: { packSize: packSize * packs, baseUnit },
            })
          : { count: 0 };
        if (packSize && unsized) await setPackSize(tx, p.id, packSize * packs);
        await tx.product.update({ where: { id: p.id }, data: { ...nutritionOf(draft), imageUrl: p.imageUrl ?? imageUrl } });
        updated++;
      });
    }
    revalidateStock();
    return { updated, left: await db.product.count({ where }) };
  } catch (e) {
    return fail(e, "Could not update the products. Try again.");
  }
}
