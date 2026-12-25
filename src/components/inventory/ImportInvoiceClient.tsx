"use client";

import { ChevronDown, FileText, Link2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { DateKind, StorageLocation } from "@prisma/client";

import { importDelivery, type InvoiceReview, lookupProducts, readInvoice, type ReviewLine, undoDelivery } from "@/actions/delivery";
import type { Ingredient } from "@/components/admin/RecipeForm/types";
import {
  DateKindPicker,
  inputClass,
  LocationPicker,
  PackStepper,
  parseAmount,
  primaryButton,
  ProductFields,
  type ProductValue,
  secondaryButton,
} from "@/components/inventory/fields";
import { confidentIngredient } from "@/lib/ingredient-match";
import { NO_NUTRITION, nutritionOf, type ProductDraft } from "@/lib/open-food-facts";
import { formatAmount } from "@/lib/units";
import { cn } from "@/lib/utils";
import { LOCATION_LABEL, LOCATIONS } from "@/lib/validations/inventory";

const BATCH = 25;
const TRIES = 5;
const RETRY_MS = 5000;

interface Row {
  line: ReviewLine;
  selected: boolean;
  product: ProductValue;
  packs: number;
  location: StorageLocation;
  expiresAt: string;
  dateKind: DateKind;
  draft: ProductDraft | null;
  /** The product database answered, even with "unknown". */
  lookedUp: boolean;
}

function toRow(line: ReviewLine, ingredients: Ingredient[]): Row {
  // Fruit bought by the piece: "Kiwi ×4" is four kiwis.
  const piece = line.produce && line.delivered > 1 ? { packSize: 1, baseUnit: "PIECE" as const } : null;
  const size = line.weight ?? line.size ?? piece;
  return {
    line,
    selected: true,
    product: {
      name: line.name,
      brand: line.brand ?? "",
      packSize: size ? String(size.packSize) : "",
      baseUnit: size?.baseUnit ?? "GRAM",
      ingredientId: confidentIngredient(line.name, ingredients)?.id ?? "",
    },
    packs: line.delivered,
    location: line.location,
    expiresAt: "",
    dateKind: line.location === "FRIDGE" ? "USE_BY" : "BEST_BEFORE",
    draft: null,
    lookedUp: false,
  };
}

function applyDraft(row: Row, draft: ProductDraft | null): Row {
  if (!draft) return { ...row, lookedUp: true };
  // What the invoice said, or what was typed meanwhile, wins.
  const fill = draft.packSize !== null && !row.product.packSize.trim();
  return {
    ...row,
    draft,
    lookedUp: true,
    packs: fill && row.packs === row.line.delivered ? row.packs * draft.packs : row.packs,
    product: fill
      ? { ...row.product, packSize: String(draft.packSize), baseUnit: draft.baseUnit }
      : row.product,
  };
}

interface ImportInvoiceClientProps {
  ingredients: Ingredient[];
}

export function ImportInvoiceClient({ ingredients }: ImportInvoiceClientProps) {
  const [review, setReview] = useState<InvoiceReview | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function read(file: File) {
    setError(null);
    setReading(true);
    try {
      const data = new FormData();
      data.set("invoice", file);
      const result = await readInvoice(data);
      if ("error" in result) setError(result.error);
      else setReview(result.review);
    } catch {
      setError("Could not read the invoice. Check your connection and try again.");
    } finally {
      setReading(false);
    }
  }

  if (review) return <ReviewForm review={review} ingredients={ingredients} onCancel={() => setReview(null)} />;

  return (
    <div className="space-y-4">
      <p className="text-base text-ink/80">
        Choose the PDF invoice of a Carrefour Drive order. You check the list before anything is added, and the file
        itself isn&apos;t kept.
      </p>
      <label
        className={cn(
          primaryButton,
          "focus-within:outline-none focus-within:ring-2 focus-within:ring-basil focus-within:ring-offset-2",
          reading && "pointer-events-none opacity-60",
        )}
      >
        {reading ? <Loader2 className="size-5 animate-spin" /> : <FileText className="size-5" />}
        {reading ? "Reading the invoice…" : "Choose the invoice PDF"}
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          disabled={reading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void read(file);
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-paprika">
          {error}
        </p>
      )}
    </div>
  );
}

interface ReviewFormProps {
  review: InvoiceReview;
  ingredients: Ingredient[];
  onCancel: () => void;
}

