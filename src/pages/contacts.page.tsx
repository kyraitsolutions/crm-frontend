import { CalendarPlus, ChevronDown, CircleDot, Download, History, Mail, MessageCircle, Pencil, Phone, Plus, Search, Upload, User, UserRound, UsersRound, Waypoints, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { KyraButton, KyraCombobox, KyraTh } from "@/components/kyra";
import { Pagination } from "@/components/pagination";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { contactStatusOptions, sourceOptions } from "@/constants/dropdown.constant";
import { CONTACT_PATHS } from "@/constants/routes/contact.path";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { CARD, EmailPage, EmptyState, MUTED, PageHeader, Pill, Skeleton, day, num } from "@/pages/EmailMarketing/ui/email-ui";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { AddToGroupDialog } from "./Contact/components/AddToGroupDialog";
import { WhatsAppBroadcastDialog } from "./Contact/components/WhatsAppBroadcastDialog";
import { ActiveImportBanner } from "./Contact/import/components/ActiveImportBanner";
import { useContactStore } from "./Contact/store/contact.store";
import type { TContact } from "./Contact/types/contact.type";

const contactId = (c: TContact) => String(c.id || c._id || "");
const STATUS_TONE = { subscribed: "success", unsubscribed: "neutral", bounced: "danger" } as const;
const SOURCE_LABEL = Object.fromEntries([...sourceOptions, { label: "Chatbot", value: "chatbot" }, { label: "Import", value: "import" }, { label: "Manual", value: "manual" }].map((o) => [o.value, o.label]));
const INPUT =
  "h-10 w-full rounded-[10px] border border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] px-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:border-[var(--ky-brand-solid)] focus-visible:ring-[3px] focus-visible:ring-[var(--ky-ring)]";

/** Contacts: everyone you can reach, with bulk email (via groups) and WhatsApp. */
const Contacts = () => {
  const { loadingContacts, contactQuery, setContactQuery, contacts, fetchContacts, setOpen, editContact, currentPage, totalPages, totalItems, setCurrentPage } = useContactStore((s) => s);
  const accountId = String(useAuthStore((s) => s.accountId) || "");
  const permissions = useAccountAccessStore((s) => s.permissions);
  const canImport = hasPermission(permissions, PERMISSIONS.CONTACTS.IMPORT);
  const canCreate = hasPermission(permissions, PERMISSIONS.CONTACTS.CREATE);
  const canEmail = hasPermission(permissions, PERMISSIONS.EMAIL_MARKETING.CREATE);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<string[]>([]);
  const [allMatching, setAllMatching] = useState(false);
  const [groupDialog, setGroupDialog] = useState<"group" | "campaign" | null>(null);
  const [whatsappOpen, setWhatsappOpen] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);

  // Opened from the top search (?search=…): filter to that contact, then tidy the URL.
  useEffect(() => {
    const search = params.get("search");
    if (search === null) return;
    setContactQuery({ search });
    setCurrentPage(1);
    params.delete("search");
    setParams(params, { replace: true });
  }, [params, setParams, setContactQuery, setCurrentPage]);

  const search = useDebounce(contactQuery.search, 400);
  const pageSize = contactQuery.limit || 14;
  const pageIds = useMemo(() => contacts.map(contactId).filter(Boolean), [contacts]);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.includes(id));
  const someOnPage = pageIds.some((id) => selected.includes(id));
  const count = allMatching ? totalItems : selected.length;
  const filters = useMemo(() => {
    const f: Record<string, unknown> = {};
    if (contactQuery.source) f.source = contactQuery.source;
    if (contactQuery.status) f.status = contactQuery.status;
    if (contactQuery.tags?.length) f.tags = contactQuery.tags;
    if (contactQuery.search?.trim()) f.search = contactQuery.search.trim();
    return f;
  }, [contactQuery.source, contactQuery.status, contactQuery.tags, contactQuery.search]);
  const filtered = !!(contactQuery.source || contactQuery.status || contactQuery.search);

  useEffect(() => {
    void fetchContacts(accountId).then(() => setLoadedOnce(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, currentPage, JSON.stringify({ ...contactQuery, search: "" }), search]);

  useEffect(() => {
    setSelected([]);
    setAllMatching(false);
  }, [contactQuery.search, contactQuery.source, contactQuery.status, contactQuery.tags]);

  const toggle = (id: string) => {
    setAllMatching(false);
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };
  const togglePage = () => {
    setAllMatching(false);
    setSelected((prev) => (allOnPage ? prev.filter((id) => !pageIds.includes(id)) : Array.from(new Set([...prev, ...pageIds]))));
  };
  const details = (c: TContact) => `${CONTACT_PATHS.getList(accountId)}/${contactId(c)}`;
  const from = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const to = Math.min(totalItems, currentPage * pageSize);

  return (
    <EmailPage>
      {accountId && canImport ? <ActiveImportBanner accountId={accountId} /> : null}
      <PageHeader
        eyebrow="CRM"
        title="Contacts"
        icon={UserRound}
        description="Everyone you can reach by email or WhatsApp. Select people to email them, message them or put them in a group."
        actions={
          <>
            {canImport && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <KyraButton variant="secondary">
                    <Upload aria-hidden /> Import <ChevronDown aria-hidden />
                  </KyraButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
                  <DropdownMenuItem onSelect={() => navigate(CONTACT_PATHS.getNew(accountId))}>
                    <Download className="size-4" aria-hidden /> Import a file
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate(CONTACT_PATHS.getHistory(accountId))}>
                    <History className="size-4" aria-hidden /> Import history
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {canCreate && (
              <KyraButton onClick={() => setOpen(true)}>
                <Plus aria-hidden /> Add contact
              </KyraButton>
            )}
          </>
        }
      />

      <div className="mt-6 grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem_12rem]">
        <label className="relative block">
          <span className="sr-only">Search contacts</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
          <input value={contactQuery.search} onChange={(e) => setContactQuery({ search: e.target.value })} placeholder="Search name, phone or email" className={cn(INPUT, "pl-9 pr-9")} />
          {contactQuery.search && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setContactQuery({ search: "" })}
              className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)]"
            >
              <X className="size-4" aria-hidden />
            </button>
          )}
        </label>
        <KyraCombobox id="ct-source" aria-label="Source" options={[{ label: "All sources", value: "" }, { label: "Chatbot", value: "chatbot" }, ...sourceOptions]} value={contactQuery.source} onValueChange={(v) => setContactQuery({ source: v })} />
        <KyraCombobox id="ct-status" aria-label="Status" options={[{ label: "All statuses", value: "" }, ...contactStatusOptions, { label: "Bounced", value: "bounced" }]} value={contactQuery.status} onValueChange={(v) => setContactQuery({ status: v })} />
      </div>

      {count > 0 && (
        <div className="sticky top-0 z-10 mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)] px-4 py-2 text-sm text-[var(--ky-primary-text)]">
          <span className="mr-auto font-medium">
            {num(count)} selected
            {allOnPage && !allMatching && totalItems > pageIds.length && (
              <KyraButton variant="link" size="sm" className="ml-2" onClick={() => setAllMatching(true)}>
                Select all {num(totalItems)}
              </KyraButton>
            )}
          </span>
          {canEmail && (
            <KyraButton size="sm" onClick={() => setGroupDialog("campaign")}>
              <Mail aria-hidden /> Email
            </KyraButton>
          )}
          <KyraButton size="sm" variant="secondary" onClick={() => setWhatsappOpen(true)}>
            <MessageCircle aria-hidden /> WhatsApp
          </KyraButton>
          {canEmail && (
            <KyraButton size="sm" variant="secondary" onClick={() => setGroupDialog("group")}>
              <UsersRound aria-hidden /> Add to email group
            </KyraButton>
          )}
          <KyraButton
            size="sm"
            variant="ghost"
            onClick={() => {
              setSelected([]);
              setAllMatching(false);
            }}
          >
            Clear
          </KyraButton>
        </div>
      )}

      <div className={cn(CARD, "mt-4 overflow-hidden", loadingContacts && loadedOnce && "opacity-60")}>
        {loadingContacts && !loadedOnce ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : !contacts.length ? (
          <div className="p-4">
            <EmptyState
              icon={UserRound}
              title={filtered ? "No contacts match" : "No contacts yet"}
              text={filtered ? "Try another search or filter." : "Add people one by one or import a spreadsheet."}
              action={
                !filtered &&
                canCreate && (
                  <KyraButton onClick={() => setOpen(true)}>
                    <Plus aria-hidden /> Add contact
                  </KyraButton>
                )
              }
            />
          </div>
        ) : (
          <>
            <table className="hidden w-full text-sm md:table">
              <thead>
                <tr className={cn("border-b border-[var(--ky-border)] text-left text-xs", MUTED)}>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select everyone on this page"
                      checked={allMatching || allOnPage}
                      ref={(el) => {
                        if (el) el.indeterminate = !allMatching && someOnPage && !allOnPage;
                      }}
                      onChange={togglePage}
                      className="size-4 accent-[var(--ky-brand-solid)]"
                    />
                  </th>
                  <KyraTh icon={User} className="px-3 py-3 font-medium">Name</KyraTh>
                  <KyraTh icon={Phone} className="px-3 py-3 font-medium">Phone</KyraTh>
                  <KyraTh icon={Mail} className="px-3 py-3 font-medium">Email</KyraTh>
                  <KyraTh icon={CircleDot} className="px-3 py-3 font-medium">Status</KyraTh>
                  <KyraTh icon={Waypoints} className="hidden px-3 py-3 font-medium lg:table-cell">Source</KyraTh>
                  <KyraTh icon={CalendarPlus} className="hidden px-3 py-3 font-medium xl:table-cell">Added</KyraTh>
                  <th className="w-12 px-3 py-3">
                    <span className="sr-only">Edit</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((c) => {
                  const id = contactId(c);
                  return (
                    <tr key={id} className="border-b border-[var(--ky-border)] last:border-0 hover:bg-[var(--ky-bg-surface-sunken)]">
                      <td className="px-4 py-3">
                        <input type="checkbox" aria-label={`Select ${c.name}`} checked={allMatching || selected.includes(id)} onChange={() => toggle(id)} className="size-4 accent-[var(--ky-brand-solid)]" />
                      </td>
                      <td className="max-w-[14rem] px-3 py-3">
                        <Link to={details(c)} className="flex items-center gap-2 font-medium text-[var(--ky-text)] hover:text-[var(--ky-primary-text)] hover:underline">
                          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-xs font-semibold text-[var(--ky-primary-text)]" aria-hidden>
                            {(c.name || "?").slice(0, 1).toUpperCase()}
                          </span>
                          <span className="truncate capitalize">{c.name}</span>
                        </Link>
                        {!!c.tags?.length && (
                          <span className="mt-1 flex flex-wrap gap-1 pl-9">
                            {(Array.isArray(c.tags) ? c.tags : [c.tags]).map((t) => (
                              <Pill key={String(t)} className="capitalize">
                                {String(t)}
                              </Pill>
                            ))}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 tabular-nums">{c.phone || "—"}</td>
                      <td className="max-w-[16rem] truncate px-3 py-3 lowercase">{c.email || <span className={MUTED}>—</span>}</td>
                      <td className="px-3 py-3">
                        <Pill tone={STATUS_TONE[c.status as keyof typeof STATUS_TONE] ?? "neutral"} className="capitalize">
                          {c.status}
                        </Pill>
                      </td>
                      <td className={cn("hidden px-3 py-3 lg:table-cell", MUTED)}>{SOURCE_LABEL[c.source] ?? c.source}</td>
                      <td className={cn("hidden whitespace-nowrap px-3 py-3 text-xs xl:table-cell", MUTED)}>{day(String(c.createdAt))}</td>
                      <td className="px-3 py-3">
                        {canCreate && (
                          <KyraButton variant="ghost" size="icon-sm" aria-label={`Edit ${c.name}`} onClick={() => editContact(c)}>
                            <Pencil aria-hidden />
                          </KyraButton>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <ul className="divide-y divide-[var(--ky-border)] md:hidden">
              {contacts.map((c) => {
                const id = contactId(c);
                return (
                  <li key={id} className="flex items-start gap-3 p-4">
                    <input type="checkbox" aria-label={`Select ${c.name}`} checked={allMatching || selected.includes(id)} onChange={() => toggle(id)} className="mt-1 size-4 accent-[var(--ky-brand-solid)]" />
                    <Link to={details(c)} className="min-w-0 flex-1">
                      <p className="truncate font-medium capitalize text-[var(--ky-text)]">{c.name}</p>
                      <p className={cn("truncate text-xs", MUTED)}>{[c.phone, c.email].filter(Boolean).join(" · ")}</p>
                      <Pill tone={STATUS_TONE[c.status as keyof typeof STATUS_TONE] ?? "neutral"} className="mt-2 capitalize">
                        {c.status}
                      </Pill>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className={cn("text-sm", MUTED)}>{totalItems === 0 ? "No contacts" : `Showing ${num(from)}–${num(to)} of ${num(totalItems)}`}</p>
        <div className="flex flex-wrap items-center gap-3">
          <KyraCombobox
            id="ct-rows"
            aria-label="Rows per page"
            className="w-28"
            options={[10, 14, 25, 50, 100].map((n) => ({ label: `${n} rows`, value: String(n) }))}
            value={String(pageSize)}
            onValueChange={(v) => setContactQuery({ limit: Number(v) })}
          />
          <Pagination currentPage={currentPage} totalPages={totalPages} goToPage={setCurrentPage} />
        </div>
      </div>

      <AddToGroupDialog
        open={!!groupDialog}
        intent={groupDialog ?? "group"}
        onClose={() => setGroupDialog(null)}
        accountId={accountId}
        contactIds={selected}
        selectAllMatching={allMatching}
        filters={filters}
        count={count}
      />
      <WhatsAppBroadcastDialog
        open={whatsappOpen}
        accountId={accountId}
        contactIds={selected}
        selectAllMatching={allMatching}
        audienceFilters={Object.fromEntries(Object.entries(filters).filter(([k]) => k === "source" || k === "status")) as Record<string, string>}
        selectedCount={count}
        onClose={() => setWhatsappOpen(false)}
      />
    </EmailPage>
  );
};

export default Contacts;
