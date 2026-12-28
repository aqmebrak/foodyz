import { beforeEach, describe, expect, it, vi } from "vitest";

import * as delivery from "@/actions/delivery";
import * as inventory from "@/actions/inventory";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: vi.fn(),
    product: { findUnique: vi.fn(), findMany: vi.fn() },
    stockItem: { update: vi.fn(), updateMany: vi.fn() },
    delivery: { findUnique: vi.fn() },
  },
}));

const { auth } = await import("@/lib/auth");
const { db } = await import("@/lib/db");
const { revalidatePath } = await import("next/cache");
const session = vi.mocked(auth as unknown as () => Promise<unknown>);

const line = { packs: 1, weight: null, location: "FRIDGE", expiresAt: null, dateKind: null } as const;

beforeEach(() => {
  vi.resetAllMocks();
  session.mockResolvedValue({ user: { email: "a@b.c" } });
});

describe("signed out", () => {
  const calls: Record<string, () => Promise<unknown>> = {
    lookupBarcode: () => inventory.lookupBarcode("3017620422003"),
    addStock: () => inventory.addStock({ productId: "p", packs: 1, location: "FRIDGE", expiresAt: null, dateKind: null }),
    removeStock: () => inventory.removeStock(["s"]),
    setRemaining: () => inventory.setRemaining("s", { left: 0, reason: "CONSUMED" }),
    updateStockItem: () => inventory.updateStockItem("s", { location: "FRIDGE", expiresAt: null, dateKind: null }),
    setExpiry: () => inventory.setExpiry("s", { expiresAt: null, dateKind: null }),
    updateProduct: () =>
      inventory.updateProduct("p", { name: "x", brand: null, packSize: null, baseUnit: "PIECE", ingredientId: null }),
    cookRecipe: () => inventory.cookRecipe({ recipeId: "r", servings: 1, used: [] }),
    undoCook: () => inventory.undoCook("c"),
    readInvoice: () => delivery.readInvoice(new FormData()),
    lookupProducts: () => delivery.lookupProducts([]),
    importDelivery: () =>
      delivery.importDelivery({ invoiceNumber: "1", deliveredAt: "2026-01-01", lines: [{ productId: "p", ...line }] }),
    undoDelivery: () => delivery.undoDelivery("d"),
    completeProducts: () => delivery.completeProducts(),
  };
  it("covers every action", () => {
    expect(Object.keys(calls).sort()).toEqual([...Object.keys(inventory), ...Object.keys(delivery)].sort());
  });
  it.each(Object.keys(calls))("%s is refused without touching the database", async (name) => {
    session.mockResolvedValue(null);
    expect(await calls[name]()).toEqual({ error: "Please sign in again." });
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.product.findUnique).not.toHaveBeenCalled();
    expect(db.product.findMany).not.toHaveBeenCalled();
  });
});

describe("validation", () => {
  it("refuses a bad barcode and never looks up a shop code", async () => {
    expect(await inventory.lookupBarcode("123")).toHaveProperty("error");
    expect(await inventory.lookupBarcode("2100000000005")).toEqual({ status: "store_code" });
    expect(db.product.findUnique).not.toHaveBeenCalled();
  });
  it("refuses an import with a line that names no product, or an impossible date", async () => {
    const base = { invoiceNumber: "1", deliveredAt: "2026-01-01" };
    expect(await delivery.importDelivery({ ...base, lines: [line] })).toEqual({ error: "Choose a product" });
    expect(
      await delivery.importDelivery({ ...base, lines: [{ ...line, productId: "p", expiresAt: "2026-02-31" }] }),
    ).toEqual({ error: "Enter a valid date" });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it("refuses a file that isn't a PDF", async () => {
    const form = new FormData();
    form.set("invoice", new File(["hello"], "x.pdf"));
    expect(await delivery.readInvoice(form)).toHaveProperty("error");
    expect(db.product.findMany).not.toHaveBeenCalled();
  });
});

describe("expiry dates", () => {
  const written = () => vi.mocked(db.stockItem.update).mock.calls[0][0].data;
  const passed = () => vi.mocked(db.stockItem.updateMany).mock.calls[0][0]!;

  beforeEach(() => {
    vi.mocked(db.stockItem.updateMany).mockResolvedValue({ count: 1 });
  });

  it("remembers that a pack carries no date", async () => {
    await inventory.setExpiry("s", { expiresAt: null, dateKind: null });
    expect(passed().data).toMatchObject({ expiresAt: null, dateKind: null, noDate: true });
  });

  it("clears that mark once a date is given, best before by default", async () => {
    await inventory.setExpiry("s", { expiresAt: "2027-01-05", dateKind: null });
    expect(passed().data).toMatchObject({ dateKind: "BEST_BEFORE", noDate: false, expiresAt: new Date("2027-01-05T00:00:00Z") });
  });

  it("refuses an impossible date", async () => {
    expect(await inventory.setExpiry("s", { expiresAt: "2027-02-31", dateKind: null })).toHaveProperty("error");
    expect(db.stockItem.updateMany).not.toHaveBeenCalled();
  });

  it("never overwrites what was said about the pack elsewhere", async () => {
    vi.mocked(db.stockItem.updateMany).mockResolvedValue({ count: 0 });
    expect(await inventory.setExpiry("s", { expiresAt: null, dateKind: null })).toEqual({
      error: "This pack was already dated.",
    });
    expect(passed().where).toEqual({ id: "s", expiresAt: null, noDate: false });
    expect(revalidatePath).toHaveBeenCalledWith("/inventory/dates");
  });

  it("editing a pack with a date clears the mark, without one leaves it alone", async () => {
    await inventory.updateStockItem("s", { location: "FRIDGE", expiresAt: "2027-01-05", dateKind: "USE_BY" });
    expect(written()).toMatchObject({ noDate: false });
    vi.mocked(db.stockItem.update).mockClear();
    await inventory.updateStockItem("s", { location: "FRIDGE", expiresAt: null, dateKind: null });
    expect(written()).not.toHaveProperty("noDate");
  });
});
