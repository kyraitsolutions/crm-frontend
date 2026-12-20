import { Search, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { WA_CARD, WA_THEAD, WhatsAppPageHeader, WhatsAppStateCard } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { FacebookNotice, FacebookPageSwitcher, formatDate, formatNumber, MUTED, Pager, RefreshButton } from "../settings/facebook-ui";
import { useMetaPageStore } from "../store/meta-page.store";
import { useActiveFacebookPage } from "../utils/pages";

// Settings › Facebook › Leads: the Lead Ads leads Kyra received, newest first, with the form
// each came from. They are ordinary leads too: Leads Centre has the full record.

const toast = new ToastMessageService();
const COLUMNS = ["Name", "Email", "Phone", "Stage", "Form", "Received"];

const LeadsPage = () => {
  const accountId = useAuthStore((state) => state.accountId);
  const [search, setSearch] = useState("");
  const query = useDebounce(search, 400);
  const { leads, leadsWarning, leadsLoading, leadsPage, leadsTotalPages, leadsTotal, fetchLeads, forms, fetchForms } = useMetaPageStore((state) => state);
  const { activePage, activePageId } = useActiveFacebookPage();

  const load = useCallback(
    async (page = 1) => {
      if (!accountId) return;
      try {
        await fetchLeads(String(accountId), { page, search: query });
      } catch (error) {
        toast.error((error as ApiError)?.message || "Couldn't load the Facebook leads.");
      }
    },
    [accountId, fetchLeads, query],
  );

  useEffect(() => {
    void load(1);
  }, [load, activePageId]);

  // Form names for the Form column (the lead keeps only the form's id). Failing is fine: ids show.
  useEffect(() => {
    if (accountId && forms.length === 0) void fetchForms(String(accountId), 1).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, activePageId]);
  const formName = useMemo(() => new Map(forms.map((form) => [form.id, form.name])), [forms]);

  return (
    <div className="w-full">
      <WhatsAppPageHeader
        eyebrow="Facebook"
        icon={Users}
        title="Leads"
        description="People who filled in your Lead Ads forms. Each one is also in Leads Centre."
        actions={
          <>
            <FacebookPageSwitcher />
            <RefreshButton onClick={() => void load(leadsPage)} loading={leadsLoading} />
          </>
        }
      />

      <div className="space-y-4">
        {leadsWarning && <FacebookNotice>{leadsWarning}</FacebookNotice>}

        <section aria-label="Facebook leads" className={cn(WA_CARD, "overflow-hidden")}>
          <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className={cn("text-sm", MUTED)} aria-live="polite">
              {leadsLoading && leads.length === 0 ? "Loading leads…" : `${formatNumber(leadsTotal)} ${leadsTotal === 1 ? "lead" : "leads"}${query ? ` matching “${query}”` : ""}`}
            </p>
            <label className="relative block w-full sm:max-w-xs">
              <span className="sr-only">Search leads</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
              <input
                type="search"
                placeholder="Search name, email or phone"
                value={search}
                maxLength={100}
                onChange={(event) => setSearch(event.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] pl-9 pr-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
              />
            </label>
          </div>

          {leadsLoading && leads.length === 0 ? (
            <div className="space-y-2 px-5 pb-5" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-10 rounded-lg" />
              ))}
            </div>
          ) : leads.length === 0 ? (
            <WhatsAppStateCard
              bare
              icon={Users}
              title={query ? "No leads match your search" : "No Facebook leads yet"}
              description={query ? "Try a name, email or phone number." : `New Lead Ads submissions from ${activePage?.name || "your Page"} show up here within seconds.`}
            />
          ) : (
            <div className={cn("overflow-x-auto transition-opacity", leadsLoading && "opacity-60")}>
              <table className="w-full min-w-[820px] text-sm">
                <thead>
                  <tr className={cn(WA_THEAD, "border-t")}>
                    {COLUMNS.map((column, i) => (
                      <th key={column} scope="col" className={cn("whitespace-nowrap py-3 font-medium", i === 0 ? "px-5" : "px-4")}>
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ky-border)]">
                  {leads.map((lead) => {
                    const formId = lead.source?.formId;
                    return (
                      <tr key={lead._id || lead.id}>
                        <td className="max-w-[220px] truncate px-5 py-3.5 font-medium text-[var(--ky-text)]">{lead.name || "—"}</td>
                        <td className="max-w-[240px] truncate px-4 py-3.5 text-[var(--ky-text)]">{lead.email || "—"}</td>
                        <td className="whitespace-nowrap px-4 py-3.5 tabular-nums text-[var(--ky-text)]">{lead.phone || lead.mobile || "—"}</td>
                        <td className="px-4 py-3.5 capitalize text-[var(--ky-text)]">{lead.stage || lead.status || "—"}</td>
                        <td className={cn("max-w-[220px] truncate px-4 py-3.5", MUTED)} title={formId || undefined}>
                          {formId ? formName.get(formId) || <span className="font-mono text-xs">{formId}</span> : "—"}
                        </td>
                        <td className={cn("whitespace-nowrap px-4 py-3.5", MUTED)}>{formatDate(lead.source?.createdTime || lead.createdAt, true)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <Pager label="Lead pages" page={leadsPage} totalPages={leadsTotalPages} loading={leadsLoading} onPageChange={(page) => void load(page)} />
      </div>
    </div>
  );
};

export default LeadsPage;
