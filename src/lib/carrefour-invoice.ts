import type { StorageLocation } from "@prisma/client";

import { type PackAmount, parseQuantityText } from "@/lib/units";

/** A piece of text on a PDF page. `y` grows upwards, as in the PDF itself. */
export interface PdfText {
  x: number;
  y: number;
  text: string;
}

export interface InvoiceLine {
  ean: string;
  name: string;
  brand: string | null;
  section: string;
  ordered: number;
  delivered: number;
  /** Weight of this very pack, for food sold by weight ("0.228 kg à 26.90/kg"). */
  weight: PackAmount | null;
  /** Pack amount written in the label ("Barq. 140g ..."). */
  size: PackAmount | null;
}

export interface Invoice {
  number: string;
  /** ISO date. */
  deliveredAt: string;
  /** Article count printed on the invoice, bags included. */
  announced: number | null;
  /** Articles found by the parser, bags included: differs from `announced` when a line was missed. */
  read: number;
  /** Everything delivered, bags excluded. */
  lines: InvoiceLine[];
}

const NOT_FOOD = [
  "ANIMALERIE",
  "BAZAR",
  "BRICOLAGE",
  "CONFORT DE LA MAISON",
  "DROGUERIE",
  "HYGIENE",
  "JARDIN",
  "LIBRAIRIE",
  "PAPETERIE",
  "PARFUMERIE",
  "TEXTILE",
];
const FRESH = ["P.L.S", "CHARCUT", "BOUCHERIE", "POISSONNERIE", "FROMAGE", "FRUITS ET LEGUMES", "CREMERIE", "TRAITEUR"];

const BAG = /sacs? réutilisables?/i;
const WEIGHT = /^(\d+(?:[.,]\d+)?)\s*(kg|g)\s+à\s/i;

// Text columns of the invoice, in PDF points. Numbers are read left to right after the label.
const LABEL_X = 90;
const NUMBERS_X = 310;
/** A two-line label is centred on its barcode: its lines sit about 5 points above and below. */
const LABEL_REACH = 14;
const SAME_ROW = 2;

export function isFoodSection(section: string): boolean {
  return !NOT_FOOD.some((s) => section.includes(s));
}

export function isProduceSection(section: string): boolean {
  return section.includes("FRUITS ET LEGUMES");
}

/** The invoice files frozen food with fresh food, so only the label can tell. */
export function guessLocation(section: string, name: string): StorageLocation {
  if (section.includes("SURGEL") || /\b(?:surgelée?s?|glaces?|sorbets?)\b/i.test(name)) return "FREEZER";
  return FRESH.some((s) => section.includes(s)) ? "FRIDGE" : "CUPBOARD";
}

/** Quality marks in capitals that open some brand runs: "Riz Long IGP REFLETS DE FRANCE". */
const MARK = /^(?:AOP|AOC|IGP|ASC|MSC|FSC|UHT|MG|BIO|FQC|A\.O\.P)$/;

/** "Houmous Extra ATELIER BLINI" -> name + brand: the brand is the run of capitals at the end. */
function splitBrand(label: string): { name: string; brand: string | null } {
  const words = label.split(" ");
  let start = words.length;
  while (start > 1 && /^[\p{Lu}.'&-]+$/u.test(words[start - 1])) start--;
  while (start < words.length && MARK.test(words[start])) start++;
  const brand = words.slice(start).join(" ");
  return brand.length > 1 ? { name: words.slice(0, start).join(" "), brand } : { name: label, brand: null };
}

function isoDate(french: string | undefined): string | null {
  const m = french?.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** Reads the value printed to the right of a heading, such as "N° de facture :". */
function valueOf(page: PdfText[], heading: RegExp): string | undefined {
  const h = page.find((t) => heading.test(t.text));
  if (!h) return undefined;
  const inline = h.text.split(":")[1]?.trim();
  if (inline) return inline;
  return page
    .filter((t) => Math.abs(t.y - h.y) <= SAME_ROW && t.x > h.x)
    .sort((a, b) => a.x - b.x)[0]
    ?.text.trim();
}

function number(text: string): number {
  return Number(text.trim().replace(",", "."));
}

/** Reads a Carrefour Drive invoice. Null when the pages aren't one. */
export function parseInvoice(pages: PdfText[][]): Invoice | null {
  const first = pages[0] ?? [];
  const invoiceNumber = valueOf(first, /^N° de facture/i);
  const deliveredAt = isoDate(valueOf(first, /^Date de livraison/i));
  if (!invoiceNumber || !deliveredAt || !first.some((t) => /carrefour/i.test(t.text))) return null;

  const count = first.map((t) => t.text.match(/^(\d+) articles? réceptionnés?/i)?.[1]).find(Boolean);
  const lines: InvoiceLine[] = [];
  let section = "";
  let read = 0;
  let bags = 0;

  for (const page of pages) {
    // The address block above the first table header is in capitals too: it must not read as a section.
    const top = Math.max(...page.filter((t) => /^Code EAN/i.test(t.text)).map((t) => t.y), -Infinity);
    const body = page.filter((t) => t.y < top).sort((a, b) => b.y - a.y);
    const codes = body.filter((t) => t.x < LABEL_X && /^\d{8,14}$/.test(t.text.trim()));
    const labels = body.filter((t) => t.x >= LABEL_X && t.x < NUMBERS_X);

    for (const t of body) {
      const text = t.text.trim();
      if (t.x >= LABEL_X) continue;
      if (/^\p{Lu}[\p{Lu} ./&'-]{3,}$/u.test(text)) section = text;
      if (!codes.includes(t)) continue;

      const numbers = body
        .filter((n) => n.x >= NUMBERS_X && Math.abs(n.y - t.y) <= SAME_ROW)
        .sort((a, b) => a.x - b.x)
        .map((n) => number(n.text));
      const [ordered, delivered] = numbers;
      if (!Number.isInteger(ordered) || !Number.isInteger(delivered)) continue;

      let weight: PackAmount | null = null;
      const parts: string[] = [];
      for (const l of labels) {
        const reach = Math.abs(l.y - t.y);
        if (reach > LABEL_REACH || codes.some((c) => Math.abs(l.y - c.y) < reach)) continue;
        const w = l.text.trim().match(WEIGHT);
        if (w) weight = parseQuantityText(`${w[1]} ${w[2]}`);
        else parts.push(l.text.trim());
      }
      const label = parts.join(" ").replace(/\s+/g, " ");
      if (!label || delivered <= 0) continue;
      if (BAG.test(label)) {
        // Some invoices print the bags twice: on their shelf's page and again at the end.
        bags = Math.max(bags, delivered);
        continue;
      }
      read += delivered;
      lines.push({
        ean: text,
        ...splitBrand(label),
        section,
        ordered,
        delivered,
        weight,
        size: parseQuantityText(label),
      });
    }
  }
  return { number: invoiceNumber, deliveredAt, announced: count ? Number(count) : null, read: read + bags, lines };
}
