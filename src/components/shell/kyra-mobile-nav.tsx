import { Link } from "react-router-dom";
import { Gauge, Inbox, Megaphone, Menu, Users, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

import { KyraSidebar, useNav } from "./kyra-sidebar";

/** Under 1024px: the full sidebar slides in over the page (Figma 12:1204 / 12:1464). */
export function KyraNavDrawer({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[280px] max-w-[85vw] gap-0 border-r-0 bg-[#0f172a] p-0 sm:max-w-[280px] [&>button:last-child]:text-[#cbd5e1]">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SheetDescription className="sr-only">Pages, workspace and account</SheetDescription>
        <KyraSidebar className="w-full" onNavigate={() => onOpenChange(false)} />
      </SheetContent>
    </Sheet>
  );
}

type TTab = { id: string; label: string; to?: string; icon: LucideIcon; ids: string[] };

/** Phones: Home, Inbox, Leads, Marketing and More (Figma 12:1334). Tabs the user may not open are left out. */
export function KyraBottomBar({ onMore }: { onMore: () => void }) {
  const { sections, active } = useNav();
  const items = sections.flatMap((section) => section.items);
  const find = (id: string) => items.find((item) => item.id === id);
  const marketing = sections.find((section) => section.id === "marketing")?.items ?? [];

  const tabs: TTab[] = [
    { id: "home", label: "Home", to: find("dashboard")?.to, icon: Gauge, ids: ["dashboard"] },
    { id: "inbox", label: "Inbox", to: find("inbox")?.to, icon: Inbox, ids: ["inbox"] },
    { id: "leads", label: "Leads", to: find("leads")?.to, icon: Users, ids: ["leads"] },
    { id: "marketing", label: "Marketing", to: marketing[0]?.to, icon: Megaphone, ids: marketing.map((item) => item.id) },
  ].filter((tab) => tab.to);

  const current = active?.item.id;
  const onTab = tabs.some((tab) => current && tab.ids.includes(current));

  return (
    <nav aria-label="Quick links" className="flex h-16 shrink-0 items-stretch border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
      {tabs.map((tab) => {
        const selected = !!current && tab.ids.includes(current);
        const Icon = tab.icon;
        return (
          <Link
            key={tab.id}
            to={tab.to!}
            aria-current={selected ? "page" : undefined}
            className={cn("flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-gray-500", selected && "text-[var(--ky-brand-700)]")}
          >
            <Icon className="size-5" />
            {tab.label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onMore}
        className={cn("flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-gray-500", !onTab && current && "text-[var(--ky-brand-700)]")}
      >
        <Menu className="size-5" />
        More
      </button>
    </nav>
  );
}
