import { ArrowLeft, Coins, ExternalLink, Image as ImageIcon, Layers, Megaphone, MousePointerClick, Pencil, Target, UserPlus, Users, Wallet } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";

import { KyraButton } from "@/components/kyra/kyra-button";
import { Skeleton } from "@/components/ui/skeleton";
import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { cn } from "@/lib/utils";
import { formatCount } from "@/pages/Dashboard/home/dashboard-home.utils";
import { WA_CARD, WhatsAppPageHeader } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { CardTitle, PeriodPicker, Tile, type TPeriod } from "../settings/facebook-cards";
import { FacebookError, FacebookNotice, formatDate, MUTED, RefreshButton } from "../settings/facebook-ui";
import { AdsGate, BudgetBar, DeliveryPill, formatMoney, formatPercent, needsReconnect, ReconnectButton, useAdsPermissions } from "./ads-ui";
import { BudgetDialog, OnOffSwitch, RenameDialog, type TLevelWord } from "./campaign-controls";
import { metaAdsApi, type TAd, type TAdSet, type TBudget, type TCampaignDetail } from "./meta-ads.api";

// Channels › Facebook › Ads › Campaigns › one campaign: its results, each ad set (who sees it, when,
// budget) and each ad (what people see, Meta's review and why an ad was rejected). Everything can be
// switched on / off and budgets changed here.

const CTA_LABELS: Record<string, string> = {
  LEARN_MORE: "Learn more",
  SIGN_UP: "Sign up",
  APPLY_NOW: "Apply now",
  GET_QUOTE: "Get quote",
  CONTACT_US: "Contact us",
  BOOK_TRAVEL: "Book now",
  BOOK_NOW: "Book now",
  SHOP_NOW: "Shop now",
  WHATSAPP_MESSAGE: "Send WhatsApp message",
  MESSAGE_PAGE: "Send message",
  SUBSCRIBE: "Subscribe",
  DOWNLOAD: "Download",
  GET_OFFER: "Get offer",
  CALL_NOW: "Call now",
};
const cta = (code: string | null) => (code ? CTA_LABELS[code] ?? code.toLowerCase().replace(/_/g, " ") : null);

type TBudgetTarget = { id: string; name: string; level: TLevelWord; budget: TBudget };

