"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheckIcon,
  HistoryIcon,
  LaptopIcon,
  LayoutDashboardIcon,
  LibraryIcon,
  ReceiptTextIcon,
  UserIcon,
  UsersIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  badgeLabel?: string;
};

function itemsFor(isAdmin: boolean, userId: string, rentAlerts: number): NavItem[] {
  return [
    { href: "/", label: "Dashboard", icon: LayoutDashboardIcon },
    isAdmin
      ? { href: "/members", label: "Members", icon: UsersIcon }
      : { href: `/members/${userId}`, label: "My profile", icon: UserIcon },
    { href: "/assessments", label: "Assessments", icon: ClipboardCheckIcon },
    {
      href: "/laptops",
      label: "Laptops",
      icon: LaptopIcon,
      badge: rentAlerts,
      badgeLabel: `${rentAlerts} rent payment${rentAlerts === 1 ? "" : "s"} due soon or overdue`,
    },
    { href: "/transactions", label: "Transactions", icon: ReceiptTextIcon },
    { href: "/resources", label: "Resources", icon: LibraryIcon },
    ...(isAdmin ? [{ href: "/activity", label: "Activity", icon: HistoryIcon }] : []),
  ];
}

export function NavLinks({
  isAdmin,
  userId,
  rentAlerts = 0,
  onNavigate,
}: {
  isAdmin: boolean;
  userId: string;
  rentAlerts?: number;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <nav className="grid gap-0.5" aria-label="Main">
      {itemsFor(isAdmin, userId, rentAlerts).map(({ href, label, icon: Icon, badge, badgeLabel }) => {
        const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              active && "bg-sidebar-accent text-sidebar-accent-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="flex-1">{label}</span>
            {badge ? (
              <span
                className="grid h-5 min-w-5 place-items-center rounded-full bg-amber-500/15 px-1.5 text-xs font-semibold text-amber-800 tabular-nums dark:text-amber-300"
                title={badgeLabel}
              >
                {badge}
                <span className="sr-only"> — {badgeLabel}</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavSkeleton() {
  return (
    <div className="grid gap-0.5" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex h-9 items-center gap-2.5 px-2.5">
          <div className="size-4 rounded bg-sidebar-accent" />
          <div className="h-3 w-24 rounded bg-sidebar-accent" />
        </div>
      ))}
    </div>
  );
}
