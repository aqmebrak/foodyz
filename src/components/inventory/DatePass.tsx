"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { setExpiry } from "@/actions/inventory";
import { ExpiryField, type ExpiryValue, primaryButton, secondaryButton } from "@/components/inventory/fields";
import { datePassQueue } from "@/lib/expiry";
import type { InventoryItem } from "@/lib/inventory";
import { formatStock } from "@/lib/units";
import { LOCATION_LABEL } from "@/lib/validations/inventory";

interface DatePassProps {
  items: InventoryItem[];
  today: string;
}

/** Walk the fridge, freezer and cupboard, one undated pack at a time. */
export function DatePass({ items, today }: DatePassProps) {
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const [done, setDone] = useState(0);
  const undated = datePassQueue(items);
  const queue = undated.filter((i) => !skipped.has(i.id));
  const current = queue[0];

  if (!current) {
    if (undated.length === 0) return <p className="py-6 text-base text-ink">Every pack has a date.</p>;
    return (
      <div className="space-y-3 py-6">
        <p className="text-base text-ink">
          {undated.length === 1 ? "1 pack skipped." : `${undated.length} packs skipped.`}
        </p>
        <button type="button" onClick={() => setSkipped(new Set())} className={secondaryButton}>
          Go through them again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{`Pack ${done + 1} of ${done + queue.length}`}</p>
      <PackForm
        key={current.id}
        item={current}
        today={today}
        onSaved={() => setDone((n) => n + 1)}
        onSkip={() => setSkipped((s) => new Set(s).add(current.id))}
      />
    </div>
  );
}

interface PackFormProps {
  item: InventoryItem;
  today: string;
  onSaved: () => void;
  onSkip: () => void;
}

function PackForm({ item, today, onSaved, onSkip }: PackFormProps) {
  const [expiry, setValue] = useState<ExpiryValue>({ expiresAt: "", dateKind: "USE_BY" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(expiresAt: string | null) {
    setError(null);
    setBusy(true);
    try {
      const result = await setExpiry(item.id, { expiresAt, dateKind: expiresAt ? expiry.dateKind : null });
      // A toast: after "already dated" this pack leaves the queue, and its form with it.
      if (result.error) toast.error(result.error);
      else {
        toast.success("Saved");
        onSaved();
        return; // this form goes away with its pack
      }
    } catch {
      setError("Could not save. Check your connection and try again.");
    }
    setBusy(false);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (expiry.expiresAt) void save(expiry.expiresAt);
      }}
      className="space-y-4"
    >
      <div>
        <h2 className="font-display text-xl font-bold leading-snug text-ink">{item.product.name}</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {[formatStock(item.remaining, item.product), LOCATION_LABEL[item.location]].join(" · ")}
        </p>
      </div>

      <ExpiryField id="date-pass-expiry" hideNoDate value={expiry} onChange={setValue} today={today} />

      {error && (
        <p role="alert" className="text-sm text-paprika">
          {error}
        </p>
      )}

      <button type="submit" disabled={busy || !expiry.expiresAt} className={primaryButton}>
        {busy && <Loader2 className="size-4 animate-spin" />}
        Save and next
      </button>
      <div className="flex gap-3">
        <button type="button" disabled={busy} onClick={() => void save(null)} className={secondaryButton}>
          No date on this pack
        </button>
        <button type="button" disabled={busy} onClick={onSkip} className={secondaryButton}>
          Skip
        </button>
      </div>
    </form>
  );
}