function Line({ icon: Icon, children }: { icon: typeof Users; children: ReactNode }) {
  return (
    <p className={cn("flex items-start gap-2 text-[13px] leading-5", MUTED)}>
      <Icon className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

function AdSetCard({ adSet, currency, onBudget, onChanged }: { adSet: TAdSet; currency: string | null; onBudget: (target: TBudgetTarget) => void; onChanged: (on: boolean) => void }) {
  const { canPublish } = useAdsPermissions();
  const a = adSet.audience;
  const ended = adSet.status.tone === "ended";
  return (
    <li className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-1 gap-3">
        <div className="pt-0.5">{!ended && <OnOffSwitch id={adSet.id} name={adSet.name} isOn={adSet.isOn} level="ad set" onChanged={onChanged} />}</div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-[var(--ky-text)]">
            <span className="min-w-0 break-words">{adSet.name}</span>
            <DeliveryPill status={adSet.status} />
          </p>
          <Line icon={Users}>
            {[a.age ? `Age ${a.age}` : null, a.gender, a.locations.length ? a.locations.slice(0, 4).join(", ") + (a.locations.length > 4 ? ` +${a.locations.length - 4}` : "") : "Any location"]
              .filter(Boolean)
              .join(" · ")}
            {a.advantage && " · Advantage+ audience"}
          </Line>
          {a.interests.length > 0 && (
            <Line icon={Target}>
              {a.interests.slice(0, 5).join(", ")}
              {a.interests.length > 5 && ` +${a.interests.length - 5} more`}
            </Line>
          )}
          <Line icon={Layers}>
            {a.placements}
            {adSet.startTime && ` · from ${formatDate(adSet.startTime)}`}
            {adSet.endTime ? ` to ${formatDate(adSet.endTime)}` : adSet.startTime ? ", no end date" : ""}
          </Line>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4 lg:w-[420px]">
        <div className="col-span-3 sm:col-span-1">
          <p className={cn("mb-1 text-xs", MUTED)}>Budget</p>
          {adSet.budget ? (
            <div className="flex items-start gap-1">
              <div className="min-w-0 flex-1">
                <BudgetBar budget={adSet.budget} currency={currency} compact />
              </div>
              {canPublish && !ended && (
                <KyraButton variant="ghost" size="icon-sm" aria-label={`Change budget of ${adSet.name}`} onClick={() => onBudget({ id: adSet.id, name: adSet.name, level: "ad set", budget: adSet.budget })}>
                  <Pencil className="size-3.5" />
                </KyraButton>
              )}
            </div>
          ) : (
            <p className={cn("text-xs", MUTED)}>Campaign budget</p>
          )}
        </div>
        <div>
          <p className={cn("mb-1 text-xs", MUTED)}>Spend</p>
          <p className="text-sm tabular-nums text-[var(--ky-text)]">{formatMoney(adSet.spend, currency)}</p>
        </div>
        <div>
          <p className={cn("mb-1 text-xs", MUTED)}>{adSet.result.label}</p>
          <p className="text-sm tabular-nums text-[var(--ky-text)]">
            {formatCount(adSet.result.value)}
            {adSet.costPerResult != null && <span className={cn("block text-xs", MUTED)}>{formatMoney(adSet.costPerResult, currency)} each</span>}
          </p>
        </div>
      </div>
    </li>
  );
}

function AdCard({ ad, currency, adSetName, onChanged }: { ad: TAd; currency: string | null; adSetName?: string; onChanged: (on: boolean) => void }) {
  const ended = ad.status.tone === "ended";
  return (
    <li className={cn(WA_CARD, "flex min-w-0 flex-col overflow-hidden")}>
      <div className="relative aspect-[1.91/1] bg-[var(--ky-bg-surface-sunken)]">
        {ad.thumbnail ? (
          <img src={ad.thumbnail} alt="" className="size-full object-cover" loading="lazy" />
        ) : (
          <span className={cn("grid size-full place-items-center", MUTED)} aria-hidden>
            <ImageIcon className="size-6" />
          </span>
        )}
        <span className="absolute left-3 top-3">
          <DeliveryPill status={ad.status} />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[var(--ky-text)]">{ad.name}</p>
            {adSetName && <p className={cn("truncate text-xs", MUTED)}>{adSetName}</p>}
          </div>
          {!ended && <OnOffSwitch id={ad.id} name={ad.name} isOn={ad.isOn} level="ad" onChanged={onChanged} />}
        </div>
        {ad.text && <p className="line-clamp-3 text-[13px] leading-5 text-[var(--ky-text)]">{ad.text}</p>}
        {(ad.headline || ad.callToAction) && (
          <p className={cn("flex flex-wrap items-center gap-x-2 text-xs", MUTED)}>
            {ad.headline && <span className="font-medium text-[var(--ky-text)]">{ad.headline}</span>}
            {cta(ad.callToAction) && <span className="rounded-md bg-[var(--ky-bg-surface-sunken)] px-1.5 py-0.5">{cta(ad.callToAction)}</span>}
          </p>
        )}
        {ad.rejectedBecause.length > 0 && (
          <div className="rounded-lg bg-[var(--ky-danger-bg)] p-2.5 text-xs leading-5 text-[var(--ky-danger)]">
            <p className="font-medium">Why Meta rejected it</p>
            <ul className="mt-1 list-disc pl-4">
              {ad.rejectedBecause.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        )}
        <div className={cn("mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[var(--ky-border)] pt-3 text-xs", MUTED)}>
          <span className="tabular-nums">
            {formatMoney(ad.spend, currency)} · {formatCount(ad.result.value)} {ad.result.label.toLowerCase()} · {formatPercent(ad.ctr, 2)} CTR
          </span>
          {ad.previewUrl && (
            <a href={ad.previewUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-[var(--ky-primary-text)] hover:underline">
              Preview <ExternalLink className="size-3" aria-hidden />
              <span className="sr-only">{ad.name} (opens in a new tab)</span>
            </a>
          )}
        </div>
      </div>
    </li>
  );
}

function DetailBody() {
  const { campaignId = "" } = useParams();
  const accountId = useAuthStore((state) => state.accountId);
  const { canEdit, canPublish } = useAdsPermissions();
  const [period, setPeriod] = useState<TPeriod>(30);
  const [data, setData] = useState<TCampaignDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [budgetTarget, setBudgetTarget] = useState<TBudgetTarget | null>(null);
  const [renaming, setRenaming] = useState(false);

  const load = useCallback(async () => {
    if (!accountId || !campaignId) return;
    setLoading(true);
    setError(null);
    try {
      setData(await metaAdsApi.campaign(String(accountId), campaignId, period));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [accountId, campaignId, period]);

  useEffect(() => {
    void load();
  }, [load]);

  const back = (
    <Link to={FACEBOOK_PATHS.CAMPAIGNS} className="mb-3 inline-flex items-center gap-1 text-[13px] font-medium text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]">
      <ArrowLeft className="size-4" aria-hidden /> Campaigns
    </Link>
  );

  if (loading && !data) {
    return (
      <>
        {back}
        <div className="space-y-4" aria-hidden>
          <Skeleton className="h-16 rounded-2xl" />
          <div className="grid gap-4 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[118px] rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </>
    );
  }
  if (error && !data) {
    return (
      <>
        {back}
        {needsReconnect(error) ? (
          <div className="space-y-4">
            <FacebookNotice>{(error as ApiError).message}</FacebookNotice>
            <ReconnectButton />
          </div>
        ) : (
          <FacebookError message={(error as ApiError)?.message || "The campaign couldn't be loaded."} onRetry={() => void load()} />
        )}
      </>
    );
  }
  if (!data) return back;

  const { campaign, currency, totals } = data;
  const adSetName = new Map(data.adSets.map((row) => [row.id, row.name]));
  const setCampaign = (change: Partial<TCampaignDetail["campaign"]>) => setData((prev) => (prev ? { ...prev, campaign: { ...prev.campaign, ...change } } : prev));
  const setAdSet = (id: string, change: Partial<TAdSet>) => setData((prev) => (prev ? { ...prev, adSets: prev.adSets.map((row) => (row.id === id ? { ...row, ...change } : row)) } : prev));
  const setAd = (id: string, change: Partial<TAd>) => setData((prev) => (prev ? { ...prev, ads: prev.ads.map((row) => (row.id === id ? { ...row, ...change } : row)) } : prev));
  const onOff = (on: boolean) => ({ isOn: on, status: on ? { label: "Active", tone: "live" as const } : { label: "Paused", tone: "paused" as const } });
  const rejected = data.ads.filter((ad) => ad.rejectedBecause.length > 0 || ad.status.tone === "issue").length;

  return (
    <>
      {back}
      <WhatsAppPageHeader
        eyebrow={`Campaign · ${campaign.objective}`}
        icon={Megaphone}
        title={campaign.name}
        description={[
          campaign.startTime ? `Started ${formatDate(campaign.startTime)}` : null,
          campaign.stopTime ? `ends ${formatDate(campaign.stopTime)}` : null,
          campaign.specialAdCategories.length ? `Special category: ${campaign.specialAdCategories.join(", ").toLowerCase()}` : null,
        ]
          .filter(Boolean)
          .join(" · ") || "Results, ad sets and ads of this campaign."}
        actions={
          <>
            {campaign.status.tone !== "ended" && (
              <label className="flex items-center gap-2 text-xs font-medium text-[var(--ky-text-secondary)]">
                <span>{campaign.isOn ? "On" : "Off"}</span>
                <OnOffSwitch id={campaign.id} name={campaign.name} isOn={campaign.isOn} level="campaign" onChanged={(on) => setCampaign(onOff(on))} />
              </label>
            )}
            {canEdit && (
              <KyraButton variant="secondary" size="sm" onClick={() => setRenaming(true)}>
                <Pencil className="size-4" aria-hidden /> Rename
              </KyraButton>
            )}
            <PeriodPicker value={period} onChange={setPeriod} />
            <RefreshButton onClick={() => void load()} loading={loading} />
          </>
        }
      />

      <div className={cn("space-y-5 transition-opacity", loading && "opacity-60")}>
        {rejected > 0 && <FacebookNotice tone="danger">{rejected === 1 ? "1 ad was" : `${rejected} ads were`} rejected or need attention. See why under Ads, fix the ad and create it again.</FacebookNotice>}

        <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 sm:grid-cols-2 xl:grid-cols-4">
          <Tile icon={Coins} label={`Spend · ${data.period} days`} value={formatMoney(totals.spend, currency)} foot={<span className={cn("text-xs", MUTED)}>{formatMoney(totals.cpm, currency)} per 1,000 views</span>} />
          <Tile
            icon={UserPlus}
            label={campaign.result.label}
            value={formatCount(campaign.result.value)}
            foot={<span className={cn("text-xs", MUTED)}>{campaign.costPerResult != null ? `${formatMoney(campaign.costPerResult, currency)} each` : "None yet"}</span>}
          />
          <Tile icon={MousePointerClick} label="Clicks" value={formatCount(totals.clicks)} foot={<span className={cn("text-xs", MUTED)}>{formatPercent(totals.ctr, 2)} click rate</span>} />
          <div className={cn(WA_CARD, "flex min-w-0 flex-col gap-2 p-4 sm:p-5")}>
            <p className={cn("flex items-center justify-between gap-2 text-[13px] font-medium", MUTED)}>
              <span className="flex items-center gap-2">
                <Wallet className="size-4" aria-hidden /> {campaign.budget ? (campaign.budget.kind === "daily" ? "Daily budget" : "Total budget") : "Budget"}
              </span>
              {canPublish && campaign.budget && campaign.status.tone !== "ended" && (
                <KyraButton variant="ghost" size="icon-sm" aria-label="Change campaign budget" onClick={() => setBudgetTarget({ id: campaign.id, name: campaign.name, level: "campaign", budget: campaign.budget })}>
                  <Pencil className="size-3.5" />
                </KyraButton>
              )}
            </p>
            <p className="truncate text-2xl font-semibold tabular-nums leading-8 text-[var(--ky-text)]">{campaign.budget ? formatMoney(campaign.budget.total, currency) : "On ad sets"}</p>
            {campaign.budget && <BudgetBar budget={campaign.budget} currency={currency} compact />}
          </div>
        </div>

        <section aria-labelledby="cd-adsets" className={cn(WA_CARD, "min-w-0")}>
          <CardTitle id="cd-adsets" icon={Users} title={`Ad sets (${data.adSets.length})`} />
          {data.adSets.length === 0 ? (
            <p className={cn("px-5 py-8 text-center text-sm", MUTED)}>No ad sets in this campaign.</p>
          ) : (
            <ul className="divide-y divide-[var(--ky-border)]">
              {data.adSets.map((adSet) => (
                <AdSetCard key={adSet.id} adSet={adSet} currency={currency} onBudget={setBudgetTarget} onChanged={(on) => setAdSet(adSet.id, onOff(on))} />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="cd-ads" className="min-w-0">
          <h2 id="cd-ads" className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
            <ImageIcon className={cn("size-4", MUTED)} aria-hidden /> Ads ({data.ads.length})
          </h2>
          {data.ads.length === 0 ? (
            <p className={cn(WA_CARD, "px-5 py-8 text-center text-sm", MUTED)}>No ads in this campaign.</p>
          ) : (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {data.ads.map((ad) => (
                <AdCard key={ad.id} ad={ad} currency={currency} adSetName={data.adSets.length > 1 && ad.adSetId ? adSetName.get(ad.adSetId) : undefined} onChanged={(on) => setAd(ad.id, onOff(on))} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <BudgetDialog
        target={budgetTarget}
        currency={currency}
        onOpenChange={(open) => !open && setBudgetTarget(null)}
        onSaved={(id, amount) => {
          const next = (b: TBudget) => (b ? { ...b, total: amount, left: Math.min(b.left, amount) } : b);
          if (id === campaign.id) setCampaign({ budget: next(campaign.budget) });
          else setAdSet(id, { budget: next(data.adSets.find((row) => row.id === id)?.budget ?? null) });
        }}
      />
      <RenameDialog target={renaming ? { id: campaign.id, name: campaign.name, level: "campaign" } : null} onOpenChange={setRenaming} onSaved={(_, name) => setCampaign({ name })} />
    </>
  );
}

export default function CampaignDetailPage() {
  return (
    <div className="w-full">
      <AdsGate header={<WhatsAppPageHeader eyebrow="Facebook · Ads" icon={Megaphone} title="Campaign" description="Results, ad sets and ads of this campaign." />}>
        {() => <DetailBody />}
      </AdsGate>
    </div>
  );
}
