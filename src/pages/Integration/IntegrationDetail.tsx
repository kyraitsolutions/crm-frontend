import { AlertTriangle, ArrowLeft, Check, Clock3, ExternalLink, Settings2 } from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { timeAgo } from "../LeadCentre/list/lead-list.model";
import { BUTTON, confirmDisconnect, DANGER, IntegrationLogo, PRIMARY, StateBadge, useCanManage, useIntegrations } from "./integration-parts";
import { catalogItem, stateOf, type TCatalogItem, type TOverview } from "./integrations.model";

// Settings › Integrations › one integration: its status, what it is connected to, what it
// brought in over 30 days, and connect / set up / disconnect.

const CARD = "rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-5";

type TRow = { label: string; value: React.ReactNode };

const QUALITY: Record<string, { label: string; className: string }> = {
  GREEN: { label: "High", className: "text-[var(--ky-success)]" },
  YELLOW: { label: "Medium", className: "text-[var(--ky-warning)]" },
  RED: { label: "Low: sending may be limited", className: "text-[var(--ky-danger)]" },
};

/** The records shown for a connected integration (never tokens or secrets). */
function detailRows(key: string, overview: TOverview | null): TRow[] {
  const item = overview?.items[key as keyof TOverview["items"]];
  const d = item?.details;
  const rows: TRow[] = [];
  if (item?.connectedAt) rows.push({ label: "Connected", value: new Date(item.connectedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) });
  if (!d) return rows;
  switch (key) {
    case "whatsapp": {
      const q = d.qualityRating ? QUALITY[d.qualityRating] : null;
      rows.push(
        { label: "Phone number", value: d.phone || "—" },
        { label: "Display name", value: d.verifiedName || "—" },
        { label: "Quality rating", value: q ? <span className={q.className}>{q.label}</span> : "Not rated yet" },
        { label: "Messaging limit", value: d.messagingLimit ? String(d.messagingLimit).replace(/^TIER_/, "").replace(/_/g, " ") + " customers / day" : "—" },
        { label: "Business", value: d.business || "—" },
        { label: "WhatsApp account", value: d.waba || "—" },
      );
      break;
    }
    case "facebook":
      rows.push({
        label: d.pages?.length === 1 ? "Page" : "Pages",
        value: d.pages?.length ? (
          <ul className="space-y-1">
            {d.pages.map((p: { id: string; name: string; webhookSubscribed: boolean; active: boolean }) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2">
                {p.name}
                {p.active && <span className="rounded bg-[var(--ky-primary-subtle)] px-1.5 text-xs text-[var(--ky-primary-text)]">Active</span>}
                {!p.webhookSubscribed && <span className="text-xs text-[var(--ky-warning)]">Not receiving leads: open setup to subscribe</span>}
              </li>
            ))}
          </ul>
        ) : (
          "No Pages"
        ),
      });
      break;
    case "instagram":
      rows.push({
        label: "Accounts",
        value: (d.accounts ?? []).map((a: { id: string; username?: string; name?: string; pageName?: string }) => (
          <span key={a.id} className="block">
            {a.username ? `@${a.username}` : a.name} <span className="text-[var(--ky-text-secondary)]">via {a.pageName}</span>
          </span>
        )),
      });
      break;
    case "website_chat":
      rows.push({ label: "Chatbots", value: `${d.live} live of ${d.chatbots}` });
      break;
    case "lead_forms":
      rows.push({ label: "Forms", value: `${d.live} live of ${d.forms}` });
      break;
    case "webhooks":
      rows.push({ label: "Tokens", value: `${d.active} active of ${d.tokens}` }, { label: "Last used", value: d.lastUsedAt ? timeAgo(d.lastUsedAt) : "Never" });
      break;
    case "email":
      rows.push({ label: "Sender", value: "Kyra's verified address (Amazon SES)" }, { label: "Your own domain", value: "Coming soon" });
      break;
  }
  return rows;
}

export default function IntegrationDetail() {
  const { integrationKey = "" } = useParams();
  const item = catalogItem(integrationKey);
  if (!item) return <Navigate to="/dashboard/settings/integrations" replace />;
  return <Detail item={item} />;
}

