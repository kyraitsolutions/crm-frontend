import { ArrowLeft, ArrowRight, Check, Lock, Plus, Rocket, Save } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { KyraButton } from "@/components/kyra/kyra-button";
import { Skeleton } from "@/components/ui/skeleton";
import { FACEBOOK_PATHS } from "@/constants/routes/facebook.path";
import { cn } from "@/lib/utils";
import { WhatsAppPageHeader, WhatsAppStateCard } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { FacebookError, FacebookNotice, MUTED } from "../../settings/facebook-ui";
import { AdsGate, campaignPath, needsReconnect, ReconnectButton, useAdsPermissions } from "../ads-ui";
import { createAdApi, EMPTY_DRAFT, STEPS, stepProblems, toCreateBody, type TCreateOptions, type TDraft, type TStepId } from "./create-ad.state";
import { AdPreview, AdStep, AudienceStep, BudgetStep, GoalStep, ReachCard, ReviewStep } from "./create-ad-steps";

// Channels › Facebook › Ads › Create ad. Five steps; Kyra saves the campaign, ad set and ad
// switched off, then (with the publish permission) can turn them on in the same click.

const toast = new ToastMessageService();
const HEADER = (
  <WhatsAppPageHeader
    eyebrow="Facebook · Ads"
    icon={Plus}
    title="Create ad"
    description="Set up a Meta ad from here: goal, audience, budget and the ad itself. No need to open Ads Manager."
    back={{ to: FACEBOOK_PATHS.CAMPAIGNS, label: "Campaigns" }}
  />
);

