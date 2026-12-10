import { Copy, Ellipsis, LayoutTemplate, Pencil, Plus, Search, Send, Trash2 } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { EmailPreviewFrame } from "@/components/email/editor/rich-email-editor";
import { KyraButton } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FEATURE } from "@/constants/subscription.constant";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { CreateTemplateDialog, TEMPLATE_CATEGORIES } from "./components/CreateTemplateDialog";
import { emailPaths } from "./email-paths";
import { emailMarketingService } from "./services/email-marketing.service";
import type { EmailTemplate } from "./types";
import { CARD, EmailPage, EmptyState, ErrorBanner, INPUT, MUTED, PageHeader, Pill, Skeleton } from "./ui/email-ui";

const tid = (t: EmailTemplate) => String(t.id ?? t._id);

/** Saved emails to start campaigns and automations from. */
export default function TemplatesPage() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const can = (p: string) => hasPermission(permissions, p);
  const paths = emailPaths(accountId);
  const [params, setParams] = useSearchParams();
  const [templates, setTemplates] = useState<EmailTemplate[] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [editing, setEditing] = useState<EmailTemplate | null>(null);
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
      setTemplates(((await emailMarketingService.templates(accountId)).data.docs ?? []) as EmailTemplate[]);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId]);
  useEffect(() => {
    void load();
  }, [load]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (templates ?? []).filter((t) => (!category || (t.category ?? "general") === category) && (!q || `${t.name} ${t.subject}`.toLowerCase().includes(q)));
  }, [templates, query, category]);
  const usedCategories = useMemo(() => TEMPLATE_CATEGORIES.filter((c) => templates?.some((t) => (t.category ?? "general") === c.value)), [templates]);

  const duplicate = async (t: EmailTemplate) => {
    try {
      await emailMarketingService.duplicateTemplate(accountId, tid(t));
      enqueueSnackbar("Copy created", { variant: "success" });
      await load();
    } catch (e) {
      enqueueSnackbar((e as ApiError)?.message || "Couldn't copy it.", { variant: "error" });
    }
  };
  const remove = async (t: EmailTemplate) => {
    if (!window.confirm(`Delete the template “${t.name}”? Campaigns already made from it aren't affected.`)) return;
    try {
      await emailMarketingService.deleteTemplate(accountId, tid(t));
      enqueueSnackbar("Template deleted", { variant: "success" });
      await load();
    } catch (e) {
      enqueueSnackbar((e as ApiError)?.message || "Couldn't delete it.", { variant: "error" });
    }
  };

  return (
    <FeatureGate feature={FEATURE.EMAIL_MARKETING}>
      <EmailPage>
        <PageHeader
          title="Templates"
          icon={LayoutTemplate}
          description="Save an email once, then start any campaign or automation from it."
          actions={
            can(PERMISSIONS.EMAIL_MARKETING.CREATE) && (
              <KyraButton onClick={() => setCreating(true)}>
                <Plus aria-hidden /> New template
              </KyraButton>
            )
          }
        />

        {!!templates?.length && (
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div role="radiogroup" aria-label="Category" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
              {[{ value: "", label: "All" }, ...usedCategories].map((c) => (
                <button
                  key={c.value || "all"}
                  type="button"
                  role="radio"
                  aria-checked={category === c.value}
                  onClick={() => setCategory(c.value)}
                  className={cn(
                    "h-8 shrink-0 rounded-full border px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                    category === c.value ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "border-[var(--ky-border)] text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <label className="relative block w-full sm:w-72">
              <span className="sr-only">Search templates</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search templates" className={cn(INPUT, "pl-9")} />
            </label>
          </div>
        )}

        {state === "error" && (
          <div className="mt-4">
            <ErrorBanner text="Couldn't load templates." onRetry={load} />
          </div>
        )}

        <div className="mt-4">
          {!templates ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-72" />
              ))}
            </div>
          ) : !shown.length ? (
            <EmptyState
              icon={LayoutTemplate}
              title={templates.length ? "No templates match" : "No templates yet"}
              text={templates.length ? "Try another category or search." : "Write a festival offer, a newsletter or a welcome email once and reuse it."}
              action={
                !templates.length &&
                can(PERMISSIONS.EMAIL_MARKETING.CREATE) && (
                  <KyraButton onClick={() => setCreating(true)}>
                    <Plus aria-hidden /> Create your first template
                  </KyraButton>
                )
              }
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((t) => (
                <li key={tid(t)} className={cn(CARD, "flex flex-col overflow-hidden")}>
                  <button type="button" onClick={() => setEditing(t)} className="pointer-events-auto block h-44 overflow-hidden border-b border-[var(--ky-border)] bg-white text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]" aria-label={`Edit ${t.name}`}>
                    <span className="pointer-events-none block h-full">
                      <EmailPreviewFrame html={t.html} className="h-[22rem] origin-top-left scale-50 [width:200%]" title={`Preview of ${t.name}`} />
                    </span>
                  </button>
                  <div className="flex flex-1 items-start gap-2 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-[var(--ky-text)]">{t.name}</p>
                      <p className={cn("truncate text-xs", MUTED)}>{t.subject}</p>
                      <Pill className="mt-2">{TEMPLATE_CATEGORIES.find((c) => c.value === (t.category ?? "general"))?.label ?? t.category}</Pill>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <KyraButton variant="ghost" size="icon-sm" aria-label={`Actions for ${t.name}`}>
                          <Ellipsis aria-hidden />
                        </KyraButton>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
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
                            <Copy className="size-4" aria-hidden /> Duplicate
                          </DropdownMenuItem>
                        )}
                        {can(PERMISSIONS.EMAIL_MARKETING.DELETE) && (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => void remove(t)} className="text-[var(--ky-danger)] focus:text-[var(--ky-danger)]">
                              <Trash2 className="size-4" aria-hidden /> Delete
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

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
