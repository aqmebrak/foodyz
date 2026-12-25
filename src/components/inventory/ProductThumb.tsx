"use client";

import Image from "next/image";
import { useState } from "react";

import { cn } from "@/lib/utils";

interface ProductThumbProps {
  name: string;
  imageUrl: string | null;
  className?: string;
}

/** Product photo, or its initial when there is none or it doesn't load. */
export function ProductThumb({ name, imageUrl, className }: ProductThumbProps) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className={cn(
        "relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-basil/10 font-display text-lg font-semibold text-basil",
        className,
      )}
    >
      {imageUrl && !failed ? (
        <Image src={imageUrl} alt="" fill sizes="64px" className="object-contain" onError={() => setFailed(true)} />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </span>
  );
}
