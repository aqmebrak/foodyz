import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { DatePass } from "@/components/inventory/DatePass";
import { todayInParis } from "@/lib/expiry";
import { getInventory } from "@/lib/inventory";

export const metadata: Metadata = { title: "Add dates" };

export default async function InventoryDatesPage() {
  const items = await getInventory();
  return (
    <div className="mx-auto w-full max-w-xl px-4 pb-6 pt-5 md:p-8">
      <div className="mb-4 flex items-center gap-2">
        <Link
          href="/inventory"
          aria-label="Back to inventory"
          className="-ml-2 flex size-11 items-center justify-center rounded-full text-ink hover:bg-basil-tint"
        >
          <ChevronLeft className="size-6" />
        </Link>
        <h1 className="font-display text-2xl font-bold text-ink">Add missing dates</h1>
      </div>
      <DatePass items={items} today={todayInParis()} />
    </div>
  );
}
