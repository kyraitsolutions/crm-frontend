import { AlertTriangle, Code2, Copy, ExternalLink, FileText, Inbox, Link2, MoreHorizontal, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { LEAD_FORM_PATHS } from "@/constants";
import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { alertManager } from "@/stores/alert.store";

import { timeAgo } from "../LeadCentre/list/lead-list.model";
import { embedCode, formLink, leadFormApi, type TLeadForm } from "./lead-form.api";

// Lead forms list (Figma N9): every form with its live switch, submissions and share links.

type TStatusFilter = "all" | "live" | "off";

const BUTTON =
  "inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 text-sm font-medium text-[var(--ky-text)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-50";
const PRIMARY =
  "inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[var(--ky-brand-600)] px-4 text-sm font-semibold text-white shadow-sm outline-none hover:bg-[var(--ky-brand-700)] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-300)]";

const toast = new ToastMessageService();

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error("Couldn't copy. Select the text and copy it yourself.");
  }
}

export default function LeadFormsPage() {
  const { accountId = "" } = useParams();
  const permissions = useAccountAccessStore((state) => state.permissions);
  const canCreate = hasPermission(permissions, PERMISSIONS.LEADS_FORMS.CREATE);
  const canEdit = hasPermission(permissions, PERMISSIONS.LEADS_FORMS.UPDATE);
  const canDelete = hasPermission(permissions, PERMISSIONS.LEADS_FORMS.DELETE);

  const [forms, setForms] = useState<TLeadForm[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<TStatusFilter>("all");

  const load = useCallback(async () => {
    if (!accountId) return;
    setError(null);
    try {
      const response = await leadFormApi.list(accountId);
      setForms(((response.data as { docs?: TLeadForm[] })?.docs ?? []) as TLeadForm[]);
    } catch (err) {
      setError((err as { message?: string })?.message || "Lead forms could not be loaded.");
    }
  }, [accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (forms ?? []).filter(
      (form) =>
        (status === "all" || (status === "live") === form.status) &&
        (!q || form.formTitle.toLowerCase().includes(q) || (form.formDescription || "").toLowerCase().includes(q) || form.formName.toLowerCase().includes(q)),
    );
  }, [forms, search, status]);

  const counts = useMemo(() => ({ all: forms?.length ?? 0, live: forms?.filter((f) => f.status).length ?? 0, off: forms?.filter((f) => !f.status).length ?? 0 }), [forms]);

  const setLive = async (form: TLeadForm, live: boolean) => {
    setForms((list) => list?.map((f) => (f.id === form.id ? { ...f, status: live } : f)) ?? null);
    try {
      await leadFormApi.update(accountId, form.id, { status: live });
      toast.success(live ? `“${form.formTitle}” is live` : `“${form.formTitle}” stopped taking responses`);
    } catch (err) {
      setForms((list) => list?.map((f) => (f.id === form.id ? { ...f, status: !live } : f)) ?? null);
      toast.apiError((err as { message?: string })?.message || "Couldn't change the form.");
    }
  };

  const remove = (form: TLeadForm) =>
    alertManager.show({
      type: "warning",
      title: "Delete this lead form?",
      message: `“${form.formTitle}” will stop taking responses and its link and embed code will stop working. Leads it already collected stay in Leads Centre.`,
      confirmText: "Delete form",
      cancelText: "Cancel",
      onConfirm: async () => {
        const before = forms;
        setForms((list) => list?.filter((f) => f.id !== form.id) ?? null);
        try {
          await leadFormApi.remove(accountId, form.id);
          toast.success("Form deleted");
        } catch (err) {
          setForms(before);
          toast.apiError((err as { message?: string })?.message || "Couldn't delete the form.");
        }
      },
    });

  return (
    <div className="min-w-0 px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ky-primary-text)]">CRM / Lead forms</p>
          <h1 className="mt-1 text-xl font-semibold leading-7 text-[var(--ky-text)]">Lead forms</h1>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Put a form on your website or share its link. Every response becomes a lead.</p>
        </div>
        {canCreate && (
          <Link to={LEAD_FORM_PATHS.getCreate(accountId)} className={PRIMARY}>
            <Plus className="size-4" /> New form
          </Link>
        )}
      </header>

      {error ? (
        <div role="alert" className="mt-6 flex flex-col items-center rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-6 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]">
            <AlertTriangle className="size-6" />
          </span>
          <p className="mt-3 text-base font-semibold text-[var(--ky-text)]">Lead forms could not be loaded</p>
          <p className="mt-1 max-w-sm text-sm text-[var(--ky-text-secondary)]">{error}</p>
          <button type="button" onClick={() => void load()} className={cn(BUTTON, "mt-4")}>
            Try again
          </button>
        </div>
      ) : forms && forms.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <FileText className="size-6" />
          </span>
          <p className="mt-3 text-base font-semibold text-[var(--ky-text)]">No lead forms yet</p>
          <p className="mt-1 max-w-sm text-sm text-[var(--ky-text-secondary)]">Build a form, put it on your website or share the link, and each response lands in Leads Centre.</p>
          {canCreate && (
            <Link to={LEAD_FORM_PATHS.getCreate(accountId)} className={cn(PRIMARY, "mt-4")}>
              <Plus className="size-4" /> Create your first form
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <label className="relative min-w-0 flex-1 basis-60">
              <span className="sr-only">Search forms</span>
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search forms"
                className="h-9 w-full rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] pl-9 pr-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:border-[var(--ky-brand-500)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
              />
            </label>
            <div role="radiogroup" aria-label="Show" className="flex gap-1.5">
              {(["all", "live", "off"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={status === value}
                  onClick={() => setStatus(value)}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                    status === value
                      ? "border-[var(--ky-brand-500)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
                      : "border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                  )}
                >
                  {value === "all" ? "All" : value === "live" ? "Live" : "Off"}
                  <span className="tabular-nums text-xs opacity-80">{forms ? counts[value] : "…"}</span>
                </button>
              ))}
            </div>
          </div>

          <ul className="mt-4 grid gap-4 sm:grid-cols-2 2xl:grid-cols-3" aria-busy={!forms}>
            {!forms
              ? Array.from({ length: 3 }, (_, i) => (
                  <li key={i} className="rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-5">
                    <Skeleton className="h-5 w-40" />
                    <Skeleton className="mt-2 h-4 w-56" />
                    <Skeleton className="mt-6 h-9 w-full" />
                  </li>
                ))
              : shown.map((form) => (
                  <FormCard
                    key={form.id}
                    form={form}
                    accountId={accountId}
                    canEdit={canEdit}
                    canDelete={canDelete}
                    onLive={(live) => void setLive(form, live)}
                    onDelete={() => remove(form)}
                  />
                ))}
          </ul>
          {forms && !shown.length && (
            <p className="mt-10 text-center text-sm text-[var(--ky-text-secondary)]">
              No forms match. <button type="button" className="font-semibold text-[var(--ky-primary-text)] hover:underline" onClick={() => { setSearch(""); setStatus("all"); }}>Show all forms</button>
            </p>
          )}
        </>
      )}
    </div>
  );
}

function FormCard({ form, accountId, canEdit, canDelete, onLive, onDelete }: { form: TLeadForm; accountId: string; canEdit: boolean; canDelete: boolean; onLive: (live: boolean) => void; onDelete: () => void }) {
  const leadsHref = `/dashboard/account/${accountId}/leads?form=${form.id}`;
  return (
    <li className="flex min-w-0 flex-col rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={canEdit ? LEAD_FORM_PATHS.update(accountId, form.id) : LEAD_FORM_PATHS.getView(accountId, form.id)} className="block truncate text-base font-semibold text-[var(--ky-text)] outline-none hover:underline focus-visible:underline">
            {form.formTitle}
          </Link>
          <p className="mt-0.5 line-clamp-2 text-sm text-[var(--ky-text-secondary)]">{form.formDescription || `${form.fields.length} fields`}</p>
        </div>
        <label className="flex shrink-0 items-center gap-2 text-xs font-medium text-[var(--ky-text-secondary)]">
          <span className={form.status ? "text-[var(--ky-success)]" : undefined}>{form.status ? "Live" : "Off"}</span>
          <Switch checked={form.status} disabled={!canEdit} onCheckedChange={onLive} aria-label={`${form.formTitle} takes responses`} className="data-[state=checked]:bg-[var(--ky-brand-solid)]" />
        </label>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[var(--ky-bg-surface-sunken)] p-3 text-sm">
        <div>
          <dt className="text-xs text-[var(--ky-text-secondary)]">Responses</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[var(--ky-text)]">
            {form.submissions > 0 ? (
              <Link to={leadsHref} className="inline-flex items-center gap-1 hover:underline">
                {form.submissions.toLocaleString("en-IN")} <Inbox className="size-3.5 opacity-60" aria-label="Open in Leads Centre" />
              </Link>
            ) : (
              "0"
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--ky-text-secondary)]">Last response</dt>
          <dd className="mt-0.5 font-semibold text-[var(--ky-text)]">{form.lastSubmissionAt ? timeAgo(form.lastSubmissionAt) : "None yet"}</dd>
        </div>
      </dl>

      <div className="mt-4 flex items-center gap-2">
        {canEdit && (
          <Link to={LEAD_FORM_PATHS.update(accountId, form.id)} className={BUTTON}>
            <Pencil className="size-4" /> Edit
          </Link>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={BUTTON}>
              <Link2 className="size-4" /> Share
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuItem className="gap-2" onSelect={() => void copy(formLink(form.id), "Link")}>
              <Copy className="size-4" /> Copy link
            </DropdownMenuItem>
            <DropdownMenuItem className="gap-2" onSelect={() => void copy(embedCode(form.id), "Embed code")}>
              <Code2 className="size-4" /> Copy embed code
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="gap-2">
              <a href={formLink(form.id)} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="size-4" /> Open the form
              </a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {canDelete && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label={`More for ${form.formTitle}`} className={cn(BUTTON, "ml-auto px-2")}>
                <MoreHorizontal className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem asChild className="gap-2">
                <Link to={leadsHref}>
                  <Inbox className="size-4" /> See its leads
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="gap-2 text-[var(--ky-danger)] focus:text-[var(--ky-danger)]" onSelect={onDelete}>
                <Trash2 className="size-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </li>
  );
}
