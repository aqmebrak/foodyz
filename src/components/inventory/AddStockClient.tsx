"use client";

import { FileText, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import type { StorageLocation } from "@prisma/client";

import { addStock, lookupBarcode, removeStock } from "@/actions/inventory";
import type { Ingredient } from "@/components/admin/RecipeForm/types";
import { BarcodeScanner } from "@/components/inventory/BarcodeScanner";
import {
  ExpiryField,
  type ExpiryValue,
  inputClass,
  labelClass,
  LocationPicker,
  PackStepper,
  parseAmount,
  primaryButton,
  ProductFields,
  type ProductValue,
  secondaryButton,
} from "@/components/inventory/fields";
import { ProductThumb } from "@/components/inventory/ProductThumb";
import type { KnownProduct } from "@/lib/inventory-server";
import { NO_NUTRITION, nutritionOf, type ProductDraft } from "@/lib/open-food-facts";
import { formatAmount } from "@/lib/units";
import { cn } from "@/lib/utils";

type Target =
  | { kind: "known"; product: KnownProduct }
  | { kind: "new"; barcode: string | null; draft: ProductDraft | null; lookedUp: boolean; notice: string | null };

const EMPTY_DRAFT: ProductDraft = {
  name: "",
  brand: null,
  imageUrl: null,
  packSize: null,
  baseUnit: "GRAM",
  packs: 1,
  ...NO_NUTRITION,
};

interface AddStockClientProps {
  ingredients: Ingredient[];
  today: string;
}

export function AddStockClient({ ingredients: initialIngredients, today }: AddStockClientProps) {
  const [ingredients, setIngredients] = useState(initialIngredients);
  const [target, setTarget] = useState<Target | null>(null);
  const [typed, setTyped] = useState("");
  const [looking, setLooking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function lookUp(raw: string) {
    setError(null);
    setLooking(true);
    try {
      const result = await lookupBarcode(raw);
      if ("error" in result) {
        setError(result.error);
      } else if (result.status === "known") {
        setTarget({ kind: "known", product: result.product });
      } else if (result.status === "found") {
        setTarget({ kind: "new", barcode: result.barcode, draft: result.draft, lookedUp: true, notice: null });
      } else if (result.status === "store_code") {
        setTarget({
          kind: "new",
          barcode: null,
          draft: null,
          lookedUp: false,
          notice: "This label was printed by the shop, so it can't be looked up. Enter the product yourself.",
        });
      } else {
        setTarget({
          kind: "new",
          barcode: result.barcode,
          draft: null,
          lookedUp: result.status === "not_found",
          notice:
            result.status === "not_found"
              ? "New product: nobody has described it yet. Enter it once and it will be known next time."
              : "The product database didn't answer. Enter it once and it will be known next time.",
        });
      }
    } catch {
      setError("Could not look it up. Check your connection and try again.");
    } finally {
      setLooking(false);
    }
  }

  function reset() {
    setTarget(null);
    setTyped("");
    setError(null);
  }

  if (target) {
    return (
      <StockForm
        target={target}
        today={today}
        ingredients={ingredients}
        onIngredientCreated={(i) => setIngredients((l) => [...l, i])}
        onDone={reset}
      />
    );
  }

  return (
    <div className="space-y-4">
      {looking ? (
        <p role="status" className="flex h-40 items-center justify-center gap-2 text-base text-ink/70">
          <Loader2 className="size-5 animate-spin" /> Looking up the product…
        </p>
      ) : (
        <BarcodeScanner onDetected={(code) => void lookUp(code)} />
      )}
      {error && (
        <p role="alert" className="text-sm text-paprika">
          {error}
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (typed.trim() && !looking) void lookUp(typed);
        }}
      >
        <label htmlFor="barcode" className={labelClass}>
          Or type the barcode
        </label>
        <div className="flex gap-2">
          <input
            id="barcode"
            inputMode="numeric"
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            className={inputClass}
          />
          <button type="submit" disabled={looking || !typed.trim()} className={cn(primaryButton, "w-28 shrink-0")}>
            Look up
          </button>
        </div>
      </form>
      <button
        type="button"
        disabled={looking}
        onClick={() => setTarget({ kind: "new", barcode: null, draft: null, lookedUp: false, notice: null })}
        className={secondaryButton}
      >
        Add without a barcode
      </button>
      <Link href="/inventory/import" className={secondaryButton}>
        <FileText className="size-5" />
        Import a Carrefour Drive invoice
      </Link>
    </div>
  );
}

interface StockFormProps {
  target: Target;
  today: string;
  ingredients: Ingredient[];
  onIngredientCreated: (i: Ingredient) => void;
  onDone: () => void;
}

function StockForm({ target, today, ingredients, onIngredientCreated, onDone }: StockFormProps) {
  const known = target.kind === "known" ? target.product : null;
  const draft = target.kind === "new" ? (target.draft ?? EMPTY_DRAFT) : EMPTY_DRAFT;
  const [product, setProduct] = useState<ProductValue>({
    name: draft.name,
    brand: draft.brand ?? "",
    packSize: draft.packSize === null ? "" : String(draft.packSize),
    baseUnit: draft.packSize === null ? "GRAM" : draft.baseUnit,
    ingredientId: "",
  });
  const [packs, setPacks] = useState(draft.packs);
  const [location, setLocation] = useState<StorageLocation>(known?.defaultLocation ?? "FRIDGE");
  const [expiry, setExpiry] = useState<ExpiryValue>({ expiresAt: "", dateKind: "USE_BY" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const packSize = parseAmount(product.packSize);
    if (!known && !product.name.trim()) return setError("Give the product a name.");
    if (!known && product.packSize.trim() && packSize === null) return setError("The pack amount must be a number.");
    setError(null);
    setSaving(true);
    try {
      const result = await addStock({
        ...(known
          ? { productId: known.id }
          : {
              product: {
                name: product.name,
                brand: product.brand.trim() || null,
                packSize,
                baseUnit: product.baseUnit,
                ingredientId: product.ingredientId || null,
                barcode: target.kind === "new" ? target.barcode : null,
                lookedUp: target.kind === "new" && target.lookedUp,
                imageUrl: draft.imageUrl,
                ...nutritionOf(draft),
              },
            }),
        packs,
        location,
        expiresAt: expiry.expiresAt || null,
        dateKind: expiry.expiresAt ? expiry.dateKind : null,
      });
      if ("error" in result) {
        setError(result.error);
        setSaving(false);
        return;
      }
      toast.success(`${known?.name ?? product.name.trim()} added`, {
        action: {
          label: "Undo",
          onClick: () => {
            void removeStock(result.ids).then((r) =>
              r.error ? toast.error(r.error) : toast.success("Removed again"),
            );
          },
        },
      });
      onDone();
    } catch {
      setError("Could not save. Check your connection and try again.");
      setSaving(false);
    }
  }

  const imageUrl = known?.imageUrl ?? draft.imageUrl;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="space-y-5"
    >
      {target.kind === "new" && target.notice && (
        <p role="status" className="rounded-xl border border-steam bg-card p-3 text-sm text-ink/80">
          {target.notice}
        </p>
      )}

      {(known || imageUrl) && (
        <div className="flex items-center gap-3">
          {imageUrl && (
            <ProductThumb name={known?.name ?? draft.name} imageUrl={imageUrl} className="size-16 rounded-xl" />
          )}
          {known && (
            <div className="min-w-0">
              <h2 className="text-lg font-semibold leading-snug text-ink">{known.name}</h2>
              <p className="text-sm text-ink/60">
                {[known.brand, known.packSize !== null ? formatAmount(known.packSize, known.baseUnit) : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          )}
        </div>
      )}

      {!known && (
        <ProductFields
          value={product}
          onChange={setProduct}
          ingredients={ingredients}
          onIngredientCreated={onIngredientCreated}
        />
      )}

      <ExpiryField value={expiry} onChange={setExpiry} today={today} />
      <LocationPicker value={location} onChange={setLocation} />

      <PackStepper value={packs} onChange={setPacks} />

      {error && (
        <p role="alert" className="text-sm text-paprika">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button type="button" onClick={onDone} disabled={saving} className={cn(secondaryButton, "flex-1")}>
          Cancel
        </button>
        <button type="submit" disabled={saving} className={cn(primaryButton, "flex-[2]")}>
          {saving && <Loader2 className="size-4 animate-spin" />}
          {saving ? "Saving…" : "Add to inventory"}
        </button>
      </div>
      {target.kind === "new" && target.draft && (
        <p className="text-center text-xs text-ink/60">
          Product data:{" "}
          <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer" className="underline">
            Open Food Facts
          </a>
        </p>
      )}
    </form>
  );
}