function ReviewForm({ review, ingredients: initialIngredients, onCancel }: ReviewFormProps) {
  const router = useRouter();
  const [ingredients, setIngredients] = useState(initialIngredients);
  const [rows, setRows] = useState(() => review.lines.map((l) => toRow(l, initialIngredients)));
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [looking, setLooking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pack sizes and nutrition arrive in the background while the dates are typed.
  useEffect(() => {
    let stopped = false;
    async function lookUp() {
      const codes = [...new Set(review.lines.flatMap((l) => (l.known ? [] : (l.barcode ?? []))))];
      for (let i = 0; i < codes.length; i += BATCH) {
        const batch = codes.slice(i, i + BATCH);
        for (let attempt = 1; attempt <= TRIES && !stopped; attempt++) {
          const result = await lookupProducts(batch).catch(() => null);
          if (stopped) return;
          const drafts = result && "drafts" in result ? result.drafts : null;
          if (drafts) {
            setRows((all) =>
              all.map((r) =>
                r.line.barcode && !r.line.known && batch.includes(r.line.barcode)
                  ? applyDraft(r, drafts[r.line.barcode] ?? null)
                  : r,
              ),
            );
            break;
          }
          if (attempt < TRIES) await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
        }
      }
      if (!stopped) setLooking(false);
    }
    void lookUp();
    return () => {
      stopped = true;
    };
  }, [review]);

  const selected = rows.filter((r) => r.selected);
  const allSelected = selected.length === rows.length;

  function patch(index: number, change: Partial<Row>) {
    setRows((all) => all.map((r, i) => (i === index ? { ...r, ...change } : r)));
  }

  async function save() {
    const bad = rows.findIndex(
      (r) =>
        r.selected &&
        !r.line.known &&
        (!r.product.name.trim() || (r.product.packSize.trim() !== "" && parseAmount(r.product.packSize) === null)),
    );
    if (bad >= 0) {
      setOpenIndex(bad);
      return setError(`Check the name and pack amount of “${rows[bad].line.name}”.`);
    }
    setError(null);
    setSaving(true);
    try {
      const result = await importDelivery({
        invoiceNumber: review.invoiceNumber,
        deliveredAt: review.deliveredAt,
        lines: selected.map((r) => ({
          ...(r.line.known
            ? { productId: r.line.known.id }
            : {
                product: {
                  name: r.product.name,
                  brand: r.product.brand.trim() || null,
                  packSize: parseAmount(r.product.packSize),
                  baseUnit: r.product.baseUnit,
                  ingredientId: r.product.ingredientId || null,
                  barcode: r.line.barcode,
                  lookedUp: r.lookedUp,
                  imageUrl: r.draft?.imageUrl ?? null,
                  ...nutritionOf(r.draft ?? NO_NUTRITION),
                },
              }),
          packs: r.packs,
          weight: r.line.known ? (r.line.weight?.packSize ?? null) : null,
          location: r.location,
          expiresAt: r.expiresAt || null,
          dateKind: r.expiresAt ? r.dateKind : null,
        })),
      });
      if ("error" in result) {
        setError(result.error);
        setSaving(false);
        return;
      }
      toast.success(`${result.packs} packs added`, {
        duration: 10_000,
        action: {
          label: "Undo",
          onClick: () => {
            void undoDelivery(result.deliveryId).then((r) =>
              r.error ? toast.error(r.error) : toast.success("Delivery removed again"),
            );
          },
        },
      });
      router.push("/inventory");
    } catch {
      setError("Could not save. Check your connection and try again.");
      setSaving(false);
    }
  }

  const date = new Date(`${review.deliveredAt}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="space-y-5"
    >
      <div>
        <h2 className="text-lg font-semibold text-ink">{`Delivered on ${date}`}</h2>
        <p className="mt-0.5 text-sm text-ink/70">
          Quantities are what was delivered. Dates are optional: fill in the ones that matter.
        </p>
        {looking && (
          <p role="status" className="mt-2 flex items-center gap-2 text-sm text-ink/70">
            <Loader2 className="size-4 animate-spin" /> Looking up pack sizes. You can carry on meanwhile.
          </p>
        )}
        {review.announced !== null && review.announced !== review.read && (
          <p role="alert" className="mt-2 text-sm text-paprika">
            {`The invoice counts ${review.announced} articles but ${review.read} were read. Compare the list with your order.`}
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => setRows((all) => all.map((r) => ({ ...r, selected: !allSelected })))}
        className="h-11 cursor-pointer rounded-full border border-steam bg-card px-4 text-sm font-medium text-ink"
      >
        {allSelected ? "Select none" : "Select all"}
      </button>

      {LOCATIONS.map((location) => {
        const list = rows.flatMap((row, index) => (row.location === location ? [{ row, index }] : []));
        if (list.length === 0) return null;
        return (
          <section key={location} aria-labelledby={`import-${location}`}>
            <h3 id={`import-${location}`} className="mb-1 text-sm font-semibold text-ink/70">
              {LOCATION_LABEL[location]}
            </h3>
            <ul className="divide-y divide-steam rounded-2xl border border-steam bg-card">
              {list.map(({ row, index }) => (
                <ReviewRow
                  key={index}
                  index={index}
                  row={row}
                  open={openIndex === index}
                  ingredients={ingredients}
                  onToggle={() => setOpenIndex(openIndex === index ? null : index)}
                  onChange={(change) => patch(index, change)}
                  onIngredientCreated={(i) => setIngredients((l) => [...l, i])}
                />
              ))}
            </ul>
          </section>
        );
      })}

      {review.notFood.length > 0 && (
        <details className="text-sm text-ink/70">
          <summary className="flex min-h-11 cursor-pointer items-center">
            {`${review.notFood.length} left out: not food`}
          </summary>
          <p>{review.notFood.join(", ")}</p>
        </details>
      )}

      {error && (
        <p role="alert" className="text-sm text-paprika">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button type="button" onClick={onCancel} disabled={saving} className={cn(secondaryButton, "flex-1")}>
          Cancel
        </button>
        <button type="submit" disabled={saving || selected.length === 0} className={cn(primaryButton, "flex-[2]")}>
          {saving && <Loader2 className="size-4 animate-spin" />}
          {saving ? "Saving…" : `Add ${selected.length} ${selected.length === 1 ? "product" : "products"}`}
        </button>
      </div>
      <p className="text-center text-xs text-ink/60">
        Pack sizes and nutrition:{" "}
        <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener noreferrer" className="underline">
          Open Food Facts
        </a>
      </p>
    </form>
  );
}

function quantityLabel(row: Row): string {
  const { known, weight } = row.line;
  const size = known
    ? weight && known.packSize !== null && known.baseUnit === "GRAM"
      ? weight
      : { packSize: known.packSize, baseUnit: known.baseUnit }
    : { packSize: parseAmount(row.product.packSize), baseUnit: row.product.baseUnit };
  if (size.packSize === null) return `${row.packs} ${row.packs === 1 ? "pack" : "packs"}`;
  if (size.baseUnit === "PIECE" && size.packSize === 1) return formatAmount(row.packs, "PIECE");
  const amount = formatAmount(size.packSize, size.baseUnit);
  return row.packs === 1 ? amount : `${row.packs} × ${amount}`;
}

interface ReviewRowProps {
  row: Row;
  index: number;
  open: boolean;
  ingredients: Ingredient[];
  onToggle: () => void;
  onChange: (change: Partial<Row>) => void;
  onIngredientCreated: (i: Ingredient) => void;
}

function ReviewRow({ row, index, open, ingredients, onToggle, onChange, onIngredientCreated }: ReviewRowProps) {
  const { line } = row;
  const name = line.known?.name ?? row.product.name;
  const ingredientId = line.known ? line.known.ingredientId : row.product.ingredientId;
  const ingredient = ingredients.find((i) => i.id === ingredientId);
  return (
    <li className={cn("px-3 py-2", !row.selected && "bg-steam/20")}>
      <div className="flex items-center gap-1">
        <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={row.selected}
            onChange={(e) => onChange({ selected: e.target.checked })}
            className="size-5 shrink-0 accent-basil"
          />
          <span className={cn("line-clamp-2 text-base font-medium leading-snug text-ink", !row.selected && "opacity-50")}>
            {name}
          </span>
        </label>
        <button
          type="button"
          aria-expanded={open}
          aria-label={`Edit ${name}`}
          onClick={onToggle}
          className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink/70 hover:bg-steam/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-basil"
        >
          <ChevronDown className={cn("size-5 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      {row.selected && (
        <div className="flex items-center gap-3 pl-8">
          <p className="min-w-0 flex-1 text-sm text-ink/70">
            {quantityLabel(row)}
            {line.ordered !== line.delivered && ` · ${line.ordered} ordered`}
            {ingredient && (
              <span className="flex items-center gap-1 text-basil">
                <Link2 role="img" aria-label="Recipe ingredient:" className="size-3.5 shrink-0" />
                {ingredient.name}
              </span>
            )}
          </p>
          <input
            type="date"
            aria-label={`Expiry date of ${name}`}
            value={row.expiresAt}
            onChange={(e) => onChange({ expiresAt: e.target.value })}
            className={cn(inputClass, "h-11 w-40 shrink-0")}
          />
        </div>
      )}
      {open && (
        <div id={`import-row-${index}`} className="space-y-4 pb-3 pt-4">
          {!line.known && (
            <ProductFields
              value={row.product}
              onChange={(product) => onChange({ product })}
              ingredients={ingredients}
              onIngredientCreated={onIngredientCreated}
            />
          )}
          {row.expiresAt && <DateKindPicker value={row.dateKind} onChange={(dateKind) => onChange({ dateKind })} />}
          <LocationPicker value={row.location} onChange={(location) => onChange({ location })} />
          <PackStepper value={row.packs} max={200} onChange={(packs) => onChange({ packs })} />
        </div>
      )}
    </li>
  );
}
