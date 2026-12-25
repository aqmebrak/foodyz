import { Skeleton } from "@/components/ui/skeleton";

export default function InventoryLoading() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-6 pt-5 md:p-8" aria-busy="true">
      <span className="sr-only">Loading inventory</span>
      <div className="flex items-end justify-between">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-12 w-32 rounded-full" />
      </div>
      <Skeleton className="mt-4 h-12 w-full rounded-full" />
      <div className="mt-6 space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-16 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
