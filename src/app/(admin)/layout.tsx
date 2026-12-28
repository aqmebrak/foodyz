import { Suspense } from "react";

import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { BottomTabBar } from "@/components/layout/BottomTabBar";
import { FlagToast } from "@/components/shared/FlagToast";
import { NavigationTracker } from "@/components/shared/NavigationTracker";

export const dynamic = "force-dynamic";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-background">
      <AdminSidebar />
      <main className="min-w-0 flex-1 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[var(--tabbar-h)] md:pl-0 md:pb-0">{children}</main>
      <BottomTabBar />
      <NavigationTracker />
      <Suspense>
        <FlagToast />
      </Suspense>
    </div>
  );
}
