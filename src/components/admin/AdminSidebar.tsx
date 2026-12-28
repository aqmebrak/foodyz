"use client";

import { ChevronDown, LogOut, Settings, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { logoutAction } from "@/actions/auth";
import { adminNav, isNavActive, type NavItem, publicNav } from "@/components/layout/nav-items";
import { clearOfflineCaches } from "@/lib/sw-client";
import { cn } from "@/lib/utils";

async function signOutAndClearCaches() {
  await clearOfflineCaches();
  await logoutAction();
}

const labelClass = "md:sr-only lg:not-sr-only";

const linkClass =
  "flex min-h-11 items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium md:justify-center lg:justify-start transition-colors outline-none focus-visible:ring-2 focus-visible:ring-basil";

function NavLink({ item, pathname, indent }: { item: NavItem; pathname: string; indent?: boolean }) {
  const active = isNavActive(pathname, item);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={item.label}
      className={cn(
        linkClass,
        indent && "lg:pl-4",
        active ? "bg-basil text-on-basil" : "text-ink/70 hover:bg-basil/10 hover:text-ink",
      )}
    >
      <Icon className="w-4 h-4 shrink-0" />
      <span className={labelClass}>{item.label}</span>
    </Link>
  );
}

function SidebarNav() {
  const pathname = usePathname();
  const adminActive = adminNav.some((item) => isNavActive(pathname, item));
  // Follows the current route until the user toggles it by hand.
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const adminOpen = userOpen ?? adminActive;

  return (
    <>
      <div className="flex px-5 py-5 border-b border-steam md:justify-center lg:justify-start">
        <Link href="/recipes" className="flex min-h-11 min-w-11 items-center justify-center gap-2.5 lg:justify-start">
          <UtensilsCrossed className="w-5 h-5 text-basil" />
          <span className={cn("font-bold text-ink text-base tracking-tight", labelClass)}>Foodyz</span>
        </Link>
      </div>

      <nav aria-label="Main" className="flex flex-col px-3 py-4 gap-0.5">
        {publicNav.map((item) => (
          <NavLink key={item.href} item={item} pathname={pathname} />
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-0.5 px-3 py-4 border-t border-steam">
        <button
          type="button"
          aria-expanded={adminOpen}
          aria-controls="sidebar-admin-menu"
          onClick={() => setUserOpen(!adminOpen)}
          title="Admin"
          className={cn(
            linkClass,
            "w-full cursor-pointer text-ink/70 hover:bg-basil/10 hover:text-ink",
            adminActive && !adminOpen && "text-ink",
          )}
        >
          <Settings className="w-4 h-4 shrink-0" />
          <span className={cn("flex-1 text-left", labelClass)}>Admin</span>
          <ChevronDown
            className={cn("w-4 h-4 shrink-0 transition-transform md:hidden lg:block", adminOpen && "rotate-180")}
          />
        </button>
        {adminOpen && (
          <nav id="sidebar-admin-menu" aria-label="Admin" className="flex flex-col gap-0.5">
            {adminNav.map((item) => (
              <NavLink key={item.href} item={item} pathname={pathname} indent />
            ))}
          </nav>
        )}
        <form action={signOutAndClearCaches}>
          <button
            type="submit"
            title="Sign out"
            className={cn(
              linkClass,
              "w-full cursor-pointer text-ink/70 hover:bg-basil/10 hover:text-ink",
            )}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className={labelClass}>Sign out</span>
          </button>
        </form>
      </div>
    </>
  );
}

export function AdminSidebar() {
  return (
    <aside className="hidden md:flex md:w-[calc(76px+env(safe-area-inset-left))] lg:w-[calc(14rem+env(safe-area-inset-left))] pl-[env(safe-area-inset-left)] h-screen sticky top-0 self-start overflow-y-auto bg-panel flex-col shrink-0">
      <SidebarNav />
    </aside>
  );
}
