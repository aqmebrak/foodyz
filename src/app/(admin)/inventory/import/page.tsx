import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { getAllIngredients } from "@/actions/recipe";
import { ImportInvoiceClient } from "@/components/inventory/ImportInvoiceClient";

export const metadata: Metadata = { title: "Import an invoice" };

export default async function ImportInvoicePage() {
  const ingredients = await getAllIngredients();
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-6 pt-3 md:py-8">
      <header className="mb-4 flex items-center gap-2">
        <Link
          href="/inventory"
          aria-label="Back to inventory"
          className="-ml-2 flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-steam"
        >
          <ChevronLeft className="size-6" />
        </Link>
        <h1 className="font-display text-2xl font-bold text-ink">Import an invoice</h1>
      </header>
      <ImportInvoiceClient ingredients={ingredients.map(({ id, name }) => ({ id, name }))} />
    </div>
  );
}
