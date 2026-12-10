import { Link } from "react-router-dom";

import { ROUTES } from "@/constants/routes";
import { useSubscription } from "@/hooks/useSubscription";
import { cn } from "@/lib/utils";

/**
 * How many workspaces the plan allows. The server enforces it (POST /account → 403 when full);
 * this shows it up front so "Create workspace" isn't a surprise. A negative limit = unlimited.
 */
export function useWorkspaceQuota(count: number) {
  const { limits, usage, plan, loading } = useSubscription();
  const limit = typeof limits?.accounts === "number" ? limits.accounts : null;
  const used = typeof usage?.accounts === "number" ? usage.accounts : count;
  const unlimited = limit !== null && limit < 0;
  const known = limit !== null && !loading;
  return {
    known,
    used,
    limit,
    unlimited,
    atLimit: known && !unlimited && used >= (limit as number),
    planName: (plan as { name?: string } | null)?.name ?? null,
  };
}

export const UPGRADE_PATH = `${ROUTES.DASHBOARD}/settings/subscription`;

/** "2 of 3 workspaces on your Pro plan" (+ Upgrade when full). Nothing until the plan has loaded. */
export function WorkspaceQuota({ quota, className }: { quota: ReturnType<typeof useWorkspaceQuota>; className?: string }) {
  if (!quota.known) return null;
  const plan = quota.planName ? ` on your ${quota.planName} plan` : " on your plan";
  return (
    <p className={cn("text-xs text-[var(--ky-text-secondary)]", className)} role={quota.atLimit ? "status" : undefined}>
      {quota.unlimited ? (
        `${quota.used} ${quota.used === 1 ? "workspace" : "workspaces"} · unlimited${plan}`
      ) : (
        <>
          {quota.used} of {quota.limit} workspaces used{plan}.
          {quota.atLimit && (
            <>
              {" "}
              <Link to={UPGRADE_PATH} className="font-medium text-[var(--ky-primary-text)] underline-offset-2 hover:underline">
                Upgrade to add more
              </Link>
            </>
          )}
        </>
      )}
    </p>
  );
}
