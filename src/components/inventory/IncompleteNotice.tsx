"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { completeProducts } from "@/actions/delivery";
import { BATCH_PAUSE_MS, sleep } from "@/lib/retry-delay";

/** Shown while some products were saved without an answer from the product database. */
export function IncompleteNotice({ count }: { count: number }) {
  const [busy, setBusy] = useState(false);

  async function complete() {
    setBusy(true);
    try {
      let updated = 0;
      for (;;) {
        const result = await completeProducts();
        if ("error" in result) {
          toast.error(result.error);
          break;
        }
        updated += result.updated;
        if (result.left > 0) {
          await sleep(BATCH_PAUSE_MS);
        } else {
          toast.success(`${updated} ${updated === 1 ? "product" : "products"} completed`);
          break;
        }
      }
    } catch {
      toast.error("Could not update the products. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 flex items-center gap-3 rounded-2xl border border-steam bg-card p-3">
      <p className="min-w-0 flex-1 text-sm text-ink/80">
        {`${count} ${count === 1 ? "product has" : "products have"} no pack size or nutrition yet: the product database wasn't answering.`}
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void complete()}
        className="flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-basil px-4 text-sm font-medium text-basil disabled:cursor-default disabled:opacity-60"
      >
        {busy && <Loader2 className="size-4 animate-spin" />}
        Look them up
      </button>
    </div>
  );
}
