import { Command } from "cmdk";
import { ArrowLeft, ArrowRight, Contact, CornerDownLeft, ExternalLink, Loader2, Search, UserRound, X, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { CONTACT_PATHS } from "@/constants/routes/contact.path";
import { LEADS_PATHS } from "@/constants/routes/leads.path";
import { cn } from "@/lib/utils";
import { settingsGroupsFor } from "@/pages/Settings/settings-nav";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ApiService } from "@/services";
import { useCareersEnabled } from "@/pages/Careers/careers.api";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { buildNav, FOOTER_NAV } from "./nav-config";

/**
 * Top-bar search (YouTube / Zoho style): a search box in the top bar; results drop down
 * under it as you type: pages from the sidebar and every Settings page, then leads and
 * contacts from the API. Ctrl K / ⌘K focuses it from anywhere. On phones the box is a
 * search icon that opens the box across the top bar. Keyboard: ↑ ↓ move, Enter opens,
 * Esc closes.
 */

type PageHit = { id: string; label: string; group: string; to: string; icon: LucideIcon; external?: boolean; keywords: string };
type Lead = { _id: string; name?: string; email?: string; phone?: string; company?: string; stage?: string };
type Person = { _id: string; name?: string; email?: string; phone?: string };

class SearchApi extends ApiService {
  async find(accountId: string, query: string) {
    const res = await this.get<{ leads: Lead[]; contacts: Person[] }>(`/account/${accountId}/search?query=${encodeURIComponent(query)}`);
    const doc = (res.data?.doc ?? (res.data as unknown as { docs?: unknown })?.docs) as { leads?: Lead[]; contacts?: Person[] } | undefined;
    return { leads: doc?.leads ?? [], contacts: doc?.contacts ?? [] };
  }
}
const api = new SearchApi();

const MIN_CHARS = 2;

export function usePageIndex(accountId: string | null | undefined): PageHit[] {
  const permissions = useAccountAccessStore((s) => s.permissions);
  const careers = useCareersEnabled(accountId);
  return useMemo(() => {
    const perms = permissions ?? [];
    const hits: PageHit[] = [];
    for (const section of buildNav(accountId, perms, { careers: !!careers })) {
      for (const item of section.items) {
        if (item.children?.length) {
          for (const child of item.children) {
            hits.push({ id: `nav-${item.id}-${child.id}`, label: child.label === "Overview" ? item.label : `${item.label} · ${child.label}`, group: section.label, to: child.to, icon: child.icon ?? item.icon, keywords: `${item.label} ${child.label} ${section.label}` });
          }
        } else {
          hits.push({ id: `nav-${item.id}`, label: item.label, group: section.label, to: item.to, icon: item.icon, keywords: `${item.label} ${section.label}` });
        }
      }
    }
    for (const item of FOOTER_NAV.filter((f) => f.id !== "settings")) {
      hits.push({ id: `nav-${item.id}`, label: item.label, group: "Home", to: item.to, icon: item.icon, keywords: item.label });
    }
    // Channels and bots are in both menus; list each page once (the sidebar entry wins).
    const seen = new Set(hits.map((h) => h.to));
    for (const group of settingsGroupsFor(perms)) {
      for (const link of group.links) {
        if (seen.has(link.to)) continue;
        hits.push({ id: `set-${link.id}`, label: link.label, group: `Settings · ${group.label}`, to: link.to, icon: link.icon, external: link.external, keywords: `settings ${group.label} ${link.label}` });
      }
    }
    return hits;
  }, [accountId, permissions, careers]);
}

/** Every word must appear (in any order); label matches rank first. */
export function filterPages(pages: PageHit[], query: string, limit = 8) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return pages.slice(0, limit);
  return pages
    .map((page) => {
      const label = page.label.toLowerCase();
      const all = `${label} ${page.keywords.toLowerCase()}`;
      if (!words.every((w) => all.includes(w))) return null;
      const score = (label.startsWith(words[0]) ? 0 : label.includes(words[0]) ? 1 : 2) + (page.group.startsWith("Settings") ? 0.5 : 0);
      return { page, score };
    })
    .filter((x): x is { page: PageHit; score: number } => !!x)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((x) => x.page);
}

const ITEM =
  "group flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[var(--ky-text)] outline-none data-[selected=true]:bg-[var(--ky-primary-subtle)] data-[selected=true]:text-[var(--ky-primary-text)]";
