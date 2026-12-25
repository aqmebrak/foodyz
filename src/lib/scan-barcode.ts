import type { ReaderOptions } from "zxing-wasm/reader";

import { normalizeBarcode } from "@/lib/barcode";

const OPTIONS: ReaderOptions = {
  formats: ["EAN13", "EAN8", "UPCA", "UPCE"],
  tryHarder: true,
  maxNumberOfSymbols: 1,
};

let reader: Promise<typeof import("zxing-wasm/reader")> | null = null;

/** Loads the decoder once, with its WebAssembly file served by us instead of the default CDN. */
function loadReader() {
  reader ??= import("zxing-wasm/reader")
    .then(async (mod) => {
      const url = new URL("zxing-wasm/reader/zxing_reader.wasm", import.meta.url).href;
      await mod.prepareZXingModule({
        overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? url : prefix + path) },
        fireImmediately: true,
      });
      return mod;
    })
    .catch((e) => {
      reader = null; // let the next attempt retry the download
      throw e;
    });
  return reader;
}

export async function decodeBarcode(input: ImageData | Blob): Promise<string | null> {
  const { readBarcodes } = await loadReader();
  const [hit] = await readBarcodes(input, OPTIONS);
  return hit?.text ? normalizeBarcode(hit.text) : null;
}
