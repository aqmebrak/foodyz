import { describe, expect, it } from "vitest";

import { EAN, INVOICE_PAGES } from "@/__tests__/fixtures/carrefour-invoice";
import { guessLocation, isFoodSection, parseInvoice } from "@/lib/carrefour-invoice";

const invoice = parseInvoice(INVOICE_PAGES)!;
const line = (ean: string) => invoice.lines.find((l) => l.ean === ean);

describe("parseInvoice", () => {
  it("reads the invoice number, not the order number, and the delivery date", () => {
    expect(invoice).toMatchObject({ number: "TEST0001", deliveredAt: "2026-02-03" });
  });
  it("reads as many articles as the invoice announces, bags included", () => {
    expect(invoice.announced).toBe(13);
    expect(invoice.read).toBe(13);
  });
  it("leaves out bags and what wasn't delivered", () => {
    expect(invoice.lines.map((l) => l.ean)).toEqual([
      EAN.sponge, EAN.flour, EAN.compote, EAN.kiwi, EAN.cheese, EAN.hummus, EAN.salmon,
    ]);
  });
  it("keeps the delivered quantity of a replacement", () => {
    expect(line(EAN.salmon)).toMatchObject({ ordered: 0, delivered: 2, size: { packSize: 140, baseUnit: "GRAM" } });
  });
  it("joins two-line labels and splits the brand", () => {
    expect(line(EAN.compote)).toMatchObject({
      name: "Compote Pomme Poire Sans Sucres Ajoutés Bio",
      brand: "BEN & MARTIN'S",
    });
    expect(line(EAN.flour)).toMatchObject({ name: "Farine De Blé T65", brand: "MOULIN", delivered: 2 });
    expect(line(EAN.kiwi)).toMatchObject({ name: "Kiwi Hayward", brand: null });
  });
  it("reads the weight of food sold by weight", () => {
    expect(line(EAN.cheese)).toMatchObject({
      name: "Pecorino Romano A.O.P",
      weight: { packSize: 228, baseUnit: "GRAM" },
      size: null,
    });
  });
  it("carries sections over, without taking the address block for one", () => {
    expect(line(EAN.sponge)?.section).toBe("DROGUERIE");
    expect(line(EAN.kiwi)?.section).toBe("FRUITS ET LEGUMES");
    expect(line(EAN.hummus)?.section).toBe("P.L.S.");
  });
  it("returns null for another document", () => {
    expect(parseInvoice([])).toBeNull();
    expect(parseInvoice([[{ x: 10, y: 10, text: "Hello" }]])).toBeNull();
    expect(parseInvoice([INVOICE_PAGES[0].filter((t) => !t.text.startsWith("N° de facture"))])).toBeNull();
  });
});

describe("sections", () => {
  it("knows what isn't food", () => {
    expect(isFoodSection("PARFUMERIE HYGIENE")).toBe(false);
    expect(isFoodSection("P.L.S.")).toBe(true);
    expect(isFoodSection("SOMETHING NEW")).toBe(true);
  });
  it("guesses where it goes", () => {
    expect(guessLocation("P.L.S.", "Skyr")).toBe("FRIDGE");
    expect(guessLocation("P.L.S.", "Glaces Cônes Mini")).toBe("FREEZER");
    expect(guessLocation("EPICERIE", "Riz")).toBe("CUPBOARD");
  });
});
