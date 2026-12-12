import { ArrowLeft, CalendarPlus, ChevronDown, CircleAlert, Download, Ellipsis, Pencil, Search, Send, ShieldCheck, Trash2, User, UserPlus, UsersRound, Waypoints } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useId, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { KyraButton, KyraTh } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FEATURE } from "@/constants/subscription.constant";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { GroupImport } from "./components/group-import";
import { emailPaths } from "./email-paths";
import { emailPlusApi, type TEmailGroup, type TGroupMember, type TVerifyResult, type TVerifyStatus } from "./services/email-plus.api";
import { CARD, CARD_TITLE, DIALOG, EmailPage, EmptyState, ErrorBanner, INPUT, MUTED, PageHeader, Skeleton, VERIFY_STATUS, VerifyPill, day, groupColor, num, when } from "./ui/email-ui";

const toast = (m: string, v: "success" | "error" | "info" = "success") => enqueueSnackbar(m, { variant: v });
const STATUSES: (TVerifyStatus | "")[] = ["", "valid", "risky", "invalid", "unknown", "unchecked"];
const SOURCE_LABEL: Record<string, string> = { upload: "File", google_sheet: "Google Sheet", contacts: "Contacts", paste: "Pasted" };

/** One group: who's in it, whether their addresses work, adding people and exporting them. */
export default function EmailGroupPage() {
  const { groupId = "" } = useParams();
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const can = (p: string) => hasPermission(permissions, p);
  const paths = emailPaths(accountId);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [group, setGroup] = useState<TEmailGroup | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [adding, setAdding] = useState(params.get("add") === "1");
  const [verify, setVerify] = useState<TVerifyResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [membersKey, setMembersKey] = useState(0);
  const status = (params.get("status") ?? "") as TVerifyStatus | "";

  const load = useCallback(async () => {
    if (!accountId || !groupId) return;
    try {
      const g = (await emailPlusApi.group(accountId, groupId)).data.doc;
      setGroup(g);
      setState("ready");
      if (!g.memberCount) setAdding(true);
    } catch {
      setState("error");
    }
  }, [accountId, groupId]);
  useEffect(() => {
    void load();
  }, [load]);

  const setStatus = (s: string) => {
    const p = new URLSearchParams(params);
    if (s) p.set("status", s);
    else p.delete("status");
    p.delete("add");
    setParams(p, { replace: true });
    document.getElementById("gd-members")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const refresh = async () => {
    await load();
    setMembersKey((k) => k + 1);
  };

  const check = async () => {
    setChecking(true);
    try {
      const r = (await emailPlusApi.verifyGroup(accountId, groupId)).data.doc;
      setVerify(r);
      toast(`Checked ${num(r.checked)} addresses`);
      await refresh();
    } catch (e) {
      toast((e as ApiError)?.message || "The check didn't finish. Try again.", "error");
    } finally {
      setChecking(false);
    }
  };

  const removeInvalid = async () => {
    if (!group?.counts.invalid) return;
    if (!window.confirm(`Remove ${num(group.counts.invalid)} addresses that don't work from this group? Export them first if you want to keep a copy.`)) return;
    try {
      const r = (await emailPlusApi.removeMembers(accountId, groupId, { status: "invalid" })).data.doc;
      toast(`Removed ${num(r.removed)} addresses`);
      await refresh();
    } catch (e) {
      toast((e as ApiError)?.message || "Couldn't remove them.", "error");
    }
  };

  const exportCsv = async (kind: "all" | "working" | "invalid") => {
    try {
      await emailPlusApi.download(emailPlusApi.groupExportPath(accountId, groupId, kind), `${group?.name ?? "group"}-${kind}.csv`);
    } catch {
      toast("Couldn't download the file.", "error");
    }
  };

  if (state === "error" && !group) {
    return (
      <EmailPage>
        <ErrorBanner text="Couldn't load this group. It may have been deleted." onRetry={load} />
        <KyraButton asChild variant="link" className="mt-4">
          <Link to={paths.groups}>Back to groups</Link>
        </KyraButton>
      </EmailPage>
    );
  }
  if (!group) {
    return (
      <EmailPage>
        <Skeleton className="h-10 w-72" />
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="mt-6 h-80" />
      </EmailPage>
    );
  }

  const c = group.counts;
  const working = c.valid + c.risky + c.unknown + c.unchecked;
  const stats = [
    { key: "", label: "People", value: group.memberCount, color: "var(--ky-text)" },
    { key: "valid", label: "Working", value: c.valid, color: "var(--ky-success)" },
    { key: "risky", label: "Risky", value: c.risky, color: "var(--ky-warning)" },
    { key: "invalid", label: "Not working", value: c.invalid, color: "var(--ky-danger)" },
    { key: "unchecked", label: "Not checked", value: c.unchecked + c.unknown, color: "var(--ky-text-secondary)" },
  ];

  return (
    <FeatureGate feature={FEATURE.EMAIL_MARKETING}>
      <EmailPage>
        <PageHeader
          title={
            <span className="flex items-center gap-2">
              <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: groupColor(group.color) }} />
              {group.name}
            </span>
          }
          eyebrow="Email group"
          description={group.description || `Created ${day(group.createdAt)}`}
          back={
            <Link to={paths.groups} className={cn("mb-3 inline-flex items-center gap-1.5 text-xs font-medium hover:text-[var(--ky-text)]", MUTED)}>
              <ArrowLeft className="size-3.5" aria-hidden /> Groups
            </Link>
          }
          actions={
            <>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <KyraButton variant="secondary" disabled={!group.memberCount}>
                    <Download aria-hidden /> Export <ChevronDown aria-hidden />
                  </KyraButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
                  <DropdownMenuLabel className="text-xs font-normal text-[var(--ky-text-secondary)]">CSV with your original columns plus the check result</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => void exportCsv("working")}>Working addresses ({num(working)})</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void exportCsv("invalid")} disabled={!c.invalid}>
                    Not working ({num(c.invalid)})
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void exportCsv("all")}>Everyone ({num(group.memberCount)})</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              {can(PERMISSIONS.EMAIL_MARKETING.CREATE) && (
                <KyraButton asChild>
                  <Link to={`${paths.createCampaign}?group=${group.id}`} aria-disabled={!working}>
                    <Send aria-hidden /> Send a campaign
                  </Link>
                </KyraButton>
              )}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <KyraButton variant="ghost" size="icon" aria-label="More actions">
                    <Ellipsis aria-hidden />
                  </KyraButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-44 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
                  <DropdownMenuItem onSelect={() => setEditing(true)}>
                    <Pencil className="size-4" aria-hidden /> Rename
                  </DropdownMenuItem>
                  {can(PERMISSIONS.EMAIL_MARKETING.DELETE) && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => setDeleting(true)} className="text-[var(--ky-danger)] focus:text-[var(--ky-danger)]">
                        <Trash2 className="size-4" aria-hidden /> Delete group
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          }
        />

        <section aria-label="Group numbers" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setStatus(s.key)}
              aria-pressed={status === s.key}
              className={cn(CARD, "p-4 text-left outline-none transition-colors hover:border-[var(--ky-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]", status === s.key && "border-[var(--ky-brand-solid)]")}
            >
              <p className={cn("flex items-center gap-1.5 text-xs font-medium", MUTED)}>
                <span aria-hidden className="size-2 rounded-full" style={{ background: s.color }} /> {s.label}
              </p>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--ky-text)]">{num(s.value)}</p>
            </button>
          ))}
        </section>

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <section className={cn(CARD, "p-5 sm:p-6")} aria-labelledby="gd-add">
            <div className="flex items-center justify-between gap-3">
              <h2 id="gd-add" className={cn(CARD_TITLE, "flex items-center gap-2")}>
                <UserPlus className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Add people
              </h2>
              {group.memberCount > 0 && (
                <KyraButton variant="ghost" size="sm" onClick={() => setAdding((a) => !a)} aria-expanded={adding}>
                  {adding ? "Hide" : "Add more"} <ChevronDown className={cn("transition-transform", adding && "rotate-180")} aria-hidden />
                </KyraButton>
              )}
            </div>
            {adding ? (
              <div className="mt-4">
                <GroupImport
                  accountId={accountId}
                  groupId={groupId}
                  onDone={(r) => {
                    toast(`Added ${num(r.added)} people`);
                    void refresh();
                  }}
                />
              </div>
            ) : (
              <ul className={cn("mt-3 space-y-1.5 text-sm", MUTED)}>
                {group.sources.slice(-4).reverse().map((s, i) => (
                  <li key={`${s.at}-${i}`} className="flex flex-wrap gap-x-2">
                    <span className="font-medium text-[var(--ky-text)]">{SOURCE_LABEL[s.type] ?? s.type}</span>
                    <span className="truncate">{s.label}</span>
                    <span>· {num(s.added)} added · {day(s.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={cn(CARD, "p-5 sm:p-6")} aria-labelledby="gd-check">
            <h2 id="gd-check" className={cn(CARD_TITLE, "flex items-center gap-2")}>
              <ShieldCheck className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Check addresses
            </h2>
            <p className={cn("mt-1 text-sm", MUTED)}>
              Free check, before you send: typos (gmial.com), fake and throw-away addresses, shared inboxes, domains that can't get email, and anything that bounced or was
              suspended in an earlier campaign.
            </p>
            <p className={cn("mt-2 text-xs", MUTED)}>{group.lastVerifiedAt ? `Last checked ${when(group.lastVerifiedAt)}` : "Not checked yet."}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <KyraButton onClick={() => void check()} loading={checking} loadingText="Checking…" disabled={!group.memberCount}>
                <ShieldCheck aria-hidden /> {group.lastVerifiedAt ? "Check again" : "Check addresses"}
              </KyraButton>
              {c.invalid > 0 && (
                <KyraButton variant="danger" onClick={() => void removeInvalid()}>
                  <Trash2 aria-hidden /> Remove {num(c.invalid)} not working
                </KyraButton>
              )}
            </div>
            {verify && (
              <div className="mt-4 space-y-2 rounded-xl bg-[var(--ky-bg-surface-sunken)] p-3 text-sm">
                <p className="text-[var(--ky-text)]">
                  {num(verify.counts.valid)} working · {num(verify.counts.risky)} risky · {num(verify.counts.invalid)} not working · {num(verify.counts.unknown)} unknown
                </p>
                <p className={cn("text-xs", MUTED)}>
                  Deeper mailbox check (asks each mail server if the inbox exists, through Amazon): about <strong>${verify.deepCheck.usd.toFixed(2)}</strong> for {num(verify.deepCheck.addresses)}{" "}
                  addresses at ${verify.deepCheck.perAddressUsd} each.{" "}
                  {verify.deepCheck.available ? "" : "Not turned on for this workspace yet — contact support to enable it."}
                </p>
              </div>
            )}
            <p className={cn("mt-3 flex items-start gap-1.5 text-xs", MUTED)}>
              <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Not working addresses are skipped automatically when you send, so they never hurt your sender reputation.
            </p>
          </section>
        </div>

        <Members key={membersKey} accountId={accountId} groupId={groupId} status={status} onStatus={setStatus} onChanged={() => void load()} empty={!group.memberCount} />

        <EditGroupDialog open={editing} onOpenChange={setEditing} accountId={accountId} group={group} onSaved={setGroup} />
        <Dialog open={deleting} onOpenChange={setDeleting}>
          <DialogContent className={cn(DIALOG, "sm:max-w-md")}>
            <DialogHeader>
              <DialogTitle>Delete “{group.name}”?</DialogTitle>
              <DialogDescription>The group and its {num(group.memberCount)} addresses are removed. Contacts in your CRM aren't touched. Campaigns already sent keep their reports.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <KyraButton variant="ghost" onClick={() => setDeleting(false)}>
                Keep it
              </KyraButton>
              <KyraButton
                variant="danger-solid"
                onClick={async () => {
                  try {
                    await emailPlusApi.deleteGroup(accountId, groupId);
                    toast("Group deleted");
                    navigate(paths.groups);
                  } catch (e) {
                    toast((e as ApiError)?.message || "Couldn't delete it.", "error");
                  }
                }}
              >
                <Trash2 aria-hidden /> Delete
              </KyraButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </EmailPage>
    </FeatureGate>
  );
}

function Members({ accountId, groupId, status, onStatus, onChanged, empty }: { accountId: string; groupId: string; status: string; onStatus: (s: string) => void; onChanged: () => void; empty: boolean }) {
  const [query, setQuery] = useState("");
  const search = useDebounce(query, 300);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<{ docs: TGroupMember[]; total: number; pages: number } | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [picked, setPicked] = useState<Set<string>>(new Set());

  useEffect(() => {
    setPage(1);
    setPicked(new Set());
  }, [status, search]);
  const load = useCallback(async () => {
    setState("loading");
    try {
      const res = await emailPlusApi.members(accountId, groupId, { page, limit: 25, status: status || undefined, search: search || undefined });
      const data = res.data as unknown as { docs: TGroupMember[]; pagination: { total: number; totalPages: number } };
      setRows({ docs: data.docs ?? [], total: data.pagination?.total ?? 0, pages: data.pagination?.totalPages ?? 1 });
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, groupId, page, status, search]);
  useEffect(() => {
    void load();
  }, [load]);

  const remove = async () => {
    if (!picked.size || !window.confirm(`Remove ${picked.size} ${picked.size === 1 ? "person" : "people"} from this group?`)) return;
    try {
      const r = (await emailPlusApi.removeMembers(accountId, groupId, { ids: [...picked] })).data.doc;
      toast(`Removed ${num(r.removed)}`);
      setPicked(new Set());
      await load();
      onChanged();
    } catch (e) {
      toast((e as ApiError)?.message || "Couldn't remove them.", "error");
    }
  };

  const allOnPage = !!rows?.docs.length && rows.docs.every((m) => picked.has(m.id));
  const togglePage = () => {
    const next = new Set(picked);
    rows?.docs.forEach((m) => (allOnPage ? next.delete(m.id) : next.add(m.id)));
    setPicked(next);
  };

  return (
    <section id="gd-members" aria-labelledby="gd-members-title" className="mt-6 scroll-mt-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <h2 id="gd-members-title" className={cn(CARD_TITLE, "flex items-center gap-2")}>
          <UsersRound className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> People {rows && <span className={cn("font-normal", MUTED)}>({num(rows.total)})</span>}
        </h2>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div role="radiogroup" aria-label="Show" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
            {STATUSES.map((s) => (
              <button
                key={s || "all"}
                type="button"
                role="radio"
                aria-checked={status === s}
                onClick={() => onStatus(s)}
                className={cn(
                  "h-8 shrink-0 rounded-full border px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                  status === s ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "border-[var(--ky-border)] text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                )}
              >
                {s ? VERIFY_STATUS[s].label : "All"}
              </button>
            ))}
          </div>
          <label className="relative block w-full sm:w-60">
            <span className="sr-only">Search people</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search email or name" className={cn(INPUT, "pl-9")} />
          </label>
        </div>
      </div>

      {picked.size > 0 && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-[var(--ky-primary-subtle)] px-4 py-2 text-sm text-[var(--ky-primary-text)]">
          <span>{picked.size} selected</span>
          <KyraButton size="sm" variant="danger" onClick={() => void remove()}>
            <Trash2 aria-hidden /> Remove from group
          </KyraButton>
        </div>
      )}
      {state === "error" && (
        <div className="mt-3">
          <ErrorBanner text="Couldn't load people." onRetry={load} />
        </div>
      )}

      <div className={cn(CARD, "mt-3 overflow-hidden", state === "loading" && rows && "opacity-60")}>
        {!rows ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : !rows.docs.length ? (
          <div className="p-4">
            <EmptyState icon={UsersRound} title={empty ? "No one in this group yet" : "Nobody here"} text={empty ? "Add people above from a file, a Google Sheet, pasted emails or your contacts." : "Try another filter or search."} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className={cn("border-b border-[var(--ky-border)] text-left text-xs", MUTED)}>
                  <th className="w-10 px-4 py-3">
                    <input type="checkbox" aria-label="Select everyone on this page" checked={allOnPage} onChange={togglePage} className="size-4 accent-[var(--ky-brand-solid)]" />
                  </th>
                  <KyraTh icon={User} className="px-3 py-3 font-medium">Person</KyraTh>
                  <KyraTh icon={ShieldCheck} className="px-3 py-3 font-medium">Address check</KyraTh>
                  <KyraTh icon={Waypoints} className="hidden px-3 py-3 font-medium md:table-cell">Source</KyraTh>
                  <KyraTh icon={CalendarPlus} className="hidden px-3 py-3 font-medium lg:table-cell">Added</KyraTh>
                </tr>
              </thead>
              <tbody>
                {rows.docs.map((m) => (
                  <tr key={m.id} className="border-b border-[var(--ky-border)] last:border-0 hover:bg-[var(--ky-bg-surface-sunken)]">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${m.email}`}
                        checked={picked.has(m.id)}
                        onChange={() => {
                          const next = new Set(picked);
                          if (next.has(m.id)) next.delete(m.id);
                          else next.add(m.id);
                          setPicked(next);
                        }}
                        className="size-4 accent-[var(--ky-brand-solid)]"
                      />
                    </td>
                    <td className="max-w-[18rem] px-3 py-3">
                      <p className="truncate font-medium text-[var(--ky-text)]">{m.name || m.displayEmail || m.email}</p>
                      {m.name && <p className={cn("truncate text-xs", MUTED)}>{m.displayEmail || m.email}</p>}
                      {m.originalEmail && m.originalEmail.toLowerCase() !== (m.displayEmail || m.email) && (
                        <p className={cn("truncate text-xs", MUTED)} title="Cleaned up from the sheet">
                          Imported as {m.originalEmail}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <VerifyPill status={m.verification.status} />
                        {m.reasonLabel && m.verification.status !== "valid" && <span className={cn("text-xs", MUTED)}>{m.reasonLabel}</span>}
                      </div>
                      {m.verification.suggestion && <p className="mt-1 text-xs text-[var(--ky-warning)]">Did you mean {m.verification.suggestion}?</p>}
                    </td>
                    <td className={cn("hidden px-3 py-3 text-xs md:table-cell", MUTED)}>{SOURCE_LABEL[m.source] ?? m.source}</td>
                    <td className={cn("hidden whitespace-nowrap px-3 py-3 text-xs lg:table-cell", MUTED)}>{day(m.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {rows && rows.pages > 1 && (
        <nav aria-label="Pages" className="mt-3 flex items-center justify-between gap-3 text-sm">
          <span className={MUTED}>
            Page {page} of {rows.pages}
          </span>
          <span className="flex gap-2">
            <KyraButton size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </KyraButton>
            <KyraButton size="sm" variant="secondary" disabled={page >= rows.pages} onClick={() => setPage(page + 1)}>
              Next
            </KyraButton>
          </span>
        </nav>
      )}
    </section>
  );
}

function EditGroupDialog({ open, onOpenChange, accountId, group, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; accountId: string; group: TEmailGroup; onSaved: (g: TEmailGroup) => void }) {
  const id = useId();
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setName(group.name);
      setDescription(group.description ?? "");
      setError("");
    }
  }, [open, group]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DIALOG, "sm:max-w-md")}>
        <DialogHeader>
          <DialogTitle>Rename group</DialogTitle>
          <DialogDescription>Campaigns already sent to this group keep working.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return setError("Give the group a name.");
            setBusy(true);
            try {
              onSaved((await emailPlusApi.updateGroup(accountId, group.id, { name: name.trim(), description: description.trim() })).data.doc);
              toast("Saved");
              onOpenChange(false);
            } catch (err) {
              setError((err as ApiError)?.message || "Couldn't save.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="space-y-1.5">
            <label htmlFor={`${id}-n`} className="text-sm font-medium">
              Group name
            </label>
            <input id={`${id}-n`} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} aria-invalid={!!error} className={INPUT} />
            {error && <p className="text-xs text-[var(--ky-danger)]">{error}</p>}
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${id}-d`} className="text-sm font-medium">
              Description
            </label>
            <input id={`${id}-d`} value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} className={INPUT} />
          </div>
          <DialogFooter>
            <KyraButton type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" loading={busy} loadingText="Saving…">
              Save
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
