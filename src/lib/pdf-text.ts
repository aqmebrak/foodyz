import type { PdfText } from "@/lib/carrefour-invoice";

const MAX_PAGES = 30;

/** Text of every page with its position. Throws when the file isn't a readable PDF. */
export async function readPdfText(data: Uint8Array): Promise<PdfText[][]> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(data);
  try {
    if (pdf.numPages > MAX_PAGES) throw new Error("Too many pages");
    const pages: PdfText[][] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const content = await (await pdf.getPage(n)).getTextContent();
      pages.push(
        content.items.flatMap((i) =>
          "str" in i && i.str.trim() ? [{ x: i.transform[4], y: i.transform[5], text: i.str }] : [],
        ),
      );
    }
    return pages;
  } finally {
    await pdf.loadingTask.destroy();
  }
}
