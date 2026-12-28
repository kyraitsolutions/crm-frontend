import { CheckCircle2, CircleAlert, KeyRound, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { KyraButton } from "@/components/kyra";
import { cn } from "@/lib/utils";
import { WA_CARD } from "@/pages/Channels/whatsapp/settings/WhatsAppPageHeader";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { metaService } from "../services/meta.service";
import type { TFacebookPermissionCheck } from "../types/meta-page.type";
import { useFacebookConnect } from "../utils/use-facebook-connect";
import { FacebookNotice, formatDate, MUTED, useCanManageFacebook } from "./facebook-ui";

// Page & connection › Permissions: what Facebook actually granted this connection (Meta's token
// debugger, inside Kyra), the screen each permission powers, and the person's roles on the Page.

const GROUP_LABEL = { page: "Page", leads: "Lead Ads", account: "Business", ads: "Ads" } as const;
const TASK_LABEL: Record<string, string> = {
  ANALYZE: "See insights",
  MODERATE: "Moderate comments",
  CREATE_CONTENT: "Create posts",
  MESSAGING: "Messages",
  ADVERTISE: "Ads",
  MANAGE: "Full control",
};

export function FacebookPermissionsCard({ className }: { className?: string }) {
  const accountId = useAuthStore((state) => state.accountId);
  const canManage = useCanManageFacebook();
  const [check, setCheck] = useState<TFacebookPermissionCheck | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    try {
      setCheck(await metaService.getPermissions(String(accountId)));
      setError(null);
    } catch (err) {
      setError((err as ApiError)?.message || "Couldn't check the Facebook permissions.");
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  const { connect, connecting } = useFacebookConnect(load, "Facebook reconnected");

  useEffect(() => {
    void load();
  }, [load]);

  const missing = check?.missing ?? [];

  return (
    <section aria-labelledby="fb-permissions" className={cn(WA_CARD, "min-w-0 p-5", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="fb-permissions" className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
            <KeyRound className={cn("size-4", MUTED)} aria-hidden /> Permissions
          </h2>
          <p className={cn("mt-0.5 text-sm", MUTED)}>
            What Facebook allowed Kyra to do for {check?.pageName || "this Page"}
            {check?.checkedAt ? `, checked ${formatDate(check.checkedAt, true)}` : ""}.
          </p>
        </div>
        <div className="flex gap-2">
          <KyraButton variant="ghost" size="sm" loading={loading} loadingText="Checking…" onClick={() => void load()}>
            <RefreshCw aria-hidden />
            Check again
          </KyraButton>
          {canManage && missing.length > 0 && (
            <KyraButton size="sm" loading={connecting} loadingText="Opening Facebook…" onClick={() => void connect()}>
              Reconnect to allow
            </KyraButton>
          )}
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {error && <FacebookNotice>{error}</FacebookNotice>}
        {check?.warning && <FacebookNotice>{check.warning}</FacebookNotice>}
        {check && missing.length > 0 && (
          <FacebookNotice>
            {missing.length === 1 ? "One permission is" : `${missing.length} permissions are`} missing, so the matching screens stay empty. Reconnect
            Facebook and leave every box ticked. If a permission still doesn't appear, it isn't in Kyra's Facebook Login configuration yet.
          </FacebookNotice>
        )}

        {check && (
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3" aria-label="Facebook permissions">
            {check.items.map((item) => (
              <li key={item.permission} className="flex min-w-0 items-start gap-3 rounded-xl bg-[var(--ky-bg-surface-sunken)] px-4 py-3">
                {item.granted ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--ky-success)]" aria-hidden />
                ) : (
                  <CircleAlert className={cn("mt-0.5 size-4 shrink-0", item.group === "ads" ? MUTED : "text-[var(--ky-warning)]")} aria-hidden />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--ky-text)]">{item.feature}</p>
                  <p className={cn("mt-0.5 text-xs", MUTED)}>
                    {GROUP_LABEL[item.group]} · {item.granted ? "Allowed" : "Not allowed"}
                  </p>
                  <code className={cn("mt-0.5 block break-all font-mono text-[11px]", MUTED)}>{item.permission}</code>
                </div>
              </li>
            ))}
          </ul>
        )}

        {check && check.pageTasks.length > 0 && (
          <p className={cn("text-xs leading-5", MUTED)}>
            Your roles on this Page: {check.pageTasks.map((task) => TASK_LABEL[task] || task).join(", ")}.
            {!check.pageTasks.includes("ANALYZE") && " Insights need the “See insights” role."}
            {!check.pageTasks.includes("MODERATE") && " Replying to and hiding comments need the “Moderate comments” role."}
          </p>
        )}
      </div>
    </section>
  );
}
