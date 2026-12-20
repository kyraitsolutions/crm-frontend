import { BarChart3, ChartColumn, Eye, Heart, Star, Users, type LucideIcon } from "lucide-react";
import { useCallback, useEffect } from "react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { WA_CARD, WhatsAppPageHeader, WhatsAppStateCard } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { FacebookNotice, FacebookPageSwitcher, formatDate, formatNumber, MUTED, RefreshButton } from "../settings/facebook-ui";
import { useMetaPageStore } from "../store/meta-page.store";
import { useActiveFacebookPage } from "../utils/pages";

// Settings › Facebook › Insights: the Page's audience (followers, likes, rating) and Meta's
// latest daily figures, as Meta reports them.

const toast = new ToastMessageService();

function Tile({ icon: Icon, label, value, hint }: { icon: LucideIcon; label: string; value: string; hint?: string }) {
  return (
    <div className={cn(WA_CARD, "flex min-w-0 flex-col gap-2 p-4 sm:p-5")}>
      <p className={cn("flex items-center gap-2 text-[13px] font-medium", MUTED)}>
        <Icon className="size-4" aria-hidden /> {label}
      </p>
      <p className="truncate text-2xl font-semibold tabular-nums leading-8 text-[var(--ky-text)]">{value}</p>
      {hint && <p className={cn("text-xs", MUTED)}>{hint}</p>}
    </div>
  );
}

const InsightsPage = () => {
  const accountId = useAuthStore((state) => state.accountId);
  const { insights, insightsLoading, fetchInsights } = useMetaPageStore((state) => state);
  const { activePage, activePageId } = useActiveFacebookPage();

  const load = useCallback(async () => {
    if (!accountId) return;
    try {
      await fetchInsights(String(accountId));
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't load the Page insights.");
    }
  }, [accountId, fetchInsights]);

  useEffect(() => {
    void load();
  }, [load, activePageId]);

  const page = insights?.page;
  const hasSnapshot = Boolean(page && (page.fanCount != null || page.followersCount != null || page.talkingAboutCount != null || page.ratingCount != null));
  const metrics = insights?.metrics ?? [];

  return (
    <div className="w-full">
      <WhatsAppPageHeader
        eyebrow="Facebook"
        icon={ChartColumn}
        title="Insights"
        description={`Audience and engagement for ${activePage?.name || "your Page"}, as Facebook reports them.`}
        actions={
          <>
            <FacebookPageSwitcher />
            <RefreshButton onClick={() => void load()} loading={insightsLoading} />
          </>
        }
      />

      <div className="space-y-4">
        {insights?.warning && <FacebookNotice>{insights.warning}</FacebookNotice>}

        {insightsLoading && !insights ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-[104px] rounded-2xl" />
            ))}
          </div>
        ) : !hasSnapshot && metrics.length === 0 ? (
          <WhatsAppStateCard
            icon={BarChart3}
            title="Insights aren't available"
            description="Facebook needs the Page insights permission to share these figures. Reconnect Facebook and keep it ticked."
          />
        ) : (
          <div className={cn("space-y-4 transition-opacity", insightsLoading && "opacity-60")}>
            <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 sm:grid-cols-2 xl:grid-cols-4">
              <Tile icon={Users} label="Followers" value={formatNumber(page?.followersCount)} hint="People who follow the Page" />
              <Tile icon={Heart} label="Page likes" value={formatNumber(page?.fanCount)} hint="People who like the Page" />
              <Tile icon={Eye} label="Talking about" value={formatNumber(page?.talkingAboutCount)} hint="People engaging this week" />
              <Tile
                icon={Star}
                label="Rating"
                value={page?.overallStarRating != null ? `${page.overallStarRating} / 5` : "—"}
                hint={page?.ratingCount ? `${formatNumber(page.ratingCount)} reviews` : "No reviews yet"}
              />
            </div>

            {metrics.length > 0 && (
              <section aria-labelledby="fb-metrics" className={cn(WA_CARD, "p-5")}>
                <h2 id="fb-metrics" className="text-[15px] font-semibold text-[var(--ky-text)]">
                  Latest daily figures
                </h2>
                <p className={cn("mt-0.5 text-sm", MUTED)}>Meta's most recent day for each figure.</p>
                <dl className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {metrics.map((metric) => (
                    <div key={metric.name} className="rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-4 py-3">
                      <dt className={cn("text-xs", MUTED)}>{metric.title}</dt>
                      <dd className="mt-1 text-lg font-semibold tabular-nums text-[var(--ky-text)]">{formatNumber(metric.value)}</dd>
                      {metric.endTime && <dd className={cn("mt-0.5 text-xs", MUTED)}>{formatDate(metric.endTime)}</dd>}
                    </div>
                  ))}
                </dl>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default InsightsPage;
