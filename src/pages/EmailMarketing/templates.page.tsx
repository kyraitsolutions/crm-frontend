import {
  BarChart3,
  Copy,
  Download,
  Ellipsis,
  Eye,
  LayoutTemplate,
  MailOpen,
  MousePointerClick,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  Trophy,
  Workflow,
  X,
} from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { EmailPreviewFrame } from "@/components/email/editor/rich-email-editor";
import { KyraButton, KyraCombobox, KyraSlidingTabs, type TSlidingTab } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { FEATURE } from "@/constants/subscription.constant";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { CreateTemplateDialog, templateCategoryLabel } from "./components/CreateTemplateDialog";
import { emailPaths } from "./email-paths";
import { emailMarketingService } from "./services/email-marketing.service";
import type { EmailTemplate } from "./types";
import { CARD, DIALOG, EmailPage, EmptyState, ErrorBanner, INPUT, MUTED, PageHeader, Pill, Skeleton, day, num, pct } from "./ui/email-ui";
import { bestTemplate, downloadTemplatesReport, templateTotals } from "./ui/email-report";

const tid = (t: EmailTemplate) => String(t.id ?? t._id);

const SORTS = [
  { value: "recent", label: "Recently edited" },
  { value: "used", label: "Most sent" },
  { value: "opens", label: "Best open rate" },
  { value: "name", label: "Name A–Z" },
] as const;
type TSort = (typeof SORTS)[number]["value"];

/** Where a template is used, in words: "2 campaigns and 1 automation". */
export const templateUsage = (t: EmailTemplate) => {
  const parts: string[] = [];
  const campaigns = t.stats?.campaigns ?? 0;
  const automations = t.automations?.length ?? 0;
  if (campaigns) parts.push(`${campaigns} campaign${campaigns === 1 ? "" : "s"}`);
  if (automations) parts.push(`${automations} automation${automations === 1 ? "" : "s"}`);
  return parts.join(" and ");
};

