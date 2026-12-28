"use client";

import { Link2Off, ScanBarcode, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { StorageLocation } from "@prisma/client";

import type { Ingredient } from "@/components/admin/RecipeForm/types";
import { DatePass } from "@/components/inventory/DatePass";
import { IncompleteNotice } from "@/components/inventory/IncompleteNotice";
import { OffCredit } from "@/components/inventory/OffCredit";
import { ProductThumb } from "@/components/inventory/ProductThumb";
import { StockItemSheet } from "@/components/inventory/StockItemSheet";
import {
  datePassQueue,
  EXPIRY_GROUP_LABEL,
  EXPIRY_GROUPS,
  type ExpiryGroup,
  expiryGroup,
  expiryLabel,
} from "@/lib/expiry";
import type { InventoryItem } from "@/lib/inventory";
import { formatStock } from "@/lib/units";
import { cn, normalizeStr } from "@/lib/utils";
import { LOCATION_LABEL, LOCATIONS } from "@/lib/validations/inventory";

type Filter = StorageLocation | "ALL" | "UNLINKED";

const DUE_PILL: Record<ExpiryGroup, string> = {
  expired: "rounded-lg bg-paprika-tint px-2.5 py-1.5 font-bold text-paprika",
  soon: "rounded-lg bg-paprika-tint px-2.5 py-1.5 font-bold text-paprika",
  week: "rounded-lg bg-caramel-tint px-2.5 py-1.5 font-bold text-caramel",
  later: "text-muted-foreground",
  none: "text-muted-foreground",
};

interface InventoryClientProps {
  items: InventoryItem[];
  ingredients: Ingredient[];
  today: string;
  incomplete: number;
  initialFilter?: "UNLINKED";
}

export function InventoryClient({ items, ingredients, today, incomplete, initialFilter }: InventoryClientProps) {
  const [filter, setFilter] = useState<Filter>(initialFilter ?? "ALL");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const unlinked = items.filter((i) => !i.product.ingredientId).length;
  const undated = datePassQueue(items).length;
  // The last unlinked product was just linked: fall back to the full list.
  const active: Filter = filter === "UNLINKED" && unlinked === 0 ? "ALL" : filter;

  const groups = useMemo(() => {
    const q = normalizeStr(query.trim());
    const shown = items.filter((i) => {
      if (active === "UNLINKED" ? i.product.ingredientId : active !== "ALL" && i.location !== active) return false;
      return !q || normalizeStr(`${i.product.name} ${i.product.brand ?? ""}`).includes(q);
    });
    return EXPIRY_GROUPS.map((g) => ({
      group: g,
      items: shown.filter((i) => expiryGroup(i.expiresAt, today) === g),
    })).filter((g) => g.items.length > 0);
  }, [items, active, query, today]);

  const filters: Array<{ value: Filter; label: string }> = [
    { value: "ALL", label: "All" },
    ...LOCATIONS.map((l) => ({ value: l, label: LOCATION_LABEL[l] })),
    ...(unlinked > 0 ? [{ value: "UNLINKED" as const, label: `Not linked (${unlinked})` }] : []),
  ];

  return (
    <div className={cn("mx-auto w-full px-4 pb-6 pt-5 md:p-8", undated > 0 ? "max-w-3xl lg:max-w-6xl" : "max-w-3xl")}>
      <div className={cn(undated > 0 && "lg:flex lg:items-start lg:gap-7")}>
      <div className="min-w-0 flex-1">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">Inventory</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">{`${items.length} ${items.length === 1 ? "pack" : "packs"} at home`}</p>
        </div>
        <Link
          href="/inventory/add"
          className="flex h-12 shrink-0 items-center gap-2 rounded-lg bg-basil px-5 text-base font-semibold text-on-basil hover:bg-basil/90"
        >
          <ScanBarcode className="size-5" />
          Add food
        </Link>
      </div>

      {incomplete > 0 && <IncompleteNotice count={incomplete} />}

      {undated > 0 && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-control bg-card px-4 py-2.5 lg:hidden">
          <span className="text-sm font-bold text-ink">
            {undated === 1 ? "1 pack has no date" : `${undated} packs have no date`}
          </span>
          <Link
            href="/inventory/dates"
            className="flex h-11 shrink-0 items-center rounded-lg border border-control px-4 text-sm font-bold text-ink hover:bg-basil-tint"
          >
            Add dates
          </Link>
        </div>
      )}

      {items.length === 0 ? (
        <div className="py-20 text-center">
          <p className="font-display text-xl font-semibold text-ink">Nothing in stock yet</p>
          <p className="mt-1 text-base text-ink/70">Scan what is in your fridge, freezer and cupboards.</p>
          <Link
            href="/inventory/import"
            className="mt-4 inline-flex h-12 items-center rounded-lg border border-control bg-card px-5 text-base font-medium text-ink hover:bg-steam/50"
          >
            Import a Carrefour Drive invoice
          </Link>
        </div>
      ) : (
        <>
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your food"
              aria-label="Search your food"
              className="h-12 w-full rounded-lg border border-control bg-card pl-12 pr-4 text-base text-ink outline-none placeholder:text-muted-foreground focus-visible:border-basil focus-visible:ring-[3px] focus-visible:ring-basil/30"
            />
          </div>
          <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
            {filters.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={active === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "h-11 shrink-0 cursor-pointer rounded-full border px-4 text-sm font-medium",
                  active === f.value ? "border-basil bg-basil text-on-basil" : "border-control bg-card text-ink",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {groups.length === 0 && <p className="py-16 text-center text-base text-ink/70">Nothing matches.</p>}
          {groups.map(({ group, items: list }) => (
            <section key={group} aria-labelledby={`group-${group}`} className="mt-5">
              <h2
                id={`group-${group}`}
                className={cn("mb-1 text-sm font-semibold", group === "expired" ? "text-paprika" : "text-ink/70")}
              >
                {EXPIRY_GROUP_LABEL[group]}
              </h2>
              <ul className="divide-y divide-steam rounded-2xl border border-steam bg-card">
                {list.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setOpenId(item.id)}
                      className="flex min-h-16 w-full cursor-pointer items-center gap-3 px-3 py-2 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-basil"
                    >
                      <ProductThumb name={item.product.name} imageUrl={item.product.imageUrl} />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-base font-medium leading-snug text-ink">{item.product.name}</span>
                        <span className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                          {`${formatStock(item.remaining, item.product)} · ${LOCATION_LABEL[item.location]}`}
                          {!item.product.ingredientId && (
                            <Link2Off role="img" aria-label="Not linked to a recipe ingredient" className="size-3.5" />
                          )}
                        </span>
                      </span>
                      <span
                        className={cn(
                          // On the narrowest phones a long label wraps rather than crush the name.
                          "shrink-0 text-right text-sm font-medium max-[374px]:max-w-24 max-[374px]:text-center",
                          DUE_PILL[group],
                        )}
                      >
                        {expiryLabel(item, today)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <OffCredit className="mt-6" />
        </>
      )}
      </div>

      {undated > 0 && (
        <aside
          aria-label="Add missing dates"
          className="sticky top-6 hidden w-[340px] shrink-0 rounded-lg border border-steam bg-card p-5 lg:block"
        >
          <h2 className="mb-2 font-display text-xl font-bold text-ink">Add missing dates</h2>
          <DatePass items={items} today={today} />
        </aside>
      )}
      </div>

      <StockItemSheet
        item={items.find((i) => i.id === openId) ?? null}
        ingredients={ingredients}
        today={today}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}
