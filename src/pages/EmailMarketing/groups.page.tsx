import { FileSpreadsheet, Plus, Search, Sheet as SheetIcon, ShieldCheck, Users, UsersRound } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useId, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { KyraButton } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FEATURE } from "@/constants/subscription.constant";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { emailPaths } from "./email-paths";
import { emailPlusApi, type TEmailGroup } from "./services/email-plus.api";
import { CARD, DIALOG, EmailPage, EmptyState, ErrorBanner, GROUP_COLORS, INPUT, MUTED, PageHeader, Skeleton, day, groupColor, num } from "./ui/email-ui";

const SOURCE_ICON = { upload: FileSpreadsheet, google_sheet: SheetIcon, contacts: Users, paste: UsersRound } as const;

/** Email groups: lists built from sheets, Google Sheets, pasted addresses or contacts. */
export default function EmailGroupsPage() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const canCreate = hasPermission(permissions, PERMISSIONS.EMAIL_MARKETING.CREATE);
  const paths = emailPaths(accountId);
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const search = useDebounce(query, 300);
  const [groups, setGroups] = useState<TEmailGroup[] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const creating = params.get("new") === "1";

  const setCreating = (open: boolean) => {
    const p = new URLSearchParams(params);
    if (open) p.set("new", "1");
    else p.delete("new");
    setParams(p, { replace: true });
  };

  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      setGroups((await emailPlusApi.groups(accountId, search || undefined)).data.docs ?? []);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, search]);
  useEffect(() => {
    void load();
  }, [load]);

  const totals = (groups ?? []).reduce((a, g) => ({ people: a.people + g.memberCount, bad: a.bad + g.counts.invalid }), { people: 0, bad: 0 });

  return (
    <FeatureGate feature={FEATURE.EMAIL_MARKETING}>
      <EmailPage>
        <PageHeader
          title="Groups"
          icon={UsersRound}
          description="Build a list once — from Excel, a Google Sheet, pasted emails or your contacts — then send campaigns to it."
          actions={
            canCreate && (
              <KyraButton onClick={() => setCreating(true)}>
                <Plus aria-hidden /> New group
              </KyraButton>
            )
          }
        />

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {groups && groups.length > 0 ? (
            <p className={cn("text-sm", MUTED)}>
              {num(groups.length)} groups · {num(totals.people)} people{totals.bad > 0 && <> · {num(totals.bad)} addresses not working</>}
            </p>
          ) : (
            <span />
          )}
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Search groups</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search groups" className={cn(INPUT, "pl-9")} />
          </label>
        </div>

        {state === "error" && (
          <div className="mt-4">
            <ErrorBanner text="Couldn't load groups." onRetry={load} />
          </div>
        )}

        <div className="mt-4">
          {!groups ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-44" />
              ))}
            </div>
          ) : !groups.length ? (
            <EmptyState
              icon={UsersRound}
              title={search ? "No groups match" : "Create your first group"}
              text={search ? "Try another name." : "For example “Christmas festival offer”. Upload a sheet or pick contacts, check the addresses, and send."}
              action={
                !search &&
                canCreate && (
                  <KyraButton onClick={() => setCreating(true)}>
                    <Plus aria-hidden /> New group
                  </KyraButton>
                )
              }
            />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {groups.map((g) => (
                <li key={g.id}>
                  <GroupCard group={g} to={paths.group(g.id)} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <CreateGroupDialog open={creating} onOpenChange={setCreating} accountId={accountId} />
      </EmailPage>
    </FeatureGate>
  );
}

function GroupCard({ group: g, to }: { group: TEmailGroup; to: string }) {
  const c = g.counts;
  const total = Math.max(1, g.memberCount);
  const bars = [
    { key: "valid", n: c.valid, color: "var(--ky-success)", label: "working" },
    { key: "risky", n: c.risky, color: "var(--ky-warning)", label: "risky" },
    { key: "invalid", n: c.invalid, color: "var(--ky-danger)", label: "not working" },
    { key: "rest", n: c.unknown + c.unchecked, color: "var(--ky-border-strong)", label: "not checked" },
  ];
  const kinds = Array.from(new Set(g.sources.map((s) => s.type)));
  return (
    <Link to={to} className={cn(CARD, "block h-full p-5 outline-none transition-colors hover:border-[var(--ky-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]")}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl text-white" style={{ background: groupColor(g.color) }}>
          <UsersRound className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-[var(--ky-text)]">{g.name}</p>
          <p className={cn("truncate text-xs", MUTED)}>{g.description || `Created ${day(g.createdAt)}`}</p>
        </div>
      </div>
      <p className="mt-4 text-2xl font-semibold tabular-nums text-[var(--ky-text)]">
        {num(g.memberCount)} <span className={cn("text-sm font-normal", MUTED)}>people</span>
      </p>
      <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]" role="img" aria-label={bars.map((b) => `${b.n} ${b.label}`).join(", ")}>
        {g.memberCount > 0 && bars.map((b) => b.n > 0 && <span key={b.key} style={{ width: `${(100 * b.n) / total}%`, background: b.color }} />)}
      </div>
      <div className={cn("mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs", MUTED)}>
        <span className="flex items-center gap-1">
          <ShieldCheck className="size-3.5" aria-hidden /> {g.lastVerifiedAt ? `Checked ${day(g.lastVerifiedAt)}` : "Not checked yet"}
        </span>
        {c.invalid > 0 && <span className="text-[var(--ky-danger)]">{num(c.invalid)} not working</span>}
        <span className="ml-auto flex gap-1.5" aria-label="Sources">
          {kinds.map((k) => {
            const Icon = SOURCE_ICON[k] ?? Users;
            return <Icon key={k} className="size-3.5" aria-hidden />;
          })}
        </span>
      </div>
    </Link>
  );
}

/** Name and colour. After creating, the group opens with "Add people" ready. */
export function CreateGroupDialog({ open, onOpenChange, accountId, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; accountId: string; onCreated?: (g: TEmailGroup) => void }) {
  const id = useId();
  const navigate = useNavigate();
  const paths = emailPaths(accountId);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState(GROUP_COLORS[0]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setName("");
      setDescription("");
      setError("");
      setColor(GROUP_COLORS[Math.floor(Math.random() * GROUP_COLORS.length)]);
    }
  }, [open]);
  const submit = async () => {
    if (!name.trim()) return setError("Give the group a name.");
    setBusy(true);
    try {
      const g = (await emailPlusApi.createGroup(accountId, { name: name.trim(), description: description.trim() || undefined, color })).data.doc;
      enqueueSnackbar(`Group “${g.name}” created`, { variant: "success" });
      onOpenChange(false);
      if (onCreated) onCreated(g);
      else navigate(`${paths.group(g.id)}?add=1`);
    } catch (e) {
      setError((e as ApiError)?.message || "Couldn't create the group.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DIALOG, "sm:max-w-md")}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UsersRound className="size-4" aria-hidden /> New group
          </DialogTitle>
          <DialogDescription>Next you'll add people from a sheet, a Google Sheet link, pasted emails or your contacts.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="space-y-1.5">
            <label htmlFor={`${id}-n`} className="text-sm font-medium">
              Group name
            </label>
            <input
              id={`${id}-n`}
              autoFocus
              value={name}
              maxLength={80}
              onChange={(e) => {
                setName(e.target.value);
                setError("");
              }}
              placeholder="Christmas festival offer group"
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-e` : undefined}
              className={INPUT}
            />
            {error && (
              <p id={`${id}-e`} className="text-xs text-[var(--ky-danger)]">
                {error}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${id}-d`} className="flex justify-between text-sm font-medium">
              Description <span className={cn("text-xs font-normal", MUTED)}>Optional</span>
            </label>
            <input id={`${id}-d`} value={description} maxLength={200} onChange={(e) => setDescription(e.target.value)} placeholder="Customers who bought in Dec 2025" className={INPUT} />
          </div>
          <fieldset>
            <legend className="text-sm font-medium">Colour</legend>
            <div className="mt-2 flex gap-2">
              {GROUP_COLORS.map((c) => (
                <label key={c} className="cursor-pointer">
                  <input type="radio" name={`${id}-c`} value={c} checked={color === c} onChange={() => setColor(c)} className="peer sr-only" />
                  <span
                    aria-label={c}
                    title={c}
                    className="block size-8 rounded-full ring-offset-2 ring-offset-[var(--ky-bg-surface)] peer-checked:ring-2 peer-checked:ring-[var(--ky-text)] peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--ky-ring)]"
                    style={{ background: groupColor(c) }}
                  />
                </label>
              ))}
            </div>
          </fieldset>
          <DialogFooter>
            <KyraButton type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" loading={busy} loadingText="Creating…">
              Create group
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
