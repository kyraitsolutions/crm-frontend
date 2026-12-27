import { Archive, BarChart3, Megaphone, MoreHorizontal, Pencil, Search, Wallet } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { KyraButton } from "@/components/kyra/kyra-button";
import { kyraInputClass } from "@/components/kyra/kyra-field-styles";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { formatCount } from "@/pages/Dashboard/home/dashboard-home.utils";
import { WA_CARD, WA_THEAD, WhatsAppPageHeader, WhatsAppStateCard } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { PeriodPicker, type TPeriod } from "../settings/facebook-cards";
import { FacebookError, FacebookNotice, MUTED, RefreshButton } from "../settings/facebook-ui";
import { useMetaAdsStore } from "../store/meta-ads.store";
import { AdAccountPicker, CreateAdButton, AdsGate, BudgetBar, campaignPath, DeliveryPill, formatMoney, needsReconnect, ReconnectButton, useAdsPermissions } from "./ads-ui";
import { ArchiveDialog, BudgetDialog, OnOffSwitch, RenameDialog } from "./campaign-controls";
import { metaAdsApi, type TCampaign, type TCampaignFilter, type TCampaignList } from "./meta-ads.api";

// Channels › Facebook › Ads › Campaigns: every campaign on the ad account with its status, budget,
// spend and results for the period; switch on / off, change the budget, rename or archive here.

const FILTERS: { value: TCampaignFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "issues", label: "Needs attention" },
  { value: "ended", label: "Ended" },
];

type TTarget = { id: string; name: string; level: "campaign"; budget: TCampaign["budget"] };

