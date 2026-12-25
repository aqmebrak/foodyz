import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { getAllIngredients } from "@/actions/recipe";
import { AddStockClient } from "@/components/inventory/AddStockClient";
import { todayInParis } from "@/lib/expiry";

export const metadata: Metadata = { title: "Add food" };

export default async function AddStockPage() {
  const ingredients = await getAllIngredients();
  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-6 pt-3 md:py-8">
      <header className="mb-4 flex items-center gap-2">
        <Link
          href="/inventory"
          aria-label="Back to inventory"
          className="-ml-2 flex size-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-steam"
        >
          <ChevronLeft className="size-6" />
        </Link>
        <h1 className="font-display text-2xl font-bold text-ink">Add food</h1>
      </header>
      <AddStockClient ingredients={ingredients.map(({ id, name }) => ({ id, name }))} today={todayInParis()} />
    </div>
  );
}
