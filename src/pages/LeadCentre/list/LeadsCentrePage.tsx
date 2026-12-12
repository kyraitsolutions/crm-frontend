import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, Download, FileDown, FileUp, MoreHorizontal, Plus, SearchX, Upload, Users } from "lucide-react";

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LEADS_PATHS } from "@/constants/routes/leads.path";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { leadService, type TLeadBulkResult, type TLeadReport } from "../services/lead.service";
import { useLeadLookups, useLeadPermissions } from "./lead-cells";
import { activeFilterCount, COLUMNS_KEY, payloadFromQuery, readHiddenColumns, type TColumnId, type TLeadRow } from "./lead-list.model";
import { BulkBar, LeadCards, LeadsTable, Pager } from "./leads-table";
import { describeFilters, FilterChips, FollowUpFilter, LeadsToolbar, TOOL_BUTTON } from "./leads-toolbar";
import { LeadSummaryCards } from "./lead-summary-cards";
import { useLeadList } from "./use-lead-list";

// Leads Centre (Figma "Tables" 2:134 desktop, 2:1112 tablet, 2:1559 phone).

const EXPORT_LIMIT = 10_000;
const toast = new ToastMessageService();

const download = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

function useHiddenColumns() {
  const [hidden, setHidden] = useState<TColumnId[]>(readHiddenColumns);
  const update = (next: TColumnId[]) => {
    setHidden(next);
    try {
      localStorage.setItem(COLUMNS_KEY, JSON.stringify(next));
    } catch {
      /* private mode */
    }
  };
  return [hidden, update] as const;
}

function EmptyState({ filtered, onClear, canCreate, createHref, importHref }: { filtered: boolean; onClear: () => void; canCreate: boolean; createHref: string; importHref: string }) {
  if (filtered) {
    return (
      <div className="flex flex-col items-center px-6 py-16 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-gray-100 text-gray-500">
          <SearchX className="size-6" />
        </span>
        <p className="mt-3 text-base font-semibold text-gray-900">No leads match</p>
        <p className="mt-1 max-w-sm text-sm text-gray-500">Try a different search, or remove a filter.</p>
        <button type="button" onClick={onClear} className={`${TOOL_BUTTON} mt-4`}>
          Clear filters
        </button>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-[var(--ky-brand-50)] text-[var(--ky-brand-600)]">
        <Users className="size-6" />
      </span>
      <p className="mt-3 text-base font-semibold text-gray-900">No leads yet</p>
      <p className="mt-1 max-w-sm text-sm text-gray-500">Leads from WhatsApp, web forms, chatbots and Meta ads appear here as they arrive.</p>
      {canCreate && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link to={createHref} className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--ky-brand-600)] px-3.5 text-sm font-semibold text-white hover:bg-[var(--ky-brand-700)]">
            <Plus className="size-4" /> Add lead
          </Link>
          <Link to={importHref} className={TOOL_BUTTON}>
            <FileUp className="size-4" /> Import CSV
          </Link>
        </div>
      )}
    </div>
  );
}