function Stepper({ current, done, onJump }: { current: number; done: number; onJump: (index: number) => void }) {
  return (
    <nav aria-label="Create ad steps" className="mb-5">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-3">
        {STEPS.map((step, index) => {
          const active = index === current;
          const reachable = index <= done;
          return (
            <li key={step.id} className="flex items-center gap-2">
              <button
                type="button"
                disabled={!reachable}
                aria-current={active ? "step" : undefined}
                onClick={() => onJump(index)}
                className={cn(
                  "flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[13px] outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--ky-ring)] disabled:cursor-not-allowed",
                  active ? "bg-[color-mix(in_oklab,var(--ky-primary)_10%,var(--ky-bg-surface))] font-medium text-[var(--ky-text)]" : reachable ? "text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]" : "text-[var(--ky-text-disabled)]",
                )}
              >
                <span
                  className={cn(
                    "grid size-6 place-items-center rounded-full text-xs font-semibold",
                    active ? "bg-[var(--ky-primary)] text-[var(--ky-brand-on-solid)]" : index < done ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
                  )}
                  aria-hidden
                >
                  {index < done && !active ? <Check className="size-3.5" /> : index + 1}
                </span>
                {step.label}
              </button>
              {index < STEPS.length - 1 && <span className="hidden h-px w-6 bg-[var(--ky-border)] sm:block" aria-hidden />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Wizard({ canManage }: { canManage: boolean }) {
  const accountId = String(useAuthStore((state) => state.accountId) ?? "");
  const { canCreate, canPublish } = useAdsPermissions();
  const navigate = useNavigate();
  const [options, setOptions] = useState<TCreateOptions | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [draft, setDraft] = useState<TDraft>(EMPTY_DRAFT);
  const [current, setCurrent] = useState(0);
  const [done, setDone] = useState(0);
  const [problems, setProblems] = useState<string[]>([]);
  const [saving, setSaving] = useState<"save" | "publish" | null>(null);
  const [reach, setReach] = useState<{ lower: number | null; upper: number | null } | null>(null);
  const [reachLoading, setReachLoading] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const doc = await createAdApi.options(accountId);
      setOptions(doc);
      setDraft((prev) => ({ ...prev, pageId: prev.pageId || doc.activePageId || doc.pages[0]?.id || "" }));
    } catch (err) {
      setLoadError(err);
    }
  }, [accountId]);

  useEffect(() => {
    if (accountId && canCreate) void load();
  }, [accountId, canCreate, load]);

  const patch = useCallback((next: Partial<TDraft>) => {
    setDraft((prev) => ({ ...prev, ...next }));
    setProblems([]);
  }, []);

  // Reach estimate: only when the audience changes, a moment after the last change.
  const audienceKey = useMemo(
    () => JSON.stringify([draft.type, draft.specialCategory, draft.places, draft.ageMin, draft.ageMax, draft.gender, draft.interests.map((i) => i.id), draft.advantage, draft.placements, draft.platforms]),
    [draft.type, draft.specialCategory, draft.places, draft.ageMin, draft.ageMax, draft.gender, draft.interests, draft.advantage, draft.placements, draft.platforms],
  );
  useEffect(() => {
    if (!options || !draft.type || !draft.places.length) {
      setReach(null);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      setReachLoading(true);
      createAdApi
        .estimate(accountId, toCreateBody(draft))
        .then((doc) => live && setReach(doc.reach))
        .catch(() => live && setReach(null))
        .finally(() => live && setReachLoading(false));
    }, 600);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- audienceKey stands for the audience fields
  }, [audienceKey, accountId, options]);

  if (!canCreate) {
    return (
      <>
        {HEADER}
        <WhatsAppStateCard icon={Lock} title="You can't create ads" description="Ask a workspace admin for the Meta Ads “Create” permission." />
      </>
    );
  }
  if (loadError) {
    return (
      <>
        {HEADER}
        {needsReconnect(loadError) ? (
          <WhatsAppStateCard icon={Lock} tone="warning" title="Reconnect Facebook" description={(loadError as ApiError)?.message || "Facebook needs you to sign in again."} action={<ReconnectButton />} />
        ) : (
          <FacebookError message={(loadError as ApiError)?.message || "Couldn't load what the ad needs."} onRetry={() => void load()} />
        )}
      </>
    );
  }
  if (!options) {
    return (
      <>
        {HEADER}
        <div className="grid gap-4 lg:grid-cols-3" aria-hidden>
          <Skeleton className="h-96 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </>
    );
  }

  const step: TStepId = STEPS[current].id;
  const last = current === STEPS.length - 1;
  const props = { draft, patch, options, accountId };

  const next = () => {
    const found = stepProblems(step, draft, options.minDailyBudget);
    if (found.length) {
      setProblems(found);
      return;
    }
    setProblems([]);
    setCurrent(current + 1);
    setDone((prev) => Math.max(prev, current + 1));
    window.scrollTo?.({ top: 0, behavior: "smooth" });
  };

  const jump = (index: number) => {
    if (index > done) return;
    setProblems([]);
    setCurrent(index);
  };

  const save = async (publish: boolean) => {
    // Check every step again: an earlier answer may have changed since.
    for (const [index, s] of STEPS.entries()) {
      const found = stepProblems(s.id, draft, options.minDailyBudget);
      if (found.length) {
        setCurrent(index);
        setProblems(found);
        return;
      }
    }
    setSaving(publish ? "publish" : "save");
    let campaignId: string | null = null;
    try {
      campaignId = (await createAdApi.create(accountId, toCreateBody(draft))).campaignId;
      if (publish) {
        try {
          await createAdApi.publish(accountId, campaignId);
          toast.success("Ad published. Meta reviews it before it starts running.");
        } catch (err) {
          toast.error(`Saved switched off, but it couldn't be published: ${(err as ApiError)?.message || "try again from the campaign page."}`);
        }
      } else {
        toast.success("Ad saved, switched off. Publish it when you're ready.");
      }
      navigate(campaignPath(campaignId));
    } catch (err) {
      toast.error((err as ApiError)?.message || "Meta didn't accept the ad. Check the details and try again.");
    } finally {
      setSaving(null);
    }
  };

  return (
    <>
      {HEADER}
      {!canManage && (
        <div className="mb-4">
          <FacebookNotice>
            Facebook only allowed reading ads on this connection. Reconnect and allow “Manage ads” to create one. <ReconnectButton size="sm" />
          </FacebookNotice>
        </div>
      )}
      <Stepper current={current} done={done} onJump={jump} />
      <div className="grid grid-cols-1 gap-5 [&>*]:min-w-0 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {step === "goal" && <GoalStep {...props} />}
          {step === "audience" && <AudienceStep {...props} />}
          {step === "budget" && <BudgetStep {...props} />}
          {step === "ad" && <AdStep {...props} />}
          {step === "review" && <ReviewStep draft={draft} options={options} onEdit={(id) => jump(STEPS.findIndex((s) => s.id === id))} />}

          {problems.length > 0 && (
            <div role="alert">
              <FacebookNotice tone="danger">
                <ul className="list-disc space-y-0.5 pl-4">
                  {problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              </FacebookNotice>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              {current > 0 ? (
                <KyraButton variant="secondary" onClick={() => jump(current - 1)} disabled={!!saving}>
                  <ArrowLeft className="size-4" aria-hidden /> Back
                </KyraButton>
              ) : (
                <KyraButton variant="ghost" asChild>
                  <Link to={FACEBOOK_PATHS.CAMPAIGNS}>Cancel</Link>
                </KyraButton>
              )}
            </div>
            {last ? (
              <div className="flex flex-wrap items-center gap-2">
                <KyraButton variant={canPublish ? "secondary" : "primary"} onClick={() => void save(false)} loading={saving === "save"} loadingText="Saving…" disabled={!!saving || !canManage}>
                  <Save className="size-4" aria-hidden /> Save switched off
                </KyraButton>
                {canPublish && (
                  <KyraButton onClick={() => void save(true)} loading={saving === "publish"} loadingText="Publishing…" disabled={!!saving || !canManage}>
                    <Rocket className="size-4" aria-hidden /> Save and publish
                  </KyraButton>
                )}
              </div>
            ) : (
              <KyraButton onClick={next}>
                Next <ArrowRight className="size-4" aria-hidden />
              </KyraButton>
            )}
          </div>
          {last && !canPublish && <p className={cn("text-right text-xs", MUTED)}>Publishing spends money, so it needs the Meta Ads “Publish” permission. Someone who has it can switch the ad on from Campaigns.</p>}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-4 lg:self-start" aria-label="Ad summary">
          {current >= 1 && <ReachCard reach={reach} loading={reachLoading} />}
          <AdPreview draft={draft} options={options} />
          <p className={cn("px-1 text-xs leading-5", MUTED)}>
            Ad account: {options.adAccount.name ?? options.adAccount.id}
            {options.adAccount.currency ? ` · ${options.adAccount.currency}` : ""}
          </p>
        </aside>
      </div>
    </>
  );
}

export default function CreateAdPage() {
  return (
    <div className="w-full">
      <AdsGate header={HEADER}>{(status) => <Wizard canManage={status.canManage} />}</AdsGate>
    </div>
  );
}
