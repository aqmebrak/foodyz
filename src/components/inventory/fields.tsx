"use client";

import { Link2, Minus, Plus } from "lucide-react";
import type { BaseUnit, DateKind, StorageLocation } from "@prisma/client";

import { IngredientCombobox } from "@/components/admin/RecipeForm/IngredientCombobox";
import type { Ingredient } from "@/components/admin/RecipeForm/types";
import { addDays, addMonths } from "@/lib/expiry";
import { suggestIngredient } from "@/lib/ingredient-match";
import { cn } from "@/lib/utils";
import { LOCATION_LABEL, LOCATIONS } from "@/lib/validations/inventory";

export const inputClass =
  "h-12 w-full rounded-lg border border-control bg-card px-3 text-base text-ink placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-basil disabled:opacity-60";
export const labelClass = "mb-1.5 block text-sm font-medium text-ink";
export const primaryButton =
  "flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-basil text-base font-semibold text-on-basil transition-colors hover:bg-basil/90 disabled:cursor-default disabled:opacity-60";
export const secondaryButton =
  "flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-control bg-card text-base font-medium text-ink transition-colors hover:bg-steam/50 disabled:cursor-default disabled:opacity-60";

/** "1,5" and "1.5" both work. Null when empty or not a positive number. */
export function parseAmount(text: string): number | null {
  const n = Number(text.trim().replace(",", "."));
  return text.trim() && Number.isFinite(n) && n > 0 ? n : null;
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (v: T) => void;
}

export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <fieldset>
      <legend className={labelClass}>{label}</legend>
      <div className="flex gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-11 flex-1 cursor-pointer rounded-lg border px-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-basil",
              value === o.value ? "border-basil bg-basil text-on-basil" : "border-control bg-card text-ink",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function LocationPicker({ value, onChange }: { value: StorageLocation; onChange: (v: StorageLocation) => void }) {
  return (
    <Segmented
      label="Where"
      value={value}
      onChange={onChange}
      options={LOCATIONS.map((l) => ({ value: l, label: LOCATION_LABEL[l] }))}
    />
  );
}

export function DateKindPicker({ value, onChange }: { value: DateKind; onChange: (v: DateKind) => void }) {
  return (
    <Segmented
      label="Printed on the pack"
      value={value}
      onChange={onChange}
      options={[
        { value: "USE_BY", label: "Use by (DLC)" },
        { value: "BEST_BEFORE", label: "Best before (DDM)" },
      ]}
    />
  );
}

export interface ExpiryValue {
  expiresAt: string;
  dateKind: DateKind;
}

interface ExpiryFieldProps {
  value: ExpiryValue;
  onChange: (v: ExpiryValue) => void;
  today: string;
  /** Needed when two date fields can be on the page at once. */
  id?: string;
  /** The date pass has its own, explicit "no date" button. */
  hideNoDate?: boolean;
}

export function ExpiryField({ value, onChange, today, id = "stock-expiry", hideNoDate }: ExpiryFieldProps) {
  const shortcuts = [
    { label: "+3 days", date: addDays(today, 3) },
    { label: "+1 week", date: addDays(today, 7) },
    { label: "+1 month", date: addMonths(today, 1) },
    ...(hideNoDate ? [] : [{ label: "No date", date: "" }]),
  ];
  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={id} className={labelClass}>
          Expiry date
        </label>
        <input
          id={id}
          type="date"
          value={value.expiresAt}
          onChange={(e) => onChange({ ...value, expiresAt: e.target.value })}
          className={inputClass}
        />
        <div className="mt-2 flex flex-wrap gap-2">
          {shortcuts.map((s) => (
            <button
              key={s.label}
              type="button"
              aria-pressed={value.expiresAt === s.date}
              onClick={() => onChange({ ...value, expiresAt: s.date })}
              className={cn(
                "h-11 cursor-pointer rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-basil",
                value.expiresAt === s.date ? "border-basil bg-basil/10 text-basil" : "border-control bg-card text-ink",
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
      {value.expiresAt && (
        <DateKindPicker value={value.dateKind} onChange={(dateKind) => onChange({ ...value, dateKind })} />
      )}
    </div>
  );
}

export interface ProductValue {
  name: string;
  brand: string;
  packSize: string;
  baseUnit: BaseUnit;
  ingredientId: string;
}

interface ProductFieldsProps {
  value: ProductValue;
  onChange: (v: ProductValue) => void;
  ingredients: Ingredient[];
  onIngredientCreated: (i: Ingredient) => void;
  /** The unit is fixed once stock is counted in it. */
  unitLocked?: boolean;
}

export function ProductFields({ value, onChange, ingredients, onIngredientCreated, unitLocked }: ProductFieldsProps) {
  const suggestion = value.ingredientId ? null : suggestIngredient(value.name, ingredients);
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="product-name" className={labelClass}>
          Product name
        </label>
        <input
          id="product-name"
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
          autoComplete="off"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="product-brand" className={labelClass}>
          Brand <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <input
          id="product-brand"
          value={value.brand}
          onChange={(e) => onChange({ ...value, brand: e.target.value })}
          autoComplete="off"
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="product-size" className={labelClass}>
          Amount in one pack
        </label>
        <div className="flex gap-2">
          <input
            id="product-size"
            inputMode="decimal"
            value={value.packSize}
            onChange={(e) => onChange({ ...value, packSize: e.target.value })}
            placeholder="Leave empty if unknown"
            autoComplete="off"
            className={inputClass}
          />
          <select
            aria-label="Pack unit"
            value={value.baseUnit}
            disabled={unitLocked}
            onChange={(e) => onChange({ ...value, baseUnit: e.target.value as BaseUnit })}
            className={cn(inputClass, "w-28 shrink-0")}
          >
            <option value="GRAM">g</option>
            <option value="MILLILITRE">mL</option>
            <option value="PIECE">pieces</option>
          </select>
        </div>
      </div>
      <div>
        <span className={labelClass}>
          Recipe ingredient <span className="font-normal text-muted-foreground">(links it to your recipes)</span>
        </span>
        {suggestion && (
          <button
            type="button"
            onClick={() => onChange({ ...value, ingredientId: suggestion.id })}
            className="mb-2 flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-basil/40 bg-basil/10 px-4 text-sm font-medium text-basil focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-basil"
          >
            <Link2 className="size-4" />
            {`Link to “${suggestion.name}”`}
          </button>
        )}
        <IngredientCombobox
          value={value.ingredientId}
          onChange={(ingredientId) => onChange({ ...value, ingredientId })}
          ingredients={ingredients}
          onIngredientCreated={onIngredientCreated}
        />
      </div>
    </div>
  );
}

export function PackStepper({ value, onChange, max = 50 }: { value: number; onChange: (v: number) => void; max?: number }) {
  return (
    <div>
      <span id="packs-label" className={labelClass}>
        Number of packs
      </span>
      <div role="group" aria-labelledby="packs-label" className="flex items-center gap-3">
        <button
          type="button"
          aria-label="One pack less"
          disabled={value <= 1}
          onClick={() => onChange(value - 1)}
          className={cn(secondaryButton, "w-12")}
        >
          <Minus className="size-5" />
        </button>
        <output className="w-8 text-center text-lg font-semibold tabular-nums text-ink">{value}</output>
        <button
          type="button"
          aria-label="One pack more"
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
          className={cn(secondaryButton, "w-12")}
        >
          <Plus className="size-5" />
        </button>
      </div>
    </div>
  );
}
