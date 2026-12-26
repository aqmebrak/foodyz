"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { StorageLocation } from "@prisma/client";

import { removeStock, setRemaining, updateProduct, updateStockItem } from "@/actions/inventory";
import type { Ingredient } from "@/components/admin/RecipeForm/types";
import {
  ExpiryField,
  type ExpiryValue,
  inputClass,
  labelClass,
  LocationPicker,
  parseAmount,
  primaryButton,
  ProductFields,
  type ProductValue,
  secondaryButton,
} from "@/components/inventory/fields";
import { OffCredit } from "@/components/inventory/OffCredit";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import type { InventoryItem } from "@/lib/inventory";
import { formatStock } from "@/lib/units";
import { cn } from "@/lib/utils";

const UNIT_LABEL = { GRAM: "g", MILLILITRE: "mL", PIECE: "pieces" } as const;

interface StockItemSheetProps {
  item: InventoryItem | null;
  ingredients: Ingredient[];
  today: string;
  onClose: () => void;
}

export function StockItemSheet({ item, ingredients, today, onClose }: StockItemSheetProps) {
  return (
    <Drawer open={!!item} onOpenChange={(o) => !o && onClose()} direction="bottom">
      <DrawerContent className="mx-auto max-h-[88dvh]! max-w-xl">
        {item && <SheetBody key={item.id} item={item} ingredients={ingredients} today={today} onClose={onClose} />}
      </DrawerContent>
    </Drawer>
  );
}

function SheetBody({ item, ingredients: initialIngredients, today, onClose }: StockItemSheetProps & { item: InventoryItem }) {
  const { product } = item;
  const [ingredients, setIngredients] = useState(initialIngredients);
  const [left, setLeft] = useState("");
  const [location, setLocation] = useState<StorageLocation>(item.location);
  const [expiry, setExpiry] = useState<ExpiryValue>({
    expiresAt: item.expiresAt ?? "",
    dateKind: item.dateKind ?? "USE_BY",
  });
  const [fields, setFields] = useState<ProductValue>({
    name: product.name,
    brand: product.brand ?? "",
    packSize: product.packSize === null ? "" : String(product.packSize),
    baseUnit: product.packSize === null ? "GRAM" : product.baseUnit,
    ingredientId: product.ingredientId ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<{ error?: string }>, done: string) {
    setError(null);
    setBusy(true);
    try {
      const result = await action();
      if (result.error) {
        setError(result.error);
        setBusy(false);
        return;
      }
      toast.success(done);
      onClose();
    } catch {
      setError("Could not save. Check your connection and try again.");
      setBusy(false);
    }
  }

  function saveLeft() {
    const amount = Number(left.trim().replace(",", "."));
    if (!left.trim() || !Number.isFinite(amount) || amount < 0) return setError("Enter how much is left.");
    void run(() => setRemaining(item.id, { left: amount, reason: "CONSUMED" }), "Stock updated");
  }

  function saveDetails() {
    const packSize = parseAmount(fields.packSize);
    if (!fields.name.trim()) return setError("Give the product a name.");
    if (fields.packSize.trim() && packSize === null) return setError("The pack amount must be a number.");
    void run(async () => {
      const stock = await updateStockItem(item.id, {
        location,
        expiresAt: expiry.expiresAt || null,
        dateKind: expiry.expiresAt ? expiry.dateKind : null,
      });
      if (stock.error) return stock;
      return updateProduct(product.id, {
        name: fields.name,
        brand: fields.brand.trim() || null,
        packSize,
        baseUnit: fields.baseUnit,
        ingredientId: fields.ingredientId || null,
      });
    }, "Saved");
  }

  return (
    <>
      <div className="px-4 pb-3 pt-4">
        <DrawerTitle className="font-display text-xl font-semibold text-ink">{product.name}</DrawerTitle>
        <DrawerDescription className="mt-0.5 text-sm text-ink/70">
          {[product.brand, `${formatStock(item.remaining, product)} left`].filter(Boolean).join(" · ")}
        </DrawerDescription>
      </div>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        {error && (
          <p role="alert" className="text-sm text-paprika">
            {error}
          </p>
        )}

        <div className="flex gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => setRemaining(item.id, { left: 0, reason: "CONSUMED" }), "Marked as used up")}
            className={primaryButton}
          >
            Used up
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => setRemaining(item.id, { left: 0, reason: "DISCARDED" }), "Marked as thrown away")}
            className={secondaryButton}
          >
            Threw away
          </button>
        </div>

        {product.packSize !== null && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveLeft();
            }}
          >
            <label htmlFor="stock-left" className={labelClass}>
              {`Amount left (${UNIT_LABEL[product.baseUnit]})`}
            </label>
            <div className="flex gap-2">
              <input
                id="stock-left"
                inputMode="decimal"
                autoComplete="off"
                value={left}
                onChange={(e) => setLeft(e.target.value)}
                placeholder={String(Math.round(item.remaining * 100) / 100)}
                className={inputClass}
              />
              <button type="submit" disabled={busy || !left.trim()} className={cn(secondaryButton, "w-28 shrink-0")}>
                Update
              </button>
            </div>
          </form>
        )}

        <details className="group rounded-xl border border-steam bg-card" open={!product.ingredientId}>
          <summary className="flex min-h-12 cursor-pointer items-center px-4 text-base font-medium text-ink">
            Edit details
          </summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveDetails();
            }}
            className="space-y-5 px-4 pb-4 pt-1"
          >
            <ExpiryField value={expiry} onChange={setExpiry} today={today} />
            <LocationPicker value={location} onChange={setLocation} />
            <ProductFields
              value={fields}
              onChange={setFields}
              ingredients={ingredients}
              onIngredientCreated={(i) => setIngredients((l) => [...l, i])}
              unitLocked={product.packSize !== null}
            />
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              Save details
            </button>
          </form>
        </details>

        <button
          type="button"
          disabled={busy}
          onClick={() => void run(() => removeStock([item.id]), "Removed")}
          className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-paprika underline-offset-4 hover:underline"
        >
          <Trash2 className="size-4" />
          Added by mistake: remove
        </button>
        {product.barcode && <OffCredit barcode={product.imageUrl ? product.barcode : null} />}
      </div>
    </>
  );
}