function Detail({ item }: { item: TCatalogItem }) {
  const { accountId, overview, error, loading, reload } = useIntegrations();
  const canManage = useCanManage(item);
  const state = stateOf(item, overview);
  const data = overview?.items[item.key];
  const rows = detailRows(item.key, overview);
  const isOn = state === "connected" || state === "needs_attention";
  const stats = data?.stats ?? {};

  return (
    <div className="min-w-0">
      <Link to="/dashboard/settings/integrations" className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-[var(--ky-primary-text)] hover:underline">
        <ArrowLeft className="size-3" /> Integrations
      </Link>

      <header className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <IntegrationLogo item={item} size="lg" />
          <div className="min-w-0">
            <h1 className="text-xl font-semibold leading-7 text-[var(--ky-text)]">{item.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[var(--ky-text-secondary)]">
              {loading && !item.planned ? <Skeleton className="h-5 w-24 rounded-full" /> : <StateBadge state={state} />}
              <span>{item.category}</span>
            </div>
          </div>
        </div>
        {!item.planned && (
          <div className="flex flex-wrap items-center gap-2">
            {item.setup && (
              <Link to={item.setup(accountId)} className={state === "not_connected" && canManage ? PRIMARY : BUTTON}>
                {state === "not_connected" ? (
                  item.key === "webhooks" ? "Create a token" : "Connect"
                ) : (
                  <>
                    <Settings2 className="size-4" /> Open setup
                  </>
                )}
              </Link>
            )}
            {isOn && item.disconnect && data?.integrationId && canManage && (
              <button type="button" className={DANGER} onClick={() => confirmDisconnect(item, accountId, data.integrationId!, () => void reload())}>
                Disconnect
              </button>
            )}
          </div>
        )}
      </header>

      {error && !item.planned && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-[var(--ky-danger-bg)] px-4 py-3 text-sm text-[var(--ky-danger)]">
          <AlertTriangle className="size-4" />
          <span className="flex-1">{error}</span>
          <button type="button" className={BUTTON} onClick={() => void reload()}>
            Try again
          </button>
        </div>
      )}

      {state === "needs_attention" && (
        <p role="status" className="mt-4 flex items-start gap-2 rounded-xl bg-[var(--ky-warning-bg)] px-4 py-3 text-sm text-[var(--ky-text)]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[var(--ky-warning)]" />
          {item.key === "whatsapp" ? "Meta rates this number's quality as low. Send fewer templates to people who didn't ask for them, or Meta may limit sending." : "No connected Page is receiving lead ads yet. Open setup and subscribe a Page to leads."}
        </p>
      )}

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-4">
          {item.planned ? (
            <section className={CARD} aria-label="Coming soon">
              <p className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ky-info)]">
                <Clock3 className="size-4" /> Coming soon
              </p>
              <p className="mt-2 text-sm text-[var(--ky-text-secondary)]">{item.summary} We'll switch it on here once it's ready; nothing to set up yet.</p>
            </section>
          ) : (
            <section className={CARD} aria-label="Connection">
              <h2 className="text-sm font-semibold text-[var(--ky-text)]">{state === "built_in" ? "In your workspace" : "Connection"}</h2>
              {loading && !overview ? (
                <div className="mt-3 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              ) : rows.length ? (
                <dl className="mt-3 divide-y divide-[var(--ky-border)] text-sm">
                  {rows.map((row) => (
                    <div key={row.label} className="grid gap-1 py-2.5 sm:grid-cols-[160px_minmax(0,1fr)]">
                      <dt className="text-[var(--ky-text-secondary)]">{row.label}</dt>
                      <dd className="min-w-0 break-words font-medium text-[var(--ky-text)]">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-2 text-sm text-[var(--ky-text-secondary)]">Not connected yet. {canManage ? "Use Connect to set it up." : "Ask an admin to connect it."}</p>
              )}
            </section>
          )}

          <section className={CARD} aria-label={item.planned ? "What it will do" : "What it does"}>
            <h2 className="text-sm font-semibold text-[var(--ky-text)]">{item.planned ? "What it will do" : "What it does"}</h2>
            <ul className="mt-3 space-y-2">
              {item.about.map((line) => (
                <li key={line} className="flex gap-2 text-sm text-[var(--ky-text-secondary)]">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-[var(--ky-primary-text)]" />
                  {line}
                </li>
              ))}
            </ul>
            {item.docs && (
              <a href={item.docs} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[var(--ky-primary-text)] hover:underline">
                Provider documentation <ExternalLink className="size-3.5" />
              </a>
            )}
          </section>
        </div>

        {!item.planned && (
          <section className={CARD} aria-label="Last 30 days">
            <h2 className="text-sm font-semibold text-[var(--ky-text)]">Last 30 days</h2>
            <dl className="mt-3 grid grid-cols-2 gap-3">
              {stats.chats30d !== undefined && <Stat label="New chats" value={stats.chats30d} loading={loading && !overview} />}
              {stats.leads30d !== undefined && <Stat label="New leads" value={stats.leads30d} loading={loading && !overview} />}
            </dl>
            {stats.chats30d === undefined && stats.leads30d === undefined && <p className="mt-2 text-sm text-[var(--ky-text-secondary)]">{loading ? "Loading…" : "Nothing to count here."}</p>}
            {stats.leads30d !== undefined && stats.leads30d > 0 && (
              <Link to={`/dashboard/account/${accountId}/leads`} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[var(--ky-primary-text)] hover:underline">
                Open Leads Centre
              </Link>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, loading }: { label: string; value: number; loading: boolean }) {
  return (
    <div className={cn("rounded-xl bg-[var(--ky-bg-surface-sunken)] p-3")}>
      <dt className="text-xs text-[var(--ky-text-secondary)]">{label}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums text-[var(--ky-text)]">{loading ? <Skeleton className="h-6 w-10" /> : value.toLocaleString("en-IN")}</dd>
    </div>
  );
}
