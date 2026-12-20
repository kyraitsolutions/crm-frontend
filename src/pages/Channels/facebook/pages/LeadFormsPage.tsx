import { ClipboardList } from "lucide-react";
import { useCallback, useEffect } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { WA_CARD, WA_THEAD, WhatsAppPageHeader, WhatsAppStateCard } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { FacebookNotice, FacebookPageSwitcher, FormStatus, formatDate, formatNumber, MUTED, Pager, RefreshButton } from "../settings/facebook-ui";
import { useMetaPageStore } from "../store/meta-page.store";
import { useActiveFacebookPage } from "../utils/pages";

// Settings › Facebook › Lead forms: the Page's Instant Forms (Lead Ads), straight from Meta.

const toast = new ToastMessageService();
const COLUMNS = ["Form", "Status", "Leads on Facebook", "Created", "Questions"];

const LeadFormsPage = () => {
  const accountId = useAuthStore((state) => state.accountId);
  const { forms, formsWarning, formsLoading, formsPage, formsTotalPages, fetchForms } = useMetaPageStore((state) => state);
  const { activePage, activePageId } = useActiveFacebookPage();

  const load = useCallback(
    async (page = 1) => {
      if (!accountId) return;
      try {
        await fetchForms(String(accountId), page);
      } catch (error) {
        toast.error((error as ApiError)?.message || "Couldn't load the lead forms.");
      }
    },
    [accountId, fetchForms],
  );

  useEffect(() => {
    void load(1);
  }, [load, activePageId]);

  return (
    <div className="w-full">
      <WhatsAppPageHeader
        eyebrow="Facebook"
        icon={ClipboardList}
        title="Lead forms"
        description={`Instant Forms on ${activePage?.name || "your Page"}. Their leads reach Kyra as they're submitted.`}
        actions={
          <>
            <FacebookPageSwitcher />
            <RefreshButton onClick={() => void load(formsPage)} loading={formsLoading} />
          </>
        }
      />

      <div className="space-y-4">
        {formsWarning && <FacebookNotice>{formsWarning}</FacebookNotice>}

        {formsLoading && forms.length === 0 ? (
          <Skeleton className="h-72 rounded-2xl" aria-hidden />
        ) : forms.length === 0 ? (
          <WhatsAppStateCard
            icon={ClipboardList}
            title="No lead forms yet"
            description={formsWarning ? "Forms show here once Facebook allows Kyra to read them." : "Create an Instant Form in Meta Ads Manager. It shows up here, and its leads reach Kyra."}
          />
        ) : (
          <section aria-label="Lead forms" className={cn(WA_CARD, "overflow-hidden transition-opacity", formsLoading && "opacity-60")}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className={WA_THEAD}>
                    {COLUMNS.map((column, i) => (
                      <th key={column} scope="col" className={cn("whitespace-nowrap py-3 font-medium", i === 0 ? "px-5" : "px-4", i === 2 && "text-right")}>
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ky-border)]">
                  {forms.map((form) => {
                    const questions = (form.questions ?? []).map((q) => q.label || q.key).filter(Boolean) as string[];
                    return (
                      <tr key={form.id} className="align-top">
                        <td className="max-w-[280px] px-5 py-3.5">
                          <p className="truncate font-medium text-[var(--ky-text)]">{form.name}</p>
                          <p className={cn("font-mono text-xs", MUTED)}>{form.id}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <FormStatus status={form.status ?? null} />
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-[var(--ky-text)]">{formatNumber(form.leadsCount)}</td>
                        <td className={cn("whitespace-nowrap px-4 py-3.5", MUTED)}>{formatDate(form.createdTime)}</td>
                        <td className="px-4 py-3.5">
                          {questions.length ? (
                            <ul className="flex max-w-sm flex-wrap gap-1">
                              {questions.slice(0, 4).map((q) => (
                                <li key={q} className="rounded-md bg-[var(--ky-bg-surface-sunken)] px-1.5 py-0.5 text-xs text-[var(--ky-text)]">
                                  {q}
                                </li>
                              ))}
                              {questions.length > 4 && <li className={cn("px-1 py-0.5 text-xs", MUTED)}>+{questions.length - 4} more</li>}
                            </ul>
                          ) : (
                            <span className={MUTED}>—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <Pager label="Lead form pages" page={formsPage} totalPages={formsTotalPages} loading={formsLoading} onPageChange={(page) => void load(page)} />
      </div>
    </div>
  );
};

export default LeadFormsPage;
