import { Clock, GitBranch, Mail, Plus, Sparkles, UserPlus, UsersRound, Workflow, Zap } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { KyraButton } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { FEATURE } from "@/constants/subscription.constant";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { emailPaths } from "./email-paths";
import { emailPlusApi, type TAutomation, type TEmailGroup } from "./services/email-plus.api";
import { CARD, CARD_TITLE, EmailPage, EmptyState, ErrorBanner, MUTED, PageHeader, Pill, Skeleton, day, num } from "./ui/email-ui";

export const RECIPES = [
  { key: "welcome", title: "Welcome series", text: "Someone joins a group → welcome email → 2 days later, a reminder if they didn't open.", icon: UsersRound },
  { key: "lead", title: "New lead follow-up", text: "A lead is created → 1 hour later, a personal follow-up email.", icon: UserPlus },
  { key: "blank", title: "Start from scratch", text: "Pick a trigger and add your own steps.", icon: Sparkles },
] as const;

export function triggerText(a: Pick<TAutomation, "trigger">, groups?: TEmailGroup[] | null) {
  if (a.trigger.type === "group_joined") return `Joins ${groups?.find((g) => g.id === a.trigger.groupId)?.name ?? "a group"}`;
  if (a.trigger.type === "lead_created") return "New lead is created";
  return "New contact is created";
}

const STATUS = { draft: { label: "Draft", tone: "neutral" }, active: { label: "Live", tone: "success" }, paused: { label: "Paused", tone: "warning" } } as const;

/** Automations: emails that send themselves when something happens. */
export default function AutomationsPage() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const canCreate = hasPermission(permissions, PERMISSIONS.EMAIL_MARKETING.CREATE);
  const paths = emailPaths(accountId);
  const [list, setList] = useState<TAutomation[] | null>(null);
  const [groups, setGroups] = useState<TEmailGroup[] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      const [a, g] = await Promise.all([emailPlusApi.automations(accountId), emailPlusApi.groups(accountId).catch(() => null)]);
      setList(a.data.docs ?? []);
      setGroups(g?.data.docs ?? []);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId]);
  useEffect(() => {
    void load();
  }, [load]);

  return (
    <FeatureGate feature={FEATURE.EMAIL_MARKETING}>
      <EmailPage>
        <PageHeader
          title="Automations"
          icon={Workflow}
          description="Emails that send themselves: welcome new people, follow up with leads, nudge anyone who didn't open."
          actions={
            canCreate && (
              <KyraButton asChild>
                <Link to={paths.newAutomation}>
                  <Plus aria-hidden /> New automation
                </Link>
              </KyraButton>
            )
          }
        />
        {state === "error" && (
          <div className="mt-4">
            <ErrorBanner text="Couldn't load automations." onRetry={load} />
          </div>
        )}

        <div className="mt-6">
          {!list ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-24" />
              ))}
            </div>
          ) : !list.length ? (
            <div className="space-y-6">
              <EmptyState icon={Workflow} title="No automations yet" text="Start from a recipe below. You can change every step before it goes live." />
              {canCreate && <Recipes to={(k) => `${paths.newAutomation}?recipe=${k}`} />}
            </div>
          ) : (
            <ul className="space-y-3">
              {list.map((a) => {
                const s = STATUS[a.status] ?? STATUS.draft;
                const sends = a.steps.filter((x) => x.type === "send").length;
                return (
                  <li key={a.id}>
                    <Link to={paths.automation(a.id)} className={cn(CARD, "flex flex-col gap-4 p-5 outline-none transition-colors hover:border-[var(--ky-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] md:flex-row md:items-center")}>
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
                        <Zap className="size-5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2">
                          <span className="truncate font-semibold text-[var(--ky-text)]">{a.name}</span>
                          <Pill tone={s.tone}>{s.label}</Pill>
                        </p>
                        <p className={cn("mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs", MUTED)}>
                          <span className="flex items-center gap-1">
                            <Zap className="size-3.5" aria-hidden /> {triggerText(a, groups)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Mail className="size-3.5" aria-hidden /> {sends} email{sends === 1 ? "" : "s"}
                          </span>
                          {a.steps.some((x) => x.type === "wait") && (
                            <span className="flex items-center gap-1">
                              <Clock className="size-3.5" aria-hidden /> with waits
                            </span>
                          )}
                          {a.steps.some((x) => x.type === "condition") && (
                            <span className="flex items-center gap-1">
                              <GitBranch className="size-3.5" aria-hidden /> conditions
                            </span>
                          )}
                          <span>Updated {day(a.updatedAt)}</span>
                        </p>
                      </div>
                      <dl className="grid shrink-0 grid-cols-3 gap-6 text-right">
                        {(
                          [
                            ["Started", a.stats.enrolled],
                            ["Emails sent", a.stats.sent],
                            ["Finished", a.stats.completed],
                          ] as const
                        ).map(([l, v]) => (
                          <div key={l}>
                            <dt className={cn("text-xs", MUTED)}>{l}</dt>
                            <dd className="text-base font-semibold tabular-nums text-[var(--ky-text)]">{num(v)}</dd>
                          </div>
                        ))}
                      </dl>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </EmailPage>
    </FeatureGate>
  );
}

export function Recipes({ to }: { to: (key: string) => string }) {
  return (
    <section aria-labelledby="au-recipes">
      <h2 id="au-recipes" className={CARD_TITLE}>
        Recipes
      </h2>
      <ul className="mt-3 grid gap-3 md:grid-cols-3">
        {RECIPES.map((r) => (
          <li key={r.key}>
            <Link to={to(r.key)} className={cn(CARD, "block h-full p-5 outline-none hover:border-[var(--ky-brand-solid)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]")}>
              <r.icon className="size-5 text-[var(--ky-primary-text)]" aria-hidden />
              <p className="mt-3 font-semibold text-[var(--ky-text)]">{r.title}</p>
              <p className={cn("mt-1 text-sm", MUTED)}>{r.text}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
