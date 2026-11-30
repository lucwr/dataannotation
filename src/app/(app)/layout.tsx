import { Suspense } from "react";
import Link from "next/link";
import { Brand } from "@/components/shell/brand";
import { MobileNav } from "@/components/shell/mobile-nav";
import { NavLinks, NavSkeleton } from "@/components/shell/nav-links";
import { UserMenu, UserMenuSkeleton } from "@/components/shell/user-menu";
import { requireUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants";
import { toDateInput, today } from "@/lib/dates";
import { countRentAlerts } from "@/lib/queries";

// The shell (brand, layout) is static and prerendered; everything that depends on
// the signed-in user streams in behind Suspense boundaries.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh">
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r bg-sidebar p-3 text-sidebar-foreground md:flex">
        <Link href="/" className="px-2 pt-1 pb-5">
          <Brand />
        </Link>
        <Suspense
          fallback={
            <>
              <NavSkeleton />
              <div className="mt-auto border-t pt-3">
                <UserMenuSkeleton />
              </div>
            </>
          }
        >
          <SidebarContent />
        </Suspense>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur md:hidden">
          <Suspense fallback={<div className="size-8" />}>
            <MobileHeader />
          </Suspense>
          <Brand />
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}

function rentAlertsFor(user: { id: string; role: string }) {
  return countRentAlerts(user.role === "ADMIN" ? null : user.id, toDateInput(today()));
}

async function SidebarContent() {
  const user = await requireUser();
  const rentAlerts = await rentAlertsFor(user);
  return (
    <>
      <NavLinks isAdmin={user.role === "ADMIN"} userId={user.id} rentAlerts={rentAlerts} />
      <div className="mt-auto border-t pt-3">
        <UserMenu name={user.name} email={user.email} roleLabel={ROLE_LABELS[user.role]} />
      </div>
    </>
  );
}

async function MobileHeader() {
  const user = await requireUser();
  const rentAlerts = await rentAlertsFor(user);
  return (
    <MobileNav
      isAdmin={user.role === "ADMIN"}
      userId={user.id}
      rentAlerts={rentAlerts}
      name={user.name}
      email={user.email}
      roleLabel={ROLE_LABELS[user.role]}
    />
  );
}