const HEADING =
  "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wide [&_[cmdk-group-heading]]:text-[var(--ky-text-secondary)]";

const isMac = () => typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);

export function KyraSearch({ accountId }: { accountId: string | null | undefined }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const pages = usePageIndex(accountId);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false); // results showing
  const [expanded, setExpanded] = useState(false); // phones: box open across the top bar
  const [records, setRecords] = useState<{ leads: Lead[]; contacts: Person[] }>({ leads: [], contacts: [] });
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const canLeads = hasPermission(permissions, PERMISSIONS.LEADS.VIEW);
  const canContacts = hasPermission(permissions, PERMISSIONS.CONTACTS.VIEW);
  const trimmed = query.trim();

  const close = (clear = false) => {
    setOpen(false);
    setExpanded(false);
    if (clear) setQuery("");
    input.current?.blur();
  };

  // Ctrl K / ⌘K: jump to the box from anywhere.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setExpanded(true);
        setOpen(true);
        requestAnimationFrame(() => input.current?.focus());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Click outside closes the results (the text stays, like YouTube).
  useEffect(() => {
    if (!open && !expanded) return;
    const onDown = (event: PointerEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) {
        setOpen(false);
        setExpanded(false);
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, expanded]);

  // A new page closes it.
  useEffect(() => {
    setOpen(false);
    setExpanded(false);
  }, [pathname]);

  // Leads / contacts: one request per pause in typing; only the latest answer is shown.
  useEffect(() => {
    if (!accountId || (!canLeads && !canContacts) || trimmed.length < MIN_CHARS) {
      request.current += 1;
      setLoading(false);
      setRecords({ leads: [], contacts: [] });
      return;
    }
    const id = ++request.current;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const found = await api.find(accountId, trimmed);
        if (id !== request.current) return;
        setRecords({ leads: canLeads ? found.leads : [], contacts: canContacts ? found.contacts : [] });
        setFailed(false);
      } catch {
        if (id === request.current) setFailed(true);
      } finally {
        if (id === request.current) setLoading(false);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [accountId, trimmed, canLeads, canContacts]);

  const pageHits = useMemo(() => filterPages(pages, trimmed, trimmed ? 8 : 6), [pages, trimmed]);

  const go = (to: string, external?: boolean) => {
    close(true);
    if (external) window.open(to, "_blank", "noopener,noreferrer");
    else navigate(to);
  };

  const nothing = !loading && trimmed.length >= MIN_CHARS && !pageHits.length && !records.leads.length && !records.contacts.length;
  const shortcut = isMac() ? "⌘K" : "Ctrl K";

  return (
    <>
      {/* Phones: the icon that opens the box. */}
      <button
        type="button"
        onClick={() => {
          setExpanded(true);
          setOpen(true);
          requestAnimationFrame(() => input.current?.focus());
        }}
        aria-label="Search"
        aria-keyshortcuts={isMac() ? "Meta+K" : "Control+K"}
        className="grid size-9 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] md:hidden"
      >
        <Search className="size-5" />
      </button>

      <div
        ref={box}
        data-expanded={expanded || undefined}
        className={cn(
          "items-center md:relative md:flex md:w-full md:max-w-[560px] md:flex-1",
          expanded ? "absolute inset-x-0 top-0 z-50 flex h-16 gap-2 bg-[var(--ky-bg-surface)] px-3 max-md:shadow-[var(--ky-shadow-md)]" : "hidden",
        )}
      >
        <button type="button" onClick={() => close()} aria-label="Close search" className="grid size-9 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)] md:hidden">
          <ArrowLeft className="size-5" />
        </button>

        <Command shouldFilter={false} loop label="Search" className="relative min-w-0 flex-1">
          <div
            className={cn(
              "flex h-10 items-center gap-2 rounded-full border bg-[var(--ky-bg-surface-sunken)] pl-3.5 pr-1.5 transition-colors",
              open ? "border-[var(--ky-brand-solid)] bg-[var(--ky-bg-surface)] ring-2 ring-[color-mix(in_oklab,var(--ky-brand-solid)_18%,transparent)]" : "border-[var(--ky-border)] hover:border-[var(--ky-border-strong,var(--ky-border))]",
            )}
          >
            {loading ? <Loader2 className="size-4 shrink-0 animate-spin text-[var(--ky-text-secondary)]" aria-hidden /> : <Search className="size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />}
            <Command.Input
              ref={input}
              value={query}
              onValueChange={(value) => {
                setQuery(value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.preventDefault();
                  close();
                }
              }}
              placeholder="Search pages, settings, leads and contacts"
              aria-label="Search"
              className="h-full min-w-0 flex-1 bg-transparent text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  input.current?.focus();
                }}
                aria-label="Clear search"
                className="grid size-7 shrink-0 place-items-center rounded-full text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)]"
              >
                <X className="size-4" />
              </button>
            ) : (
              <kbd className="hidden shrink-0 rounded-md border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--ky-text-secondary)] md:inline">{shortcut}</kbd>
            )}
          </div>

          <div
            hidden={!open}
            className="absolute inset-x-0 top-full z-50 mt-2 flex max-h-[min(70vh,calc(100dvh-88px))] flex-col overflow-hidden rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-raised)] text-[var(--ky-text)] shadow-[var(--ky-shadow-xl)] max-md:-mx-1 md:min-w-[440px]"
          >
            <Command.List className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain p-2", HEADING)}>
              {nothing && (
                <Command.Empty className="px-3 py-8 text-center text-sm text-[var(--ky-text-secondary)]">
                  Nothing found for “{trimmed}”.
                </Command.Empty>
              )}

              {pageHits.length > 0 && (
                <Command.Group heading={trimmed ? "Pages" : "Go to"}>
                  {pageHits.map((page) => (
                    <Command.Item key={page.id} value={page.id} onSelect={() => go(page.to, page.external)} className={ITEM}>
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)] group-data-[selected=true]:text-[var(--ky-primary-text)]">
                        <page.icon className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{page.label}</span>
                        <span className="block truncate text-xs text-[var(--ky-text-secondary)]">{page.group}</span>
                      </span>
                      {page.external ? <ExternalLink className="size-4 opacity-60" aria-label="Opens in a new tab" /> : <ArrowRight className="size-4 opacity-0 group-data-[selected=true]:opacity-70" aria-hidden />}
                    </Command.Item>
                  ))}
                </Command.Group>
              )}

              {records.leads.length > 0 && accountId && (
                <Command.Group heading="Leads">
                  {records.leads.map((lead) => (
                    <Command.Item key={lead._id} value={`lead-${lead._id}`} onSelect={() => go(LEADS_PATHS.getLeadDetail(accountId, String(lead._id)))} className={ITEM}>
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
                        <UserRound className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{lead.name || lead.email || lead.phone || "Unnamed lead"}</span>
                        <span className="block truncate text-xs text-[var(--ky-text-secondary)]">{[lead.company, lead.email, lead.phone].filter(Boolean).join(" · ")}</span>
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}

              {records.contacts.length > 0 && accountId && (
                <Command.Group heading="Contacts">
                  {records.contacts.map((person) => (
                    <Command.Item key={person._id} value={`contact-${person._id}`} onSelect={() => go(CONTACT_PATHS.getList(accountId, person.email || person.phone || person.name))} className={ITEM}>
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]">
                        <Contact className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{person.name || person.email || person.phone || "Unnamed contact"}</span>
                        <span className="block truncate text-xs text-[var(--ky-text-secondary)]">{[person.email, person.phone].filter(Boolean).join(" · ")}</span>
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              )}

              {failed && <p className="px-3 py-3 text-sm text-[var(--ky-danger)]">Couldn't search leads and contacts. Pages still work.</p>}
              {!trimmed && (canLeads || canContacts) && (
                <p className="px-3 pb-2 pt-3 text-xs text-[var(--ky-text-secondary)]">Type a name, email or phone number to find leads and contacts.</p>
              )}
            </Command.List>

            <div className="hidden items-center gap-4 border-t border-[var(--ky-border)] px-4 py-2 text-xs text-[var(--ky-text-secondary)] md:flex">
              <span className="flex items-center gap-1.5">
                <kbd className="rounded border border-[var(--ky-border)] px-1">↑</kbd>
                <kbd className="rounded border border-[var(--ky-border)] px-1">↓</kbd> move
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="grid place-items-center rounded border border-[var(--ky-border)] px-1 py-0.5">
                  <CornerDownLeft className="size-3" />
                </kbd>
                open
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="rounded border border-[var(--ky-border)] px-1">Esc</kbd> close
              </span>
            </div>
          </div>
        </Command>
      </div>
    </>
  );
}
