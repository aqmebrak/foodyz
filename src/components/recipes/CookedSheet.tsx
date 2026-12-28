"use client";

import { Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { cookRecipe, undoCook } from "@/actions/inventory";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { type IngredientAvailability, proposeDeductions, type StockPack } from "@/lib/recipe-availability";
import { formatStock } from "@/lib/units";

const UNIT_LABEL = { GRAM: "g", MILLILITRE: "mL", PIECE: "pcs" } as const;

interface CookedSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recipeId: string;
  servings: number;
  items: IngredientAvailability[];
  stock: Map<string, StockPack[]>;
}

/** Confirms what cooking took from the inventory. Nothing is deducted without this step. */
export function CookedSheet({ open, onOpenChange, ...rest }: CookedSheetProps) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} direction="bottom">
      <DrawerContent className="mx-auto max-h-[88dvh]! max-w-xl">
        {open && <CookedForm {...rest} onClose={() => onOpenChange(false)} />}
      </DrawerContent>
    </Drawer>
  );
}

function CookedForm({
  recipeId,
  servings,
  items,
  stock,
  onClose,
}: Omit<CookedSheetProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const deductions = useMemo(() => proposeDeductions(items, stock), [items, stock]);
  const [amounts, setAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(deductions.map((d) => [d.pack.id, d.amount === null ? "" : String(d.amount)])),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const used: Array<{ stockItemId: string; amount: number }> = [];
    for (const { pack } of deductions) {
      const text = (amounts[pack.id] ?? "").trim().replace(",", ".");
      const amount = Number(text || 0);
      if (!Number.isFinite(amount) || amount < 0) return setError(`Check the amount for ${pack.productName}.`);
      if (amount > pack.remaining + 1e-6) {
        return setError(`Only ${formatStock(pack.remaining, pack)} of ${pack.productName} left.`);
      }
      if (amount > 0) used.push({ stockItemId: pack.id, amount });
    }
    setError(null);
    setSaving(true);
    try {
      const result = await cookRecipe({ recipeId, servings, used });
      if ("error" in result) {
        setError(result.error);
        setSaving(false);
        return;
      }
      toast.success("Inventory updated", {
        action: {
          label: "Undo",
          onClick: () => {
            void undoCook(result.eventId).then((r) =>
              r.error ? toast.error(r.error) : toast.success("Put back in the inventory"),
            );
          },
        },
      });
      onClose();
    } catch {
      setError("Could not save. Check your connection and try again.");
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="px-4 pb-2 pt-4">
        <DrawerTitle className="font-display text-xl font-semibold text-ink">What did you use?</DrawerTitle>
        <DrawerDescription className="mt-0.5 text-sm text-ink/70">
          {`For ${servings} ${servings === 1 ? "serving" : "servings"}. Correct anything that differs.`}
        </DrawerDescription>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4">
        {deductions.length === 0 ? (
          <p className="py-6 text-base text-ink/70">None of these ingredients are in your inventory.</p>
        ) : (
          <ul className="divide-y divide-steam">
            {deductions.map(({ pack, amount }) => (
              <li key={pack.id} className="flex items-center gap-3 py-3">
                <label htmlFor={`used-${pack.id}`} className="min-w-0 flex-1">
                  <span className="block text-base font-medium leading-snug text-ink">{pack.productName}</span>
                  <span className="block text-sm text-muted-foreground">
                    {`${formatStock(pack.remaining, pack)} left`}
                    {amount === null && ". The recipe can't say how much"}
                  </span>
                </label>
                {pack.packSize === null ? (
                  <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-base text-ink">
                    <input
                      id={`used-${pack.id}`}
                      type="checkbox"
                      checked={!!amounts[pack.id]}
                      onChange={(e) =>
                        setAmounts((a) => ({ ...a, [pack.id]: e.target.checked ? String(pack.remaining) : "" }))
                      }
                      className="size-6 accent-basil"
                    />
                    Used up
                  </label>
                ) : (
                  <span className="flex shrink-0 items-center gap-2">
                    <input
                      id={`used-${pack.id}`}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0"
                      value={amounts[pack.id] ?? ""}
                      onChange={(e) => setAmounts((a) => ({ ...a, [pack.id]: e.target.value }))}
                      className="h-11 w-24 rounded-lg border border-control bg-card px-3 text-right text-base tabular-nums text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-basil"
                    />
                    <span className="w-8 text-sm text-muted-foreground">{UNIT_LABEL[pack.baseUnit]}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="border-t border-steam px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3">
        {error && (
          <p role="alert" className="mb-2 text-sm text-paprika">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={saving || deductions.length === 0}
          className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-basil text-base font-semibold text-on-basil hover:bg-basil/90 disabled:cursor-default disabled:opacity-60"
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          {saving ? "Saving…" : "Update inventory"}
        </button>
      </div>
    </form>
  );
}
