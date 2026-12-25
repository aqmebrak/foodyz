import type { PdfText } from "@/lib/carrefour-invoice";

/** Invented invoice with the layout of a real one (positions in PDF points). No real person or order. */

type Item = [ean: string, label: string[], ordered: number, delivered: number, remise?: boolean];
type Entry = string | Item;

const HEADER: PdfText[] = [
  { x: 23, y: 763.6, text: "CARREFOUR DRIVE" },
  { x: 23, y: 754.3, text: "RUE DU MAGASIN" },
  { x: 23, y: 735.6, text: "FRANCE" },
  { x: 402, y: 752.5, text: "CAMILLE EXEMPLE" },
  { x: 402, y: 744.4, text: "PLACE IMAGINAIRE" },
  { x: 24, y: 640.6, text: "Date de commande :" },
  { x: 105, y: 640.6, text: "01/02/2026" },
  { x: 24, y: 627.6, text: "Date de livraison :" },
  { x: 96, y: 627.6, text: "03/02/2026" },
  { x: 200, y: 640.6, text: "N° de commande :" },
  { x: 273, y: 640.6, text: "100000001" },
  { x: 200, y: 627.6, text: "N° de facture :" },
  { x: 258, y: 627.6, text: "TEST0001" },
];

function page(entries: Entry[], first: boolean): PdfText[] {
  const out = [...HEADER];
  if (first) out.push({ x: 32, y: 518.2, text: "13 articles réceptionnés conformément à votre commande" });
  out.push({ x: 34, y: 486.2, text: "Code EAN13" }, { x: 189, y: 486.2, text: "Libellé" }, { x: 341, y: 486.2, text: "Livrée" });
  let y = 451.7;
  for (const e of entries) {
    if (typeof e === "string") {
      out.push({ x: 24, y, text: e });
    } else {
      const [ean, label, ordered, delivered, remise] = e;
      out.push({ x: 22, y, text: ean });
      label.forEach((text, i) => out.push({ x: 98, y: y + ((label.length - 1) / 2 - i) * 9.3, text }));
      // Deliberately out of order, as in the real files.
      out.push({ x: 351, y, text: String(delivered) }, { x: 545, y, text: "3.58" }, { x: 452, y, text: "1.79" });
      if (remise) out.push({ x: 500, y, text: "0.40" });
      out.push({ x: 378, y, text: "5.5" }, { x: 412, y, text: "1.70" }, { x: 321, y, text: String(ordered) });
    }
    y -= 29;
  }
  out.push({ x: 23, y: 49.4, text: "Carrefour Drive - SNC au capital de 40 000 Euros" }, { x: 524, y: 31.2, text: "1 / 2" });
  return out;
}

export const EAN = {
  sponge: "3760000000017",
  flour: "3760000000024",
  compote: "3760000000031",
  salmon: "3760000000048",
  salmonOut: "3760000000055",
  kiwi: "3760000000062",
  cheese: "3760000000079",
  hummus: "3760000000086",
};

/** Printed twice, as on some real invoices. */
const BAGS: Item = ["9713236189234", ["Sacs réutilisables consignés Drive", "Nb sac(s) livré(s) 1.0 / Nb sac(s) rendu(s) 0.0"], 8, 1];

export const INVOICE_PAGES: PdfText[][] = [
  page(
    [
      "CONFORT DE LA MAISON",
      BAGS,
      "DROGUERIE",
      [EAN.sponge, ["Éponge LAVETOUT"], 1, 1],
      "EPICERIE",
      [EAN.flour, ["Farine De Blé T65 MOULIN"], 2, 2, true],
      [EAN.compote, ["Compote Pomme Poire Sans Sucres Ajoutés Bio", "BEN & MARTIN'S"], 1, 1],
      "FRUITS ET LEGUMES",
    ],
    true,
  ),
  page(
    [
      "FRUITS ET LEGUMES",
      [EAN.kiwi, ["Kiwi Hayward"], 4, 4],
      "CHARCUT.TRAITEUR",
      [EAN.cheese, ["Pecorino Romano A.O.P", "0.228 kg à 26.90/kg"], 1, 1],
      "P.L.S.",
      [EAN.hummus, ["Houmous Extra ATELIER POIS"], 1, 1],
      "POISSONNERIE",
      [EAN.salmonOut, ["Pavé de Saumon"], 4, 0],
      [EAN.salmon, ["Barq. 140g Paves de saumon fume"], 0, 2],
      BAGS,
    ],
    false,
  ),
];
