"use client";

import { Check, CircleAlert, CircleCheck, CircleDashed } from "lucide-react";

import type { IngredientStatus } from "@/lib/recipe-availability";
import { cn, unitLabel } from "@/lib/utils";

const STOCK_NOTE: Record<Exclude<IngredientStatus, "staple">, { label: string; icon: typeof Check; className: string }> = {
  have: { label: "At home", icon: CircleCheck, className: "text-basil" },
  check: { label: "At home, check the amount", icon: CircleAlert, className: "text-ink/70" },
  short: { label: "Not enough", icon: CircleDashed, className: "text-paprika" },
  missing: { label: "Missing", icon: CircleDashed, className: "text-paprika" },
};

function StockNote({ status }: { status: IngredientStatus | undefined }) {
  if (!status || status === "staple") return null;
  const { label, icon: Icon, className } = STOCK_NOTE[status];
  return (
    <span className={cn("flex items-center gap-1 text-sm", className)}>
      <Icon className="size-3.5 shrink-0" />
      {label}
    </span>
  );
}

export interface ChecklistIngredient {
  id: string;
  ingredientId: string;
  quantity: number;
  notes: string | null;
  ingredient: { name: string; alwaysHave: boolean };
  unit: { name: string; abbreviation: string } | null;
}

interface IngredientChecklistProps {
  ingredients: ChecklistIngredient[];
  checked: Set<string>;
  onToggle: (id: string) => void;
  formatQty: (n: number) => string;
  /** Inventory status per ingredient id; omit to hide it. */
  statuses?: Map<string, IngredientStatus>;
}

export function IngredientChecklist({
  ingredients,
  checked,
  onToggle,
  formatQty,
  statuses,
}: IngredientChecklistProps) {
  return (
    <ul className="flex flex-col divide-y divide-steam">
      {ingredients.map((item) => {
        const isChecked = checked.has(item.id);
        const unit = unitLabel(item.unit);
        const quantity =
          item.quantity !== 0 ? `${formatQty(item.quantity)}${unit ? ` ${unit}` : ""}` : "";
        return (
          <li key={item.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={isChecked}
              onClick={() => onToggle(item.id)}
              className="flex min-h-12 w-full cursor-pointer items-start gap-3 py-3 text-left"
            >
              <span
                className={cn(
                  "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors",
                  isChecked ? "border-basil bg-basil text-on-basil" : "border-control bg-card",
                )}
              >
                {isChecked && <Check className="size-4" strokeWidth={3} />}
              </span>
              <span
                className={cn(
                  "w-20 shrink-0 text-right text-base font-semibold tabular-nums text-ink",
                  isChecked && "text-ink/40 line-through",
                )}
              >
                {quantity}
              </span>
              <span className={cn("min-w-0 flex-1 text-base leading-snug text-ink", isChecked && "text-muted-foreground")}>
                <span className={cn(isChecked && "line-through")}>{item.ingredient.name}</span>
                {item.notes && (
                  <span className="block text-sm text-muted-foreground">{item.notes}</span>
                )}
                <StockNote status={statuses?.get(item.ingredientId)} />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
