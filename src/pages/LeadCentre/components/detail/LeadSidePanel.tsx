import { useEffect, useState } from "react";
import { Handshake, ListTodo, RefreshCw, Sparkles, Tags } from "lucide-react";

import { cn } from "@/lib/utils";
import { leadService } from "@/pages/LeadCentre/services/lead.service";

import type { ILead } from "../../types/lead.type";
import LeadTags from "../common/Tag";
import { CARD, CARD_TITLE, ICON_BUTTON, MUTED } from "./lead-detail.utils";

/** Shape from the backend's lead-summary prompt (ai/ai.prompts.ts). */
interface Summary {
  summary?: string;
  intent?: string | null;
  lead_temperature?: string;
  budget?: string | null;
  timeline?: string | null;
  key_requirements?: string[];
  objections?: string[];
  next_action?: string;
}

const TEMPERATURE: Record<string, string> = {
  hot: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]",
  warm: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]",
  cold: "bg-[var(--ky-info-bg)] text-[var(--ky-info)]",
};

function temperatureKey(value?: string) {
  const text = String(value || "").toLowerCase();
  return (["hot", "warm", "cold"] as const).find((key) => text.includes(key));
}

function List({ label, items }: { label: string; items?: string[] | null }) {
  const list = (items ?? []).filter(Boolean).slice(0, 4);
  if (!list.length) return null;
  return (
    <div>
      <p className={cn("text-xs font-medium", MUTED)}>{label}</p>
      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-[var(--ky-text)] marker:text-[var(--ky-text-secondary)]">
        {list.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

function AiSummaryCard({ accountId, leadId }: { accountId: string; leadId: string }) {
  const [state, setState] = useState<"idle" | "loading" | "error" | "ready">("idle");
  const [summary, setSummary] = useState<Summary | null>(null);

  // A summary belongs to one lead: clear it when the page moves to another.
  useEffect(() => {
    setState("idle");
    setSummary(null);
  }, [leadId]);

  const generate = async () => {
    setState("loading");
    try {
      const response = await leadService.getLeadSummary(accountId, leadId);
      setSummary((response?.data as { doc?: Summary } | undefined)?.doc ?? null);
      setState("ready");
    } catch {
      setState("error");
    }
  };

  const text = summary?.summary || "";
  const priority = temperatureKey(summary?.lead_temperature);

  return (
    <section aria-labelledby="lead-ai-title" className={cn(CARD, "p-5")}>
      <div className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-lg bg-violet-500/15 text-violet-500">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <h2 id="lead-ai-title" className={CARD_TITLE}>
          AI summary
        </h2>
        {priority && (
          <span className={cn("ml-auto rounded-full px-2 text-[11px] font-medium capitalize leading-5", TEMPERATURE[priority])}>{priority} lead</span>
        )}
        {state === "ready" && (
          <button type="button" onClick={generate} aria-label="Refresh AI summary" title="Refresh" className={cn(ICON_BUTTON, "size-7", !priority && "ml-auto")}>
            <RefreshCw className="size-3.5" />
          </button>
        )}
      </div>

      {state === "ready" ? (
        <div className="mt-3 space-y-3">
          <p className="text-sm leading-6 text-[var(--ky-text)]">{text || "There isn't enough on this lead yet for a summary."}</p>
          {summary?.next_action && (
            <div className="rounded-xl bg-[var(--ky-primary-subtle)] px-3 py-2.5">
              <p className="text-xs font-medium text-[var(--ky-primary-text)]">Next step</p>
              <p className="mt-0.5 text-sm text-[var(--ky-text)]">{summary.next_action}</p>
            </div>
          )}
          <List label="What they need" items={summary?.key_requirements} />
          <List label="Concerns" items={summary?.objections} />
        </div>
      ) : (
        <>
          <p className={cn("mt-3 text-sm", MUTED)}>
            {state === "error" ? "Couldn't create the summary. Try again in a moment." : "Get a short read on this lead: how interested they are and what to do next."}
          </p>
          <button
            type="button"
            onClick={generate}
            disabled={state === "loading"}
            className="mt-4 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[var(--ky-primary-subtle-border)] bg-[var(--ky-primary-subtle)] text-sm font-medium text-[var(--ky-primary-text)] outline-none transition-colors hover:bg-[var(--ky-primary-subtle-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:pointer-events-none disabled:opacity-70"
          >
            <Sparkles className={cn("size-4", state === "loading" && "animate-pulse")} />
            {state === "loading" ? "Writing summary…" : state === "error" ? "Try again" : "Generate summary"}
          </button>
        </>
      )}
    </section>
  );
}

/** Figma "Tasks, deals and AI", plus the lead's tags. */
const LeadSidePanel = ({ lead, accountId, canEdit }: { lead: ILead; accountId: string; canEdit: boolean }) => (
  <div className="space-y-4">
    <AiSummaryCard accountId={accountId} leadId={lead.id} />

    <section aria-labelledby="lead-tags-title" className={cn(CARD, "p-5")}>
      <div className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-lg bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
          <Tags className="size-4" aria-hidden />
        </span>
        <h2 id="lead-tags-title" className={CARD_TITLE}>
          Tags
        </h2>
      </div>
      <div className="mt-3">
        {canEdit ? (
          <LeadTags lead={lead} />
        ) : lead.tags?.length ? (
          <div className="flex flex-wrap gap-1.5">
            {lead.tags.map((tag) => (
              <span key={String(tag)} className="rounded-full bg-[var(--ky-bg-surface-sunken)] px-2.5 text-xs leading-6 text-[var(--ky-text)]">
                {String(tag)}
              </span>
            ))}
          </div>
        ) : (
          <p className={cn("text-sm", MUTED)}>No tags</p>
        )}
      </div>
    </section>

    <section aria-labelledby="lead-tasks-title" className={cn(CARD, "p-5")}>
      <h2 id="lead-tasks-title" className={CARD_TITLE}>
        Tasks and deals
      </h2>
      <ul className="mt-3 space-y-3">
        <li className="flex items-center gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-amber-500/15 text-amber-500">
            <ListTodo className="size-4" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-sm text-[var(--ky-text)]">Follow-up tasks</span>
            <span className={cn("block text-xs", MUTED)}>Coming with the Tasks module</span>
          </span>
        </li>
        <li className="flex items-center gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-emerald-500/15 text-emerald-500">
            <Handshake className="size-4" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-sm text-[var(--ky-text)]">Deals</span>
            <span className={cn("block text-xs", MUTED)}>Coming with the Deals module</span>
          </span>
        </li>
      </ul>
    </section>
  </div>
);

export default LeadSidePanel;
