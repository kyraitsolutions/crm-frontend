import { Bot, Database, HardDrive, Image, Inbox, Mail, RefreshCw, Settings2, Trash2, TriangleAlert, Users, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { KyraButton } from "@/components/kyra";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { timeAgo } from "@/utils/date.utils";
import { MediaLibrary } from "./components/MediaLibrary";
import { storageService, type TStorageModule, type TStorageSummary } from "./services/storage.service";

// Settings › Data › Storage: what this workspace keeps, per module, with an approximate size,
// and its media files (chat photos, videos, voice notes, documents, uploads, email attachments)
// to view, upload or delete (components/MediaLibrary.tsx).
// (It used to show made-up numbers.) Plan limits live on My plan.

const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]";
const GROUP_ICON: Record<string, LucideIcon> = { CRM: Users, Inbox, Automation: Bot, Email: Mail, System: Settings2 };

export const formatBytes = (bytes: number) => {
  if (!bytes) return "0 KB";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** i;
  return `${value >= 100 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
};

const number = (n: number) => n.toLocaleString();

function Stat({ icon: Icon, label, value, hint, to }: { icon: LucideIcon; label: string; value: string; hint?: string; to?: string }) {
  const body = (
    <>
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
        <Icon className="size-[18px]" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-[var(--ky-text-secondary)]">{label}</p>
        <p className="mt-0.5 text-lg font-semibold text-[var(--ky-text)] tabular-nums">{value}</p>
        {hint && <p className="text-xs text-[var(--ky-text-secondary)]">{hint}</p>}
      </div>
    </>
  );
  const cls = cn(CARD, "flex items-center gap-3 p-4");
  return to ? (
    <Link to={to} className={cn(cls, "outline-none transition-colors hover:border-[var(--ky-border-strong)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export default function Storage() {
  const accountId = String(useAuthStore((s) => s.accountId) ?? "");
  const user = useAuthStore((s) => s.user);
  const accountPermissions = useAccountAccessStore((s) => s.permissions);
  const canEdit = hasPermission([...(accountPermissions ?? []), ...(user?.permissions ?? [])], PERMISSIONS.STORAGE.EDIT);
  const [data, setData] = useState<TStorageSummary | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (fresh = false) => {
      if (!accountId) return;
      if (fresh) setRefreshing(true);
      try {
        setData(await storageService.summary(accountId, fresh));
        setStatus("ready");
      } catch {
        setStatus((s) => (s === "ready" ? s : "error"));
      } finally {
        setRefreshing(false);
      }
    },
    [accountId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const groups = useMemo(() => {
    const map = new Map<string, TStorageModule[]>();
    for (const mod of data?.modules ?? []) map.set(mod.group, [...(map.get(mod.group) ?? []), mod]);
    return [...map.entries()];
  }, [data]);
  const largest = Math.max(1, ...(data?.modules ?? []).map((m) => m.approxBytes));
  const media = data?.media;

  return (
    <div className="w-full pb-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1 basis-80">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">Data</p>
          <h1 className="mt-1 text-xl font-semibold text-[var(--ky-text)]">Storage</h1>
          <p className="mt-1 max-w-3xl text-sm text-[var(--ky-text-secondary)]">
            What this workspace keeps, by module. Sizes are estimates. Plan limits are on{" "}
            <Link to={`${ROUTES.DASHBOARD}/settings/my-plan`} className="font-medium text-[var(--ky-primary-text)] underline-offset-4 hover:underline">
              My plan
            </Link>
            .
          </p>
        </div>
        {status === "ready" && (
          <div className="flex items-center gap-3">
            {data?.updatedAt && <span className="text-xs text-[var(--ky-text-secondary)]">Updated {timeAgo(data.updatedAt)}</span>}
            <KyraButton variant="secondary" size="sm" onClick={() => void load(true)} loading={refreshing} loadingText="Refreshing…">
              <RefreshCw className="size-4" aria-hidden /> Refresh
            </KyraButton>
          </div>
        )}
      </div>

      {status === "loading" ? (
        <div className="mt-6 grid gap-4 @container" aria-busy="true" aria-label="Loading storage">
          <div className="grid gap-4 sm:grid-cols-2 @4xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={cn(CARD, "h-[76px] animate-pulse")} />
            ))}
          </div>
          <div className={cn(CARD, "h-64 animate-pulse")} />
        </div>
      ) : status === "error" || !data ? (
        <div role="alert" className={cn(CARD, "mt-6 flex flex-col items-center px-6 py-12 text-center")}>
          <span className="grid size-11 place-items-center rounded-xl bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]">
            <TriangleAlert className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-semibold text-[var(--ky-text)]">Couldn't load storage</p>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Check your connection and try again.</p>
          <KyraButton variant="secondary" onClick={() => void load()} className="mt-5">
            Try again
          </KyraButton>
        </div>
      ) : (
        <>
          <div className="mt-6 @container">
            <div className="grid gap-4 @xl:grid-cols-2 @5xl:grid-cols-4">
              <Stat icon={Database} label="Records" value={number(data.totals.records)} hint={`${data.modules.filter((m) => m.count).length} modules in use`} />
              <Stat icon={HardDrive} label="Data size" value={formatBytes(data.totals.approxBytes)} hint="Approximate; records and settings" />
              <Stat icon={Image} label="Media files" value={formatBytes(media?.totals.bytes ?? 0)} hint={`${number(media?.totals.files ?? 0)} files`} />
              <Stat icon={Trash2} label="In the recycle bin" value={number(data.recycleBin)} hint="Open the recycle bin" to={`${ROUTES.DASHBOARD}/settings/recyclebin`} />
            </div>
          </div>

          {media && <MediaLibrary accountId={accountId} media={media} canEdit={canEdit} onChanged={() => void load(true)} />}

          <div className="mt-6 @container">
            <div className="grid gap-4 @4xl:grid-cols-2">
              {groups.map(([group, modules]) => {
                const Icon = GROUP_ICON[group] ?? Database;
                const records = modules.reduce((sum, m) => sum + m.count, 0);
                return (
                  <section key={group} aria-labelledby={`storage-${group}`} className={CARD}>
                    <div className="flex items-center justify-between gap-3 border-b border-[var(--ky-border)] px-4 py-3 sm:px-5">
                      <h2 id={`storage-${group}`} className="flex items-center gap-2 text-[15px] font-semibold text-[var(--ky-text)]">
                        <Icon className="size-[18px] text-[var(--ky-primary-text)]" aria-hidden /> {group}
                      </h2>
                      <span className="text-xs text-[var(--ky-text-secondary)] tabular-nums">{number(records)} records</span>
                    </div>
                    <ul className="divide-y divide-[var(--ky-border)]" aria-label={`${group} modules`}>
                      {modules.map((mod) => (
                        <li key={mod.key} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-1.5 px-4 py-3 sm:px-5">
                          <span className="truncate text-sm font-medium text-[var(--ky-text)]">{mod.label}</span>
                          <span className="text-sm text-[var(--ky-text)] tabular-nums">{number(mod.count)}</span>
                          <span className="w-16 text-right text-xs text-[var(--ky-text-secondary)] tabular-nums">{formatBytes(mod.approxBytes)}</span>
                          <span className="col-span-3 h-1.5 overflow-hidden rounded-full bg-[var(--ky-bg-surface-sunken)]" aria-hidden>
                            <span className="block h-full rounded-full bg-[var(--ky-primary)]" style={{ width: `${Math.max(mod.approxBytes ? 2 : 0, Math.round((mod.approxBytes / largest) * 100))}%` }} />
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
