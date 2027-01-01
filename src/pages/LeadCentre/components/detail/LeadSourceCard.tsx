import type { ComponentType, ReactNode } from "react";
import { format } from "date-fns";
import {
  Compass,
  ExternalLink,
  FileText,
  History,
  Link2,
  LogIn,
  MapPin,
  Megaphone,
  Monitor,
  Server,
  Smartphone,
  Tablet,
} from "lucide-react";

import { cn } from "@/lib/utils";
import {
  CHANNEL_HINTS,
  OUTSIDE_SOURCES,
  channelLabel,
  deviceSummary,
  entryLabel,
  placeOf,
  safeHref,
  shortUrl,
  sourceName,
} from "@/lib/lead-origin";

import type { ILead } from "../../types/lead.type";
import { CARD, CARD_TITLE, MUTED } from "./lead-detail.utils";

// "Where they came from": the visitor behind an outside lead (lead form, chatbot, webhook):
// place from their IP, device, the page and campaign, and their visits. The API records it
// when the lead arrives (crm-backend utils/lead-tracking.util.ts).

const DEVICE_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  mobile: Smartphone,
  tablet: Tablet,
  desktop: Monitor,
  server: Server,
};

const day = (value?: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : format(date, "d MMM yyyy");
};

function Row({ icon: Icon, label, children }: { icon: ComponentType<{ className?: string }>; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className={cn("text-xs", MUTED)}>{label}</p>
        <div className="mt-0.5 break-words text-sm text-[var(--ky-text)]">{children}</div>
      </div>
    </div>
  );
}

function PageLink({ url }: { url?: string }) {
  const href = safeHref(url);
  const text = shortUrl(url);
  if (!href) return <span>{text}</span>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      title={url}
      className="inline-flex max-w-full items-center gap-1 rounded text-[var(--ky-primary-text)] outline-none underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
    >
      <span className="truncate">{text}</span>
      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
    </a>
  );
}

function Detail({ label, value }: { label: string; value?: string | number | null }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-2">
      <dt className={MUTED}>{label}</dt>
      <dd className="break-all text-[var(--ky-text)]">{value}</dd>
    </div>
  );
}

export function hasVisitorDetails(lead: ILead) {
  const meta = lead.meta;
  return Boolean(meta?.page?.url || meta?.attribution?.channel || meta?.device?.type || meta?.location?.country);
}

