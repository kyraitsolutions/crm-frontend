import { Ban, CalendarPlus, CircleAlert, Info, Mail, MailX, Plus, Search, ShieldAlert, ShieldOff, Trash2, UserMinus } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useId, useState } from "react";

import { KyraButton, KyraSelectField, KyraTh } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FEATURE } from "@/constants/subscription.constant";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { emailMarketingService } from "./services/email-marketing.service";
import { CARD, DIALOG, EmailPage, EmptyState, ErrorBanner, INPUT, MUTED, PageHeader, Pill, Skeleton, num, when } from "./ui/email-ui";

type TRow = { id: string; email: string; reason: string; source?: string; createdAt: string };
const REASONS: Record<string, { label: string; tone: "danger" | "warning" | "neutral"; icon: typeof Ban; text: string; locked?: boolean }> = {
  UNSUBSCRIBED: { label: "Unsubscribed", tone: "neutral", icon: UserMinus, text: "Clicked unsubscribe in an email.", locked: true },
  HARD_BOUNCE: { label: "Hard bounce", tone: "danger", icon: MailX, text: "The address doesn't exist, was suspended or the domain is gone." },
  SOFT_BOUNCES: { label: "Repeated soft bounces", tone: "warning", icon: CircleAlert, text: "Bounced 3 times in a row (mailbox full, server busy…)." },
  SPAM_COMPLAINT: { label: "Marked as spam", tone: "danger", icon: ShieldAlert, text: "Reported an email as spam.", locked: true },
  INVALID_EMAIL: { label: "Invalid address", tone: "warning", icon: Ban, text: "Not a real email address." },
};

