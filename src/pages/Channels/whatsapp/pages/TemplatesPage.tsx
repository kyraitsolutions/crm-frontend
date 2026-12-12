import { ChevronLeft, ChevronRight, Eye, FileText, Plus, RotateCw, Search, Star, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Skeleton } from "@/components/ui/skeleton";
import { WHATSAPP_PATHS } from "@/constants/routes/whatsapp.path";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores";
import { timeAgo } from "@/utils/date.utils";
import { TemplatePreviewSheet } from "../settings/TemplatePreviewSheet";
import { languageLabel, TemplateStatusBadge, templateTypeLabel, titleCase } from "../settings/template-display";
import { WA_BUTTON, WA_CARD, WA_ICON_BUTTON, WA_PRIMARY, WA_THEAD, WhatsAppPageHeader, WhatsAppStateCard } from "../settings/WhatsAppPageHeader";
import { useTemplateListStore, type TTemplateCounts } from "../store/template-list.store";
import type { TTemplate } from "../types/templates";

/** Tabs (Figma N7 "Templates"): "Action required" covers everything WhatsApp turned down or stopped. */
export const TEMPLATE_TABS: { id: string; label: string; status?: string; count: keyof TTemplateCounts }[] = [
  { id: "all", label: "All", count: "all" },
  { id: "draft", label: "Draft", status: "DRAFT", count: "draft" },
  { id: "pending", label: "Pending", status: "PENDING", count: "pending" },
  { id: "approved", label: "Approved", status: "APPROVED", count: "approved" },
  { id: "action-required", label: "Action required", status: "REJECTED,PAUSED,DISABLED", count: "actionRequired" },
];

const COLUMNS = ["Name", "Category", "Status", "Type", "Language", "Created", "Last used"];