export default function LeadsCentrePage() {
  const navigate = useNavigate();
  const accountId = useAuthStore((state) => state.accountId);
  const accountName = useAuthStore((state) => state.accountName);
  const account = String(accountId ?? "");
  const list = useLeadList(accountId);
  const { query, setQuery } = list;
  const { stages, stageByKey, owners } = useLeadLookups();
  const { canCreate, canEdit, canExport } = useLeadPermissions();
  const [hidden, setHidden] = useHiddenColumns();

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [allMatching, setAllMatching] = useState(false);
  const [busy, setBusy] = useState(false);

  // A new search, filter or page starts a fresh selection.
  const selectionKey = JSON.stringify({ ...query });
  useEffect(() => {
    setSelected(new Set());
    setAllMatching(false);
  }, [selectionKey]);

  const hrefFor = useCallback((lead: TLeadRow) => LEADS_PATHS.getLeadDetail(account, lead.id), [account]);
  const createHref = LEADS_PATHS.getCreate(account);
  const importHref = LEADS_PATHS.getImport(account);

  const ownerName = useMemo(() => {
    const names = new Map(owners.map((owner) => [owner.id, owner.name]));
    return (id: string) => (id === "unassigned" ? "Unassigned" : (names.get(id) ?? "Team member"));
  }, [owners]);
  const stageName = useCallback((key: string) => stageByKey.get(key)?.label ?? key, [stageByKey]);

  const filtered = activeFilterCount(query) > 0 || !!query.search;

  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      setAllMatching(false);
      return next;
    });
  const togglePage = () =>
    setSelected((current) => {
      const allOn = list.rows.length > 0 && list.rows.every((row) => current.has(row.id));
      setAllMatching(false);
      return allOn ? new Set() : new Set(list.rows.map((row) => row.id));
    });
  const clearSelection = () => {
    setSelected(new Set());
    setAllMatching(false);
  };

  const changeStage = async (lead: TLeadRow, stage: string) => {
    const previous = lead.stage;
    list.patchRows([lead.id], { stage });
    try {
      await leadService.updateLead(account, { id: lead.id, stage } as never);
      toast.success(`${lead.name || "Lead"} moved to ${stageName(stage)}`);
    } catch (error) {
      list.patchRows([lead.id], { stage: previous });
      toast.error((error as ApiError)?.message || "Could not change the stage.");
    }
  };

  const bulk = async (set: { stage?: string; assignedTo?: string | null }, done: string) => {
    if (!selected.size) return;
    setBusy(true);
    try {
      const response = await leadService.bulkUpdateLeads(account, [...selected], set);
      const result = response.data as unknown as TLeadBulkResult | undefined;
      const failed = result?.failed?.length ?? 0;
      if (failed) toast.error(`${result?.updated?.length ?? 0} updated, ${failed} could not be updated.`);
      else toast.success(`${done} ${result?.updated?.length ?? selected.size} lead${selected.size === 1 ? "" : "s"}`);
      clearSelection();
      await list.reload(true);
    } catch (error) {
      toast.error((error as ApiError)?.message || "Could not update the selected leads.");
    } finally {
      setBusy(false);
    }
  };

  const exportLeads = async (scope: "selection" | "filters") => {
    const useIds = scope === "selection" && !allMatching && selected.size > 0;
    if (!useIds && list.total > EXPORT_LIMIT) {
      toast.error(`That is ${list.total.toLocaleString("en-IN")} leads. Narrow the filters to ${EXPORT_LIMIT.toLocaleString("en-IN")} or fewer and export again.`);
      return;
    }
    setBusy(true);
    try {
      const { page, limit, ...filters } = payloadFromQuery(query);
      void page;
      void limit;
      const response = await leadService.exportLeads(account, useIds ? { ids: [...selected], sort: filters.sort } : filters);
      download(response.data as unknown as Blob, `leads-${new Date().toISOString().slice(0, 10)}.csv`);
      toast.success(`Exported ${useIds ? selected.size : list.total} lead${(useIds ? selected.size : list.total) === 1 ? "" : "s"}`);
    } catch (error) {
      toast.error((error as ApiError)?.message || "Could not export leads.");
    } finally {
      setBusy(false);
    }
  };

  const [reporting, setReporting] = useState(false);
  const downloadReport = async () => {
    setReporting(true);
    try {
      const { page, limit, ...filters } = payloadFromQuery(query);
      void page;
      void limit;
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const response = await leadService.getLeadReport(account, { ...filters, timeZone });
      const report = (response.data as unknown as { doc?: TLeadReport })?.doc;
      if (!report) throw new Error("The report came back empty.");
      const { downloadLeadReport } = await import("./lead-report");
      await downloadLeadReport({
        report,
        workspace: accountName || "",
        filters: describeFilters(query, stageName, ownerName).map((chip) => chip.label),
        stageLabel: stageName,
      });
      toast.success("Report downloaded");
    } catch (error) {
      toast.error((error as ApiError)?.message || "Could not create the report.");
    } finally {
      setReporting(false);
    }
  };

  const showEmpty = !list.initial && !list.error && list.rows.length === 0;
  const tableProps = {
    rows: list.rows,
    loading: list.loading,
    initial: list.initial,
    size: query.size,
    hidden,
    sort: query.sort,
    onSort: (sort: typeof query.sort) => setQuery({ sort }),
    selected,
    onToggle: toggle,
    onTogglePage: togglePage,
    hrefFor,
    onOpen: (lead: TLeadRow) => navigate(hrefFor(lead)),
    stages,
    stageByKey,
    canEdit,
    onStageChange: changeStage,
  };

  return (
    <div data-leads-top className="min-w-0 px-4 py-5 sm:px-6 lg:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ky-primary-text)]">CRM / Lead management</p>
          <h1 className="mt-1 text-xl font-semibold leading-7 text-gray-900">Leads Centre</h1>
          <p className="mt-1 text-sm text-gray-500">Manage, qualify and follow up with leads across every channel.</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {/* Secondary actions: buttons from 640px, one menu on phones. */}
          <div className="hidden items-center gap-2 sm:flex">
            <button type="button" onClick={downloadReport} disabled={reporting} className={`${TOOL_BUTTON} h-10`}>
              <FileDown className="size-4" /> {reporting ? "Preparing…" : "Download report"}
            </button>
            {canExport && (
              <button type="button" onClick={() => exportLeads("filters")} disabled={busy || list.total === 0} className={`${TOOL_BUTTON} h-10`}>
                <Download className="size-4" /> Export
              </button>
            )}
            {canCreate && (
              <Link to={importHref} className={`${TOOL_BUTTON} h-10`}>
                <Upload className="size-4" /> Import CSV
              </Link>
            )}
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="More actions" className={`${TOOL_BUTTON} h-10 px-2.5 sm:hidden`}>
                <MoreHorizontal className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onSelect={downloadReport} disabled={reporting} className="gap-2">
                <FileDown className="size-4" /> Download report
              </DropdownMenuItem>
              {canExport && (
                <DropdownMenuItem onSelect={() => exportLeads("filters")} disabled={busy || list.total === 0} className="gap-2">
                  <Download className="size-4" /> Export CSV
                </DropdownMenuItem>
              )}
              {canCreate && (
                <DropdownMenuItem asChild>
                  <Link to={importHref} className="gap-2">
                    <Upload className="size-4" /> Import CSV
                  </Link>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          {canCreate && (
            <Link
              to={createHref}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[var(--ky-brand-600)] px-4 text-sm font-semibold text-white shadow-sm outline-none hover:bg-[var(--ky-brand-700)] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-300)]"
            >
              <Plus className="size-4" /> Add lead
            </Link>
          )}
        </div>
      </header>

      <div className="mt-5">
        <LeadSummaryCards summary={list.summary} stages={stages} query={query} setQuery={setQuery} />
      </div>

      <section aria-label="Leads" className="mt-4 rounded-2xl border border-gray-200 bg-white">
        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-900">
              Leads{" "}
              <span className="font-normal text-gray-500 tabular-nums" aria-live="polite">
                · {list.initial ? "…" : list.total.toLocaleString("en-IN")}
              </span>
            </h2>
          </div>
          <LeadsToolbar
            query={query}
            setQuery={setQuery}
            stages={stages}
            owners={owners}
            statusCounts={list.statusCounts}
            total={list.total}
            hidden={hidden}
            onHiddenChange={setHidden}
          />
          <FollowUpFilter value={query.followUp} counts={list.followUpCounts} onChange={(followUp) => setQuery({ followUp })} />
          <FilterChips query={query} setQuery={setQuery} stageLabel={stageName} ownerLabel={ownerName} />
        </div>

        {list.error ? (
          <div role="alert" className="flex flex-col items-center px-6 py-14 text-center">
            <span className="grid size-12 place-items-center rounded-full bg-red-50 text-red-600">
              <AlertTriangle className="size-6" />
            </span>
            <p className="mt-3 text-base font-semibold text-gray-900">Leads could not be loaded</p>
            <p className="mt-1 max-w-sm text-sm text-gray-500">{list.error}</p>
            <button type="button" onClick={() => list.reload()} className={`${TOOL_BUTTON} mt-4`}>
              Try again
            </button>
          </div>
        ) : showEmpty ? (
          <EmptyState
            filtered={filtered}
            onClear={() => setQuery({ status: [], stage: [], source: [], owner: [], from: "", to: "", followUp: "", form: "", search: "" })}
            canCreate={canCreate}
            createHref={createHref}
            importHref={importHref}
          />
        ) : (
          <>
            <div className="hidden md:block">
              <LeadsTable {...tableProps} />
            </div>
            <div className="md:hidden">
              <LeadCards {...tableProps} />
            </div>
            {!list.initial && <Pager query={query} total={list.total} totalPages={list.totalPages} setQuery={setQuery} />}
          </>
        )}

        {(selected.size > 0 || allMatching) && (
          <BulkBar
            count={selected.size}
            total={list.total}
            allMatching={allMatching}
            pageCount={list.rows.length}
            onSelectAllMatching={() => setAllMatching(true)}
            onClear={clearSelection}
            owners={owners}
            stages={stages}
            canEdit={canEdit}
            canExport={canExport}
            busy={busy}
            onAssign={(owner) => bulk({ assignedTo: owner }, owner ? "Assigned" : "Unassigned")}
            onStage={(stage) => bulk({ stage }, `Moved to ${stageName(stage)}:`)}
            onExport={() => exportLeads("selection")}
          />
        )}
      </section>
    </div>
  );
}