/** Addresses Kyra never emails: unsubscribes, bounces and spam reports. Applies to every campaign. */
export default function SuppressionPage() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const canEdit = hasPermission(permissions, PERMISSIONS.EMAIL_MARKETING.UPDATE);
  const [query, setQuery] = useState("");
  const search = useDebounce(query, 300);
  const [reason, setReason] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ docs: TRow[]; total: number; pages: number; counts: Record<string, number> } | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [adding, setAdding] = useState(false);

  useEffect(() => setPage(1), [search, reason]);
  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      const res = await emailMarketingService.suppression(accountId, { page, search: search || undefined, reason: reason || undefined });
      const d = res.data as unknown as { docs: TRow[]; counts?: Record<string, number>; pagination?: { totalDocs?: number; totalPages?: number } };
      setData({ docs: d.docs ?? [], total: d.pagination?.totalDocs ?? 0, pages: d.pagination?.totalPages ?? 1, counts: d.counts ?? {} });
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId, page, search, reason]);
  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (row: TRow) => {
    if (!window.confirm(`Allow emails to ${row.email} again? Only do this if the address works now.`)) return;
    try {
      await emailMarketingService.removeSuppression(accountId, row.id);
      enqueueSnackbar(`${row.email} can get emails again`, { variant: "success" });
      await load();
    } catch (e) {
      enqueueSnackbar((e as ApiError)?.message || "Couldn't remove it.", { variant: "error" });
    }
  };

  const all = Object.values(data?.counts ?? {}).reduce((a, b) => a + b, 0);

  return (
    <FeatureGate feature={FEATURE.EMAIL_MARKETING}>
      <EmailPage>
        <PageHeader
          title="Suppression list"
          icon={ShieldOff}
          description="Kyra never emails these addresses, in any campaign or automation. Bounces and unsubscribes are added automatically."
          actions={
            canEdit && (
              <KyraButton variant="secondary" onClick={() => setAdding(true)}>
                <Plus aria-hidden /> Add address
              </KyraButton>
            )
          }
        />

        <section aria-label="By reason" className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {[["", { label: "All", icon: ShieldOff }] as const, ...Object.entries(REASONS)].map(([key, r]) => (
            <button
              key={key || "all"}
              type="button"
              aria-pressed={reason === key}
              onClick={() => setReason(key)}
              className={cn(CARD, "p-4 text-left outline-none hover:border-[var(--ky-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]", reason === key && "border-[var(--ky-brand-solid)]")}
            >
              <p className={cn("flex items-center gap-1.5 text-xs font-medium", MUTED)}>
                <r.icon className="size-3.5" aria-hidden /> {r.label}
              </p>
              <p className="mt-2 text-xl font-semibold tabular-nums text-[var(--ky-text)]">{num(key ? (data?.counts[key] ?? 0) : all)}</p>
            </button>
          ))}
        </section>

        <label className="relative mt-6 block w-full sm:w-80">
          <span className="sr-only">Search addresses</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search email" className={cn(INPUT, "pl-9")} />
        </label>

        {state === "error" && (
          <div className="mt-4">
            <ErrorBanner text="Couldn't load the list." onRetry={load} />
          </div>
        )}

        <div className={cn(CARD, "mt-4 overflow-hidden", state === "loading" && data && "opacity-60")}>
          {!data ? (
            <div className="space-y-2 p-4">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : !data.docs.length ? (
            <div className="p-4">
              <EmptyState icon={ShieldOff} title={search || reason ? "Nothing matches" : "Nobody on the list"} text={search || reason ? "Try another filter." : "Unsubscribes, bounces and spam reports will show up here."} />
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className={cn("border-b border-[var(--ky-border)] text-left text-xs", MUTED)}>
                  <KyraTh icon={Mail} className="px-4 py-3 font-medium sm:px-5">Email</KyraTh>
                  <KyraTh icon={Info} className="px-3 py-3 font-medium">Reason</KyraTh>
                  <KyraTh icon={CalendarPlus} className="hidden px-3 py-3 font-medium md:table-cell">Added</KyraTh>
                  <th className="w-12 px-3 py-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.docs.map((row) => {
                  const r = REASONS[row.reason] ?? { label: row.reason, tone: "neutral" as const, icon: Ban, text: "" };
                  const locked = r.locked && row.source !== "manual";
                  return (
                    <tr key={row.id} className="border-b border-[var(--ky-border)] last:border-0">
                      <td className="max-w-[18rem] truncate px-4 py-3 font-medium text-[var(--ky-text)] sm:px-5">{row.email}</td>
                      <td className="px-3 py-3">
                        <Pill tone={r.tone} icon={r.icon}>
                          <span title={r.text}>{r.label}</span>
                        </Pill>
                        {row.source === "manual" && <span className={cn("ml-2 text-xs", MUTED)}>added by hand</span>}
                      </td>
                      <td className={cn("hidden whitespace-nowrap px-3 py-3 text-xs md:table-cell", MUTED)}>{when(row.createdAt)}</td>
                      <td className="px-3 py-3">
                        {canEdit && !locked && (
                          <KyraButton variant="ghost" size="icon-sm" aria-label={`Allow emails to ${row.email} again`} title="Allow emails again" onClick={() => void remove(row)}>
                            <Trash2 aria-hidden />
                          </KyraButton>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        {data && data.pages > 1 && (
          <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 text-sm">
            <span className={MUTED}>
              Page {page} of {data.pages} · {num(data.total)} addresses
            </span>
            <span className="flex gap-2">
              <KyraButton size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </KyraButton>
              <KyraButton size="sm" variant="secondary" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
                Next
              </KyraButton>
            </span>
          </nav>
        )}
        <p className={cn("mt-4 text-xs", MUTED)}>People who unsubscribed or reported spam can't be added back by your team — they have to sign up again themselves.</p>

        <AddDialog open={adding} onOpenChange={setAdding} accountId={accountId} onAdded={load} />
      </EmailPage>
    </FeatureGate>
  );
}

function AddDialog({ open, onOpenChange, accountId, onAdded }: { open: boolean; onOpenChange: (o: boolean) => void; accountId: string; onAdded: () => void }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("UNSUBSCRIBED");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setEmail("");
      setError("");
      setReason("UNSUBSCRIBED");
    }
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DIALOG, "sm:max-w-md")}>
        <DialogHeader>
          <DialogTitle>Stop emailing an address</DialogTitle>
          <DialogDescription>For people who asked by phone or reply, or an address you know is dead.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Enter a valid email address.");
            setBusy(true);
            try {
              await emailMarketingService.addSuppression(accountId, { email: email.trim(), reason });
              enqueueSnackbar(`${email.trim()} won't get emails`, { variant: "success" });
              onOpenChange(false);
              onAdded();
            } catch (err) {
              setError((err as ApiError)?.message || "Couldn't add it.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="space-y-1.5">
            <label htmlFor={`${id}-e`} className="text-sm font-medium">
              Email
            </label>
            <input
              id={`${id}-e`}
              type="email"
              autoFocus
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError("");
              }}
              aria-invalid={!!error}
              className={INPUT}
              placeholder="name@company.com"
            />
            {error && <p className="text-xs text-[var(--ky-danger)]">{error}</p>}
          </div>
          <KyraSelectField
            id={`${id}-r`}
            label="Reason"
            options={[
              { value: "UNSUBSCRIBED", label: "Asked not to be emailed" },
              { value: "HARD_BOUNCE", label: "Address doesn't work" },
              { value: "INVALID_EMAIL", label: "Not a real address" },
            ]}
            value={reason}
            onValueChange={setReason}
          />
          <DialogFooter>
            <KyraButton type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" loading={busy} loadingText="Adding…">
              Add to list
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
