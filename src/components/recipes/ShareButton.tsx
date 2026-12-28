"use client";

import { Share2 } from "lucide-react";
import { toast } from "sonner";

interface ShareButtonProps {
  slug: string;
}

export function ShareButton({ slug }: ShareButtonProps) {
  async function share() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/recipes/${slug}`);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn’t copy the link");
    }
  }

  return (
    <button
      type="button"
      onClick={() => void share()}
      className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-control bg-card px-4 text-sm font-semibold text-ink transition-colors hover:bg-basil-tint"
    >
      <Share2 className="size-4" />
      Share
    </button>
  );
}