const TemplatesPage = () => {
  const navigate = useNavigate();
  const accountId = useAuthStore((state) => state.accountId);
  const { templates, fetchTemplates, filters, setStatus, setSearch, setPage, loading, counts, pagination } = useTemplateListStore((state) => state);

  const [active, setActive] = useState("all");
  const [query, setQuery] = useState(filters.search ?? "");
  const [failed, setFailed] = useState(false);
  const [preview, setPreview] = useState<TTemplate | null>(null);
  const debounced = useDebounce(query, 400);

  useEffect(() => {
    setSearch(debounced.trim());
  }, [debounced, setSearch]);

  useEffect(() => {
    if (!accountId) return;
    setFailed(false);
    fetchTemplates(String(accountId)).catch(() => setFailed(true));
  }, [filters, accountId, fetchTemplates]);

  const selectTab = (id: string) => {
    setActive(id);
    setStatus(TEMPLATE_TABS.find((t) => t.id === id)?.status);
  };

  const rows = (templates ?? []) as TTemplate[];
  const total = (pagination as { totalDocs?: number })?.totalDocs ?? rows.length;
  const page = Number(filters.page) || 1;
  const totalPages = Math.max(1, Number(pagination?.totalPages) || 1);
  const showSkeleton = loading && (rows.length === 0 || !counts);

  return (
    <div className="w-full">
      <WhatsAppPageHeader
        icon={FileText}
        title="Templates"
        description="Manage the message templates you use to start WhatsApp chats."
        actions={
          <button type="button" onClick={() => navigate(WHATSAPP_PATHS.createTemplates())} className={cn(WA_PRIMARY, "h-10")}>
            <Plus className="size-4" aria-hidden /> Create template
          </button>
        }
      />

      <section className={cn(WA_CARD, "overflow-hidden")} aria-label="Templates">
        <div className="flex flex-col gap-3 px-4 py-3.5 2xl:flex-row 2xl:items-center 2xl:justify-between">
          <div role="tablist" aria-label="Template status" className="-mx-1 flex min-w-0 items-center gap-1 overflow-x-auto px-1">
            {TEMPLATE_TABS.map((tab) => {
              const selected = tab.id === active;
              const n = counts?.[tab.count];
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => selectTab(tab.id)}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                    selected ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)]",
                  )}
                >
                  {tab.label}
                  <span
                    className={cn(
                      "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-medium tabular-nums",
                      selected ? "bg-[var(--ky-bg-surface)] text-[var(--ky-primary-text)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
                    )}
                  >
                    {n ?? "–"}
                  </span>
                </button>
              );
            })}
          </div>
          <label className="relative block w-full shrink-0 sm:max-w-sm 2xl:w-72">
            <span className="sr-only">Search templates</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
            <input
              type="search"
              placeholder="Search by name"
              value={query}
              maxLength={100}
              onChange={(e) => setQuery(e.target.value)}
              className="h-10 w-full rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] pl-9 pr-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className={cn(WA_THEAD, "border-t")}>
                {COLUMNS.map((c, i) => (
                  <th key={c} className={cn("whitespace-nowrap py-3 font-medium", i === 0 ? "px-5" : "px-4")}>
                    {c}
                  </th>
                ))}
                <th className="px-5 py-3 text-right font-medium">Preview</th>
              </tr>
            </thead>
            {!showSkeleton && !failed && rows.length > 0 && (
              <tbody className="divide-y divide-[var(--ky-border)]">
                {rows.map((item) => (
                  <tr key={item.id} className="text-[var(--ky-text-secondary)] transition-colors hover:bg-[var(--ky-bg-surface-sunken)]">
                    <td className="max-w-[260px] px-5 py-4">
                      <span className="flex items-center gap-2 font-semibold text-[var(--ky-text)]">
                        <span className="truncate">{item.name}</span>
                        {item.isFavourite && <Star className="size-3.5 shrink-0 fill-[var(--ky-warning)] text-[var(--ky-warning)]" aria-label="Favourite" />}
                      </span>
                    </td>
                    <td className="px-4 py-4">{titleCase(item.category)}</td>
                    <td className="px-4 py-4">
                      <TemplateStatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-4">{templateTypeLabel(item.components)}</td>
                    <td className="whitespace-nowrap px-4 py-4">{languageLabel(item.language)}</td>
                    <td className="whitespace-nowrap px-4 py-4">{timeAgo(item.createdAt)}</td>
                    <td className="whitespace-nowrap px-4 py-4">{(item.lastUsedAt && timeAgo(item.lastUsedAt)) || "Never"}</td>
                    <td className="px-5 py-3 text-right">
                      <button type="button" aria-label={`Preview ${item.name}`} title="Preview" onClick={() => setPreview(item)} className={WA_ICON_BUTTON}>
                        <Eye className="size-4" aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            )}
            {showSkeleton && (
              <tbody className="divide-y divide-[var(--ky-border)]" aria-busy="true" aria-label="Loading templates">
                {Array.from({ length: 5 }, (_, i) => (
                  <tr key={i}>
                    {[ "w-28", "w-18", "w-20 h-6 rounded-md", "w-10", "w-18", "w-16", "w-11" ].map((w, j) => (
                      <td key={j} className={cn("py-5", j === 0 ? "px-5" : "px-4")}>
                        <Skeleton className={cn("h-2.5 rounded-full", w, i % 2 && j === 0 && "w-20")} />
                      </td>
                    ))}
                    <td className="px-5 py-5 text-right">
                      <Skeleton className="ml-auto h-2.5 w-4 rounded-full" />
                    </td>
                  </tr>
                ))}
              </tbody>
            )}
          </table>
        </div>

        {!showSkeleton && failed && (
          <WhatsAppStateCard
            bare
            tone="warning"
            icon={TriangleAlert}
            title="Couldn’t load templates"
            description="Something went wrong while loading your templates."
            action={
              <button type="button" onClick={() => fetchTemplates(String(accountId)).then(() => setFailed(false), () => setFailed(true))} className={WA_BUTTON}>
                <RotateCw className="size-4" aria-hidden /> Try again
              </button>
            }
          />
        )}
        {!showSkeleton && !failed && rows.length === 0 && (
          <WhatsAppStateCard
            bare
            tone="brand"
            icon={FileText}
            title={filters.search ? "No templates match your search" : "No templates here"}
            description={
              filters.search ? "Try another name." : "Templates are the only messages you can send to start a chat. Create one and WhatsApp reviews it, usually within a day."
            }
          />
        )}

        {!showSkeleton && !failed && rows.length > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-[var(--ky-border)] px-5 py-3.5 text-[13px] text-[var(--ky-text-secondary)]">
            <span>
              Showing {rows.length < total ? `${rows.length} of ${total}` : total} {total === 1 ? "template" : "templates"}
            </span>
            {totalPages > 1 && (
              <span className="flex items-center gap-1">
                <button type="button" aria-label="Previous page" disabled={page <= 1 || loading} onClick={() => setPage?.(page - 1)} className={cn(WA_ICON_BUTTON, "disabled:opacity-40")}>
                  <ChevronLeft className="size-4" aria-hidden />
                </button>
                <span className="tabular-nums">
                  {page} / {totalPages}
                </span>
                <button type="button" aria-label="Next page" disabled={page >= totalPages || loading} onClick={() => setPage?.(page + 1)} className={cn(WA_ICON_BUTTON, "disabled:opacity-40")}>
                  <ChevronRight className="size-4" aria-hidden />
                </button>
              </span>
            )}
          </div>
        )}
      </section>

      <TemplatePreviewSheet template={preview} onClose={() => setPreview(null)} />
    </div>
  );
};

export default TemplatesPage;