const LeadSourceCard = ({ lead }: { lead: ILead }) => {
  const sourceKey = lead.source?.name || "manual";
  const meta = lead.meta;
  const tracked = hasVisitorDetails(lead);
  // Hand-added and imported leads have no visitor: nothing to show.
  if (!tracked && !OUTSIDE_SOURCES.has(sourceKey)) return null;

  const attribution = meta?.attribution;
  const channel = attribution?.channel || (sourceKey === "facebook" ? "meta_ads" : "");
  const via = sourceName(attribution?.source);
  const place = placeOf(meta?.location);
  const device = deviceSummary(meta?.device);
  const DeviceIcon = DEVICE_ICONS[meta?.device?.type || ""] ?? Smartphone;
  const page = meta?.page;
  const pageUrl = page?.url || lead.source?.url;
  const landing = page?.landingPage && page.landingPage !== pageUrl ? page.landingPage : "";
  const referrer = page?.referrer;
  const campaign = [attribution?.campaign, [attribution?.source, attribution?.medium].filter(Boolean).join(" / ")].filter(Boolean);
  const firstTouch = attribution?.firstTouch;
  const firstCampaign = firstTouch?.campaign && firstTouch.campaign !== attribution?.campaign ? firstTouch.campaign : "";
  const visitor = meta?.visitor;
  const visits = [
    visitor?.visits ? `${visitor.visits} ${visitor.visits === 1 ? "visit" : "visits"}` : "",
    visitor?.pagesViewed ? `${visitor.pagesViewed} ${visitor.pagesViewed === 1 ? "page" : "pages"}` : "",
    day(visitor?.firstVisitAt) ? `first on ${day(visitor?.firstVisitAt)}` : "",
  ].filter(Boolean);
  const locationDetail = [meta?.location?.timezone?.replace(/_/g, " "), meta?.location?.isp].filter(Boolean).join(" · ");
  const adClick = attribution?.gclid ? "Google Ads click" : attribution?.msclkid ? "Microsoft Ads click" : attribution?.fbclid ? "Facebook / Instagram click" : "";

  return (
    <section aria-labelledby="lead-source-title" className={cn(CARD, "p-5")}>
      <div className="flex items-center gap-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sky-500/15 text-sky-500">
          <Compass className="size-4" aria-hidden />
        </span>
        <h2 id="lead-source-title" className={CARD_TITLE}>
          Where they came from
        </h2>
        <span className="ml-auto shrink-0 rounded-full bg-[var(--ky-bg-surface-sunken)] px-2 text-[11px] font-medium leading-5 text-[var(--ky-text-secondary)]">
          {entryLabel(sourceKey)}
        </span>
      </div>

      {!tracked && !channel ? (
        <p className={cn("mt-3 text-sm leading-6", MUTED)}>
          No visitor details for this lead. New leads from your lead forms, chatbot and webhook show the visitor's location, device, page and campaign.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {channel && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" title={CHANNEL_HINTS[channel]}>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--ky-primary-subtle-border)] bg-[var(--ky-primary-subtle)] px-2.5 text-xs font-medium leading-6 text-[var(--ky-primary-text)]">
                {channelLabel(channel)}
              </span>
              {via && channelLabel(channel) !== via && <span className="text-[var(--ky-text)]">via {via}</span>}
            </p>
          )}

          {place && (
            <Row icon={MapPin} label="Location">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{place}</span>
                {meta?.location?.countryCode && (
                  <span className="rounded bg-[var(--ky-bg-surface-sunken)] px-1.5 text-[11px] font-semibold leading-5 text-[var(--ky-text-secondary)]">
                    {meta.location.countryCode}
                  </span>
                )}
              </span>
              {locationDetail && <span className={cn("block text-xs", MUTED)}>{locationDetail}</span>}
            </Row>
          )}

          {device.title && (
            <Row icon={DeviceIcon} label="Device">
              <span className="font-medium">{device.title}</span>
              {device.detail && <span className={cn("block text-xs", MUTED)}>{device.detail}</span>}
            </Row>
          )}

          {pageUrl && (
            <Row icon={FileText} label={sourceKey === "chatbot" ? "Chatted on" : "Sent from"}>
              <PageLink url={pageUrl} />
              {page?.title && <span className={cn("block truncate text-xs", MUTED)}>{page.title}</span>}
            </Row>
          )}

          {landing && (
            <Row icon={LogIn} label="First page they saw">
              <PageLink url={landing} />
            </Row>
          )}

          {referrer && (
            <Row icon={Link2} label="Came from">
              <PageLink url={referrer} />
            </Row>
          )}

          {(campaign.length > 0 || adClick) && (
            <Row icon={Megaphone} label="Campaign">
              {campaign.length > 0 && <span className="font-medium">{campaign.join(" · ")}</span>}
              {(attribution?.term || attribution?.content) && (
                <span className={cn("block text-xs", MUTED)}>{[attribution?.term && `Keyword: ${attribution.term}`, attribution?.content && `Ad: ${attribution.content}`].filter(Boolean).join(" · ")}</span>
              )}
              {firstCampaign && <span className={cn("block text-xs", MUTED)}>First came with: {firstCampaign}</span>}
              {adClick && <span className={cn("block text-xs", MUTED)}>{adClick}</span>}
            </Row>
          )}

          {visits.length > 0 && (
            <Row icon={History} label="Visits">
              {visits.join(" · ")}
            </Row>
          )}

          {(meta?.ip || meta?.userAgent || visitor?.language || visitor?.screen) && (
            <details className="group rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-3 py-2 text-xs">
              <summary className="cursor-pointer select-none rounded font-medium text-[var(--ky-text-secondary)] outline-none hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]">
                Technical details
              </summary>
              <dl className="mt-2 space-y-1.5 pb-1">
                {/* Stored shortened (the network, e.g. 49.36.12.0), never the full address. */}
                <Detail label="Network (IP, shortened)" value={meta?.ip} />
                <Detail label="Language" value={visitor?.language} />
                <Detail label="Their time zone" value={visitor?.timezone?.replace(/_/g, " ")} />
                <Detail label="Screen" value={visitor?.screen?.replace("x", " × ")} />
                <Detail label="User agent" value={meta?.userAgent} />
              </dl>
            </details>
          )}
        </div>
      )}
    </section>
  );
};

export default LeadSourceCard;
