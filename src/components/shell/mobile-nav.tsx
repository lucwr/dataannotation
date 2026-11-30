"use client";

import { useState } from "react";
import { MenuIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { NavLinks } from "@/components/shell/nav-links";
import { UserMenu } from "@/components/shell/user-menu";
import { Brand } from "@/components/shell/brand";

export function MobileNav({
  isAdmin,
  userId,
  rentAlerts,
  name,
  email,
  roleLabel,
}: {
  isAdmin: boolean;
  userId: string;
  rentAlerts: number;
  name: string;
  email: string;
  roleLabel: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open menu" className="relative">
          <MenuIcon />
          {rentAlerts ? <span className="absolute top-1 right-1 size-2 rounded-full bg-amber-500" aria-hidden /> : null}
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 gap-0 bg-sidebar p-3">
        <SheetTitle className="sr-only">Navigation</SheetTitle>
        <div className="px-2 pt-1 pb-4">
          <Brand />
        </div>
        <NavLinks isAdmin={isAdmin} userId={userId} rentAlerts={rentAlerts} onNavigate={() => setOpen(false)} />
        <div className="mt-auto border-t pt-3">
          <UserMenu name={name} email={email} roleLabel={roleLabel} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
