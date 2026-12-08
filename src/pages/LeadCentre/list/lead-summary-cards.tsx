import { BellRing, CircleCheck, Inbox, PhoneCall, Users, type LucideIcon } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ConfigurationItem } from "@/pages/Settings/configuration/store/configuration.store";

import type { TLeadSummary } from "../services/lead.service";
import type { TLeadListQuery } from "./lead-list.model";

// Summary cards above the list. Each card is a quick filter: Total clears status and stage,
// Open shows open leads, the others show the stages that mean "contacted", "follow up" and
// "converted" in this workspace (stages are set per workspace in Settings → Configuration).

type TStageGroup = { id: "contacted" | "follow" | "converted"; label: string; match: RegExp; exclude?: RegExp; fallback: string[] };

export const STAGE_GROUPS: TStageGroup[] = [
  { id: "contacted", label: "Contacted", match: /contact/i, fallback: ["contacted"] },
  { id: "follow", label: "Follow up", match: /follow/i, fallback: ["follow-up", "follow_up", "followup"] },
  { id: "converted", label: "Converted", match: /convert|won/i, exclude: /lost/i, fallback: ["converted"] },
];

/** The stage keys a card stands for, from this workspace's stages. */
export const stageKeysFor = (group: TStageGroup, stages: ConfigurationItem[]) => {
  const keys = stages.filter((stage) => {
    const text = `${stage.key} ${stage.label}`;
    return group.match.test(text) && !group.exclude?.test(text);
  }).map((stage) => stage.key);
  return keys.length ? keys : stages.length ? [] : group.fallback;
};

const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((value) => b.includes(value));

type TCard = {
  id: string;
  label: string;
  value: number;
  note?: string;
  icon: LucideIcon;
  tone: string;
  active: boolean;
  disabled?: boolean;
  hint?: string;
  apply: () => void;
};

export function LeadSummaryCards({
  summary,
  stages,
  query,
  setQuery,
}: {
  summary: TLeadSummary | null;
  stages: ConfigurationItem[];
  query: TLeadListQuery;
  setQuery: (patch: Partial<TLeadListQuery>) => void;
}) {
  const total = summary?.total ?? 0;
  const count = (keys: string[]) => keys.reduce((sum, key) => sum + (summary?.byStage?.[key] ?? 0), 0);
  const noStatusOrStage = !query.status.length && !query.stage.length;

  const groups = STAGE_GROUPS.map((group) => ({ group, keys: stageKeysFor(group, stages) }));
  const converted = count(groups.find((item) => item.group.id === "converted")?.keys ?? []);
  const rate = total ? (converted / total) * 100 : 0;

  const cards: TCard[] = [
    {
      id: "total",
      label: "Total leads",
      value: total,
      note: "All stages",
      icon: Users,
      tone: "bg-indigo-50 text-indigo-600",
      active: noStatusOrStage,
      apply: () => setQuery({ status: [], stage: [] }),
    },
    {
      id: "open",
      label: "Open",
      value: summary?.byStatus?.active ?? 0,
      icon: Inbox,
      tone: "bg-blue-50 text-blue-600",
      active: sameSet(query.status, ["active"]) && !query.stage.length,
      apply: () => setQuery({ status: ["active"], stage: [] }),
    },
    ...groups.map(({ group, keys }) => ({
      id: group.id,
      label: group.label,
      value: count(keys),
      note: group.id === "converted" ? `${rate < 10 && rate > 0 ? rate.toFixed(1) : Math.round(rate)}% conversion` : undefined,
      icon: group.id === "contacted" ? PhoneCall : group.id === "follow" ? BellRing : CircleCheck,
      tone: group.id === "contacted" ? "bg-sky-50 text-sky-600" : group.id === "follow" ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600",
      active: keys.length > 0 && sameSet(query.stage, keys) && !query.status.length,
      disabled: keys.length === 0,
      hint: keys.length === 0 ? `No “${group.label}” stage in Settings → Configuration` : undefined,
      apply: () => setQuery({ stage: keys, status: [] }),
    })),
  ];

  return (
    <div role="group" aria-label="Lead summary" className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-5">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <button
            key={card.id}
            type="button"
            onClick={card.apply}
            disabled={card.disabled}
            aria-pressed={card.active}
            title={card.hint}
            className={cn(
              "flex min-w-[200px] snap-start items-center gap-3.5 rounded-xl border bg-white p-4 text-left outline-none transition-[border-color,box-shadow] focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)] sm:min-w-0",
              card.active ? "border-[var(--ky-brand-300)] ring-2 ring-[var(--ky-brand-100)]" : "border-gray-200 hover:border-gray-300 hover:shadow-sm",
              card.disabled && "cursor-not-allowed opacity-60 hover:border-gray-200 hover:shadow-none",
            )}
          >
            <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", card.tone)}>
              <Icon className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-xs font-medium uppercase tracking-wide text-gray-500">{card.label}</span>
              {summary ? (
                <span className="block text-xl font-semibold tabular-nums leading-7 text-gray-900">{card.value.toLocaleString("en-IN")}</span>
              ) : (
                <Skeleton className="my-1.5 h-6 w-14" />
              )}
              {card.note && <span className="block truncate text-xs text-gray-500">{summary ? card.note : " "}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
