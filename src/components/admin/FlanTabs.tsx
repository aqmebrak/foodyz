import Link from "next/link";

import { cn } from "@/lib/utils";

const TABS = [
  { id: "flans", href: "/flans", label: "Flans" },
  { id: "shops", href: "/flans/shops", label: "Shops" },
] as const;

interface FlanTabsProps {
  current: (typeof TABS)[number]["id"];
}

export function FlanTabs({ current }: FlanTabsProps) {
  return (
    <nav aria-label="Flans admin" className="mb-5 flex border-b border-steam">
      {TABS.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === current ? "page" : undefined}
          className={cn(
            "-mb-px flex h-11 min-w-28 items-center justify-center border-b-[3px] text-base font-semibold",
            tab.id === current ? "border-basil text-ink" : "border-transparent text-muted-foreground hover:text-ink",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