/** Saved emails to start campaigns and automations from, with how each one performed. */
export default function TemplatesPage() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const workspace = useAuthStore((s) => s.accountName) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const can = (p: string) => hasPermission(permissions, p);
  const paths = emailPaths(accountId);
  const [params, setParams] = useSearchParams();
  const [templates, setTemplates] = useState<EmailTemplate[] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<EmailTemplate | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<EmailTemplate | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const creating = params.get("new") === "1";
  const category = params.get("category") ?? "all";
  const sort = (SORTS.some((s) => s.value === params.get("sort")) ? params.get("sort") : "recent") as TSort;

  const update = (next: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v == null || v === "") p.delete(k);
      else p.set(k, v);
    }
    setParams(p, { replace: true });
  };
  const setCreating = (open: boolean) => update({ new: open ? "1" : null });

  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      setTemplates(((await emailMarketingService.templates(accountId)).data.docs ?? []) as EmailTemplate[]);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId]);
  useEffect(() => {
    void load();
  }, [load]);

  const all = useMemo(() => templates ?? [], [templates]);
  const totals = useMemo(() => templateTotals(all), [all]);
  const best = useMemo(() => bestTemplate(all), [all]);

  const tabs = useMemo<TSlidingTab<string>[]>(() => {
    const counts = new Map<string, number>();
    for (const t of all) counts.set(t.category || "general", (counts.get(t.category || "general") ?? 0) + 1);
    return [
      { value: "all", label: "All", count: all.length },
      ...[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([value, count]) => ({ value, label: templateCategoryLabel(value), count })),
    ];
  }, [all]);
  const activeTab = tabs.some((t) => t.value === category) ? category : "all";

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = all.filter((t) => (activeTab === "all" || (t.category || "general") === activeTab) && (!q || `${t.name} ${t.subject}`.toLowerCase().includes(q)));
    const by: Record<TSort, (a: EmailTemplate, b: EmailTemplate) => number> = {
      recent: (a, b) => +new Date(b.updatedAt ?? 0) - +new Date(a.updatedAt ?? 0),
      used: (a, b) => (b.stats?.sent ?? 0) - (a.stats?.sent ?? 0),
      opens: (a, b) => (b.stats?.openRate ?? -1) - (a.stats?.openRate ?? -1),
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return [...rows].sort(by[sort]);
  }, [all, activeTab, query, sort]);

  const preview = all.find((t) => tid(t) === previewId) ?? null;

  const duplicate = async (t: EmailTemplate) => {
    try {
      await emailMarketingService.duplicateTemplate(accountId, tid(t));
      enqueueSnackbar("Copy created", { variant: "success" });
      await load();
    } catch (e) {
      enqueueSnackbar((e as ApiError)?.message || "Couldn't copy it.", { variant: "error" });
    }
  };
  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await emailMarketingService.deleteTemplate(accountId, tid(deleting));
      enqueueSnackbar("Template deleted", { variant: "success" });
      if (previewId === tid(deleting)) setPreviewId(null);
      setDeleting(null);
      await load();
    } catch (e) {
      enqueueSnackbar((e as ApiError)?.message || "Couldn't delete it.", { variant: "error" });
    } finally {
      setBusy(false);
    }
  };
  const exportPdf = async () => {
    setExporting(true);
    try {
      await downloadTemplatesReport(all, workspace);
    } catch {
      enqueueSnackbar("Couldn't create the PDF. Try again.", { variant: "error" });
    } finally {
      setExporting(false);
    }
  };

  const menu = (t: EmailTemplate) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <KyraButton variant="ghost" size="icon-sm" aria-label={`Actions for ${t.name}`}>
          <Ellipsis aria-hidden />
        </KyraButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
        <DropdownMenuItem onSelect={() => setPreviewId(tid(t))}>
          <Eye className="size-4" aria-hidden /> Preview and results
        </DropdownMenuItem>
        {can(PERMISSIONS.EMAIL_MARKETING.CREATE) && (
          <DropdownMenuItem asChild>
            <Link to={`${paths.createCampaign}?template=${tid(t)}`}>
              <Send className="size-4" aria-hidden /> Use in a campaign
            </Link>
          </DropdownMenuItem>
        )}
        {can(PERMISSIONS.EMAIL_MARKETING.UPDATE) && (
          <DropdownMenuItem onSelect={() => setEditing(t)}>
            <Pencil className="size-4" aria-hidden /> Edit
          </DropdownMenuItem>
        )}
        {can(PERMISSIONS.EMAIL_MARKETING.CREATE) && (
          <DropdownMenuItem onSelect={() => void duplicate(t)}>
            <Copy className="size-4" aria-hidden /> Make a copy
          </DropdownMenuItem>
        )}
        {can(PERMISSIONS.EMAIL_MARKETING.DELETE) && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setDeleting(t)} className="text-[var(--ky-danger)] focus:text-[var(--ky-danger)]">
              <Trash2 className="size-4" aria-hidden /> Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <FeatureGate feature={FEATURE.EMAIL_MARKETING}>
      <EmailPage className="@container">
        <PageHeader
          title="Templates"
          icon={LayoutTemplate}
          description="Save an email once, start any campaign or automation from it, and see how it performs."
          actions={
            <>
              {!!all.length && (
                <KyraButton variant="secondary" onClick={() => void exportPdf()} loading={exporting} loadingText="Preparing…">
                  <Download aria-hidden /> Download PDF
                </KyraButton>
              )}
              {can(PERMISSIONS.EMAIL_MARKETING.CREATE) && (
                <KyraButton onClick={() => setCreating(true)}>
                  <Plus aria-hidden /> New template
                </KyraButton>
              )}
            </>
          }
        />

        <section aria-label="Key numbers" className="mt-6 grid grid-cols-2 gap-3 @4xl:grid-cols-4">
          <Stat icon={LayoutTemplate} tone="text-[var(--ky-primary-text)]" label="Templates" value={templates ? num(totals.templates) : null} hint={`${num(totals.used)} in use`} />
          <Stat icon={Send} tone="text-sky-600 dark:text-sky-300" label="Emails sent" value={templates ? num(totals.sent) : null} hint={`From ${num(totals.campaigns)} campaign${totals.campaigns === 1 ? "" : "s"}`} />
          <Stat
            icon={MailOpen}
            tone="text-emerald-600 dark:text-emerald-300"
            label="Open rate"
            value={templates ? pct(totals.openRate) : null}
            hint={totals.clickRate == null ? "No sends yet" : `${pct(totals.clickRate)} clicked`}
          />
          <Stat
            icon={Trophy}
            tone="text-violet-600 dark:text-violet-300"
            label="Best open rate"
            value={templates ? (best ? pct(best.stats?.openRate) : "—") : null}
            hint={best ? best.name : "Send 20+ emails to rank"}
            onClick={best ? () => setPreviewId(tid(best)) : undefined}
          />
        </section>

        <section aria-label="Templates" className={cn(CARD, "mt-4 overflow-hidden")}>
          {!!all.length && (
            <div className="flex flex-col gap-3 p-4 @4xl:flex-row @4xl:items-center @4xl:justify-between">
              <KyraSlidingTabs label="Category" items={tabs} value={activeTab} onChange={(v) => update({ category: v === "all" ? null : v })} className="min-w-0" />
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <KyraCombobox aria-label="Sort" options={SORTS} value={sort} searchable={false} onValueChange={(v) => update({ sort: v === "recent" ? null : v })} className="h-10 sm:w-44" />
                <label className="relative block w-full sm:w-64">
                  <span className="sr-only">Search templates</span>
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
                  <input type="search" value={query} maxLength={100} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or subject" className={cn(INPUT, "h-10 pl-9")} />
                </label>
              </div>
            </div>
          )}

          {state === "error" && (
            <div className="px-4 pb-4 pt-4">
              <ErrorBanner text={templates ? "Couldn't refresh. Showing the last list loaded." : "Couldn't load templates."} onRetry={load} />
            </div>
          )}

          <div className={cn("p-4", !!all.length && "border-t border-[var(--ky-border)]")}>
            {!templates ? (
              state !== "error" && (
                <div className="grid gap-4 @2xl:grid-cols-2 @6xl:grid-cols-3" aria-busy="true" aria-label="Loading templates">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-80" />
                  ))}
                </div>
              )
            ) : !shown.length ? (
              <EmptyState
                icon={LayoutTemplate}
                title={all.length ? "No templates match" : "No templates yet"}
                text={all.length ? "Try another category or search." : "Write a festival offer, a newsletter or a welcome email once and reuse it in campaigns and automations."}
                action={
                  !all.length &&
                  can(PERMISSIONS.EMAIL_MARKETING.CREATE) && (
                    <KyraButton onClick={() => setCreating(true)}>
                      <Plus aria-hidden /> Create your first template
                    </KyraButton>
                  )
                }
              />
            ) : (
              <ul className="grid gap-4 @2xl:grid-cols-2 @6xl:grid-cols-3">
                {shown.map((t) => (
                  <li key={tid(t)} className={cn(CARD, "flex min-w-0 flex-col overflow-hidden")}>
                    <button
                      type="button"
                      onClick={() => setPreviewId(tid(t))}
                      className="block h-44 overflow-hidden border-b border-[var(--ky-border)] bg-white text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ky-ring)]"
                      aria-label={`Preview ${t.name}`}
                    >
                      <span className="pointer-events-none block h-full">
                        <EmailPreviewFrame html={t.html} className="h-[22rem] origin-top-left scale-50 w-[200%]" title={`Preview of ${t.name}`} />
                      </span>
                    </button>
                    <div className="flex flex-1 flex-col gap-3 p-4">
                      <div className="flex items-start gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-[var(--ky-text)]">{t.name}</p>
                          <p className={cn("truncate text-xs", MUTED)}>{t.subject}</p>
                        </div>
                        {menu(t)}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Pill>{templateCategoryLabel(t.category)}</Pill>
                        {t.status === "draft" && <Pill tone="warning">Draft</Pill>}
                        {t.status === "archived" && <Pill>Archived</Pill>}
                      </div>
                      <dl className="mt-auto grid grid-cols-3 gap-2 rounded-xl bg-[var(--ky-bg-surface-sunken)] px-3 py-2.5 text-center">
                        <Metric label="Sent" value={num(t.stats?.sent ?? 0)} />
                        <Metric label="Opens" value={pct(t.stats?.openRate)} />
                        <Metric label="Clicks" value={pct(t.stats?.clickRate)} />
                      </dl>
                      <p className={cn("truncate text-xs", MUTED)}>
                        {templateUsage(t) ? `Used in ${templateUsage(t)}` : "Not used yet"}
                        {t.lastUsedAt ? ` · last ${day(t.lastUsedAt)}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <TemplateSheet
          template={preview}
          onClose={() => setPreviewId(null)}
          actions={
            preview && (
              <>
                {can(PERMISSIONS.EMAIL_MARKETING.UPDATE) && (
                  <KyraButton variant="secondary" onClick={() => setEditing(preview)}>
                    <Pencil aria-hidden /> Edit
                  </KyraButton>
                )}
                {can(PERMISSIONS.EMAIL_MARKETING.CREATE) && (
                  <KyraButton asChild>
                    <Link to={`${paths.createCampaign}?template=${tid(preview)}`}>
                      <Send aria-hidden /> Use in a campaign
                    </Link>
                  </KyraButton>
                )}
              </>
            )
          }
        />

        <Dialog open={!!deleting} onOpenChange={(o) => !o && !busy && setDeleting(null)}>
          <DialogContent className={cn(DIALOG, "sm:max-w-md")}>
            <DialogHeader>
              <DialogTitle>Delete “{deleting?.name}”?</DialogTitle>
              <DialogDescription>
                {deleting && templateUsage(deleting)
                  ? `It's used in ${templateUsage(deleting)}. They keep their own copy of the email and carry on as before.`
                  : "Campaigns already made from it aren't affected."}{" "}
                This can't be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <KyraButton variant="ghost" onClick={() => setDeleting(null)} disabled={busy}>
                Cancel
              </KyraButton>
              <KyraButton variant="danger-solid" onClick={() => void remove()} loading={busy} loadingText="Deleting…">
                Delete template
              </KyraButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <CreateTemplateDialog
          open={creating || !!editing}
          template={editing}
          accountId={accountId}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onCreated={() => {
            setCreating(false);
            setEditing(null);
            void load();
          }}
        />
      </EmailPage>
    </FeatureGate>
  );
}

function Stat({ icon: Icon, tone, label, value, hint, onClick }: { icon: typeof Send; tone: string; label: string; value: string | null; hint: string; onClick?: () => void }) {
  const body = (
    <>
      <span className="flex items-center gap-2 text-xs font-medium text-[var(--ky-text-secondary)]">
        <Icon className={cn("size-4", tone)} aria-hidden /> {label}
      </span>
      {value == null ? <Skeleton className="mt-2 h-7 w-16" /> : <span className="mt-1.5 block text-2xl font-semibold tabular-nums text-[var(--ky-text)]">{value}</span>}
      <span className={cn("mt-1 block truncate text-xs", MUTED)} title={hint}>
        {hint}
      </span>
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(CARD, "min-w-0 p-4 text-left outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] sm:p-5")}>
      {body}
    </button>
  ) : (
    <div className={cn(CARD, "min-w-0 p-4 sm:p-5")}>{body}</div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className={cn("text-[11px]", MUTED)}>{label}</dt>
      <dd className="truncate text-sm font-semibold tabular-nums text-[var(--ky-text)]">{value}</dd>
    </div>
  );
}

/** Full preview of a template with its campaign results and where it's used. */
function TemplateSheet({ template, onClose, actions }: { template: EmailTemplate | null; onClose: () => void; actions?: ReactNode }) {
  const s = template?.stats;
  return (
    <Sheet open={!!template} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0 text-[var(--ky-text)] sm:max-w-[560px] [&>button:last-child]:hidden">
        {template && (
          <>
            <div className="flex items-start justify-between gap-3 border-b border-[var(--ky-border)] px-5 py-4">
              <div className="min-w-0">
                <p className={cn("text-xs", MUTED)}>{templateCategoryLabel(template.category)} template</p>
                <SheetTitle className="mt-0.5 truncate text-lg font-semibold text-[var(--ky-text)]">{template.name}</SheetTitle>
                <SheetDescription className={cn("truncate text-sm", MUTED)}>{template.subject}</SheetDescription>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--ky-border)] text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
              <section aria-label="Results">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--ky-text)]">
                  <BarChart3 className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Results
                </h3>
                {s && s.sent > 0 ? (
                  <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <SheetStat label="Campaigns" value={num(s.campaigns)} />
                    <SheetStat label="Sent" value={num(s.sent)} note={`${num(s.delivered)} delivered`} />
                    <SheetStat label="Opened" value={pct(s.openRate)} note={`${num(s.opened)} opens`} icon={MailOpen} />
                    <SheetStat label="Clicked" value={pct(s.clickRate)} note={`${num(s.clicked)} clicks`} icon={MousePointerClick} />
                    <SheetStat label="Bounced" value={num(s.bounced)} />
                    <SheetStat label="Unsubscribed" value={num(s.unsubscribed)} />
                    <SheetStat label="Last used" value={day(template.lastUsedAt)} className="col-span-2" />
                  </dl>
                ) : (
                  <p className={cn("rounded-xl bg-[var(--ky-bg-surface-sunken)] px-3 py-2.5 text-sm", MUTED)}>
                    {s?.campaigns ? "Its campaigns haven't sent yet." : "Not sent in a campaign yet. Results show here after the first send."}
                  </p>
                )}
              </section>

              {!!template.automations?.length && (
                <section aria-label="Automations">
                  <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--ky-text)]">
                    <Workflow className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Used in automations
                  </h3>
                  <ul className="divide-y divide-[var(--ky-border)] rounded-xl border border-[var(--ky-border)]">
                    {template.automations.map((a) => (
                      <li key={a.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                        <span className="truncate text-[var(--ky-text)]">{a.name}</span>
                        <Pill tone={a.status === "active" ? "success" : "neutral"}>{a.status.charAt(0).toUpperCase() + a.status.slice(1)}</Pill>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section aria-label="Email">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--ky-text)]">
                  <Eye className="size-4 text-[var(--ky-text-secondary)]" aria-hidden /> Email
                </h3>
                {template.preheader && <p className={cn("mb-2 text-xs", MUTED)}>Preview text: {template.preheader}</p>}
                <div className="overflow-hidden rounded-xl border border-[var(--ky-border)] bg-white">
                  <EmailPreviewFrame html={template.html} className="h-[28rem] w-full" title={`Email of ${template.name}`} />
                </div>
              </section>
            </div>

            {actions && <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--ky-border)] px-5 py-3">{actions}</div>}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function SheetStat({ label, value, note, icon: Icon, className }: { label: string; value: string; note?: string; icon?: typeof Send; className?: string }) {
  return (
    <div className={cn("min-w-0 rounded-xl bg-[var(--ky-bg-surface-sunken)] px-3 py-2.5", className)}>
      <dt className={cn("flex items-center gap-1 text-[11px]", MUTED)}>
        {Icon && <Icon className="size-3" aria-hidden />} {label}
      </dt>
      <dd className="truncate text-base font-semibold tabular-nums text-[var(--ky-text)]">{value}</dd>
      {note && <dd className={cn("truncate text-[11px]", MUTED)}>{note}</dd>}
    </div>
  );
}