function CampaignsBody() {
  const accountId = useAuthStore((state) => state.accountId);
  const version = useMetaAdsStore((state) => state.version);
  const { canEdit, canPublish } = useAdsPermissions();
  const [period, setPeriod] = useState<TPeriod>(30);
  const [filter, setFilter] = useState<TCampaignFilter>("all");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<TCampaignList | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [budgetTarget, setBudgetTarget] = useState<TTarget | null>(null);
  const [renameTarget, setRenameTarget] = useState<TTarget | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<TTarget | null>(null);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    setError(null);
    try {
      setData(await metaAdsApi.campaigns(String(accountId), { period, status: filter }));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [accountId, period, filter]);

  useEffect(() => {
    void load();
  }, [load, version]);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (data?.campaigns ?? []).filter((row) => !term || row.name.toLowerCase().includes(term));
  }, [data, search]);

  const patch = (id: string, change: (row: TCampaign) => TCampaign) => setData((prev) => (prev ? { ...prev, campaigns: prev.campaigns.map((row) => (row.id === id ? change(row) : row)) } : prev));
  const currency = data?.currency ?? null;

  return (
    <>
      <WhatsAppPageHeader
        eyebrow="Facebook · Ads"
        icon={Megaphone}
        title="Campaigns"
        description="Every campaign on the ad account: switch it on or off, change budgets and see what it brings in."
        actions={
          <>
            <AdAccountPicker />
            <PeriodPicker value={period} onChange={setPeriod} />
            <RefreshButton onClick={() => void load()} loading={loading} />
            <CreateAdButton />
          </>
        }
      />

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="radiogroup" aria-label="Show campaigns" className="flex flex-wrap gap-2">
          {FILTERS.map((item) => (
            <button
              key={item.value}
              type="button"
              role="radio"
              aria-checked={filter === item.value}
              onClick={() => setFilter(item.value)}
              className={cn(
                "h-8 rounded-full border px-3 text-[13px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                filter === item.value
                  ? "border-transparent bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
                  : "border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <label className="relative block md:w-72">
          <span className="sr-only">Search campaigns</span>
          <Search className={cn("pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2", MUTED)} aria-hidden />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search campaigns" className={cn(kyraInputClass, "h-9 pl-9")} />
        </label>
      </div>

      {loading && !data ? (
        <Skeleton className="h-80 rounded-2xl" aria-hidden />
      ) : error && !data ? (
        needsReconnect(error) ? (
          <div className="space-y-4">
            <FacebookNotice>{(error as ApiError).message}</FacebookNotice>
            <ReconnectButton />
          </div>
        ) : (
          <FacebookError message={(error as ApiError)?.message || "Campaigns couldn't be loaded."} onRetry={() => void load()} />
        )
      ) : data ? (
        <section aria-label="Campaigns" className={cn(WA_CARD, "overflow-hidden transition-opacity", loading && "opacity-60")}>
          {rows.length === 0 ? (
            <WhatsAppStateCard
              bare
              icon={Megaphone}
              title={search ? "No campaign matches that search" : filter === "all" ? "No campaigns on this ad account yet" : "No campaigns here"}
              description={filter === "all" && !search ? "Create your first ad from Kyra: lead form, website, WhatsApp chat or a boosted post." : undefined}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead className={WA_THEAD}>
                  <tr>
                    <th scope="col" className="w-14 px-5 py-2.5 font-medium">
                      <span className="sr-only">On / off</span>
                    </th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Campaign</th>
                    <th scope="col" className="px-3 py-2.5 font-medium">Status</th>
                    <th scope="col" className="w-52 px-3 py-2.5 font-medium">Budget</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Spend</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Results</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Cost per result</th>
                    <th scope="col" className="w-12 px-5 py-2.5">
                      <span className="sr-only">More</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ky-border)]">
                  {rows.map((row) => {
                    const target: TTarget = { id: row.id, name: row.name, level: "campaign", budget: row.budget };
                    const ended = row.status.tone === "ended";
                    return (
                      <tr key={row.id} className="hover:bg-[var(--ky-bg-surface-sunken)]/50">
                        <td className="px-5 py-4">
                          {!ended && (
                            <OnOffSwitch
                              id={row.id}
                              name={row.name}
                              isOn={row.isOn}
                              level="campaign"
                              onChanged={(on) => patch(row.id, (r) => ({ ...r, isOn: on, status: on ? { label: "Active", tone: "live" } : { label: "Paused", tone: "paused" } }))}
                            />
                          )}
                        </td>
                        <td className="max-w-[280px] px-3 py-4">
                          <Link to={campaignPath(row.id)} className="block truncate font-medium text-[var(--ky-text)] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
                            {row.name}
                          </Link>
                          <p className={cn("text-xs", MUTED)}>{row.objective}</p>
                        </td>
                        <td className="px-3 py-4">
                          <DeliveryPill status={row.status} />
                        </td>
                        <td className="px-3 py-4">
                          <BudgetBar budget={row.budget} currency={currency} compact />
                        </td>
                        <td className="px-3 py-4 text-right tabular-nums text-[var(--ky-text)]">{formatMoney(row.spend, currency)}</td>
                        <td className="px-3 py-4 text-right tabular-nums">
                          <span className="text-[var(--ky-text)]">{formatCount(row.result.value)}</span>
                          <span className={cn("block text-xs", MUTED)}>{row.result.label}</span>
                        </td>
                        <td className="px-3 py-4 text-right tabular-nums text-[var(--ky-text)]">{formatMoney(row.costPerResult, currency)}</td>
                        <td className="px-5 py-4 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <KyraButton variant="ghost" size="icon-sm" aria-label={`More for ${row.name}`}>
                                <MoreHorizontal className="size-4" />
                              </KyraButton>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52">
                              <DropdownMenuItem asChild className="gap-2">
                                <Link to={campaignPath(row.id)}>
                                  <BarChart3 className="size-4" /> Ad sets and ads
                                </Link>
                              </DropdownMenuItem>
                              {canPublish && row.budget && !ended && (
                                <DropdownMenuItem className="gap-2" onSelect={() => setBudgetTarget(target)}>
                                  <Wallet className="size-4" /> Change budget
                                </DropdownMenuItem>
                              )}
                              {canEdit && (
                                <DropdownMenuItem className="gap-2" onSelect={() => setRenameTarget(target)}>
                                  <Pencil className="size-4" /> Rename
                                </DropdownMenuItem>
                              )}
                              {canEdit && !ended && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem className="gap-2 text-[var(--ky-danger)] focus:text-[var(--ky-danger)]" onSelect={() => setArchiveTarget(target)}>
                                    <Archive className="size-4" /> Archive
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {rows.length > 0 && (
            <p className={cn("border-t border-[var(--ky-border)] px-5 py-3 text-xs", MUTED)}>
              {formatCount(rows.length)} {rows.length === 1 ? "campaign" : "campaigns"} · {formatMoney(data.totals.spend, currency)} spent in the last {data.period} days. Turning a campaign on can start
              spending straight away.
            </p>
          )}
        </section>
      ) : null}

      <BudgetDialog
        target={budgetTarget}
        currency={currency}
        onOpenChange={(open) => !open && setBudgetTarget(null)}
        onSaved={(id, amount) => patch(id, (r) => ({ ...r, budget: r.budget ? { ...r.budget, total: amount, left: Math.min(r.budget.left, amount) } : r.budget }))}
      />
      <RenameDialog target={renameTarget} onOpenChange={(open) => !open && setRenameTarget(null)} onSaved={(id, name) => patch(id, (r) => ({ ...r, name }))} />
      <ArchiveDialog target={archiveTarget} onOpenChange={(open) => !open && setArchiveTarget(null)} onDone={() => void load()} />
    </>
  );
}

export default function CampaignsPage() {
  return (
    <div className="w-full">
      <AdsGate header={<WhatsAppPageHeader eyebrow="Facebook · Ads" icon={Megaphone} title="Campaigns" description="Every campaign on the ad account: switch it on or off, change budgets and see what it brings in." />}>
        {() => <CampaignsBody />}
      </AdsGate>
    </div>
  );
}
