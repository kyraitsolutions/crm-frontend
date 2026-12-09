import { AlertTriangle, ArrowRight, Plug, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { BUTTON, confirmDisconnect, DANGER, IntegrationLogo, PRIMARY, StateBadge, useCanManage, useIntegrations } from "./integration-parts";
import { CATALOG, CATEGORIES, stateOf, type TCatalogItem, type TCategory, type TIntegrationState, type TOverview } from "./integrations.model";

// Settings › Integrations (Figma N9 "Integrations"): what is connected now, what is built in,
// and what is coming. Each card connects / disconnects; Manage opens the integration's page.

type TStatusFilter = "all" | "active" | "not_connected" | "coming_soon";
const STATUS_FILTERS: { value: TStatusFilter; label: string; match: (s: TIntegrationState) => boolean }[] = [
  { value: "all", label: "All", match: () => true },
  { value: "active", label: "In use", match: (s) => s === "connected" || s === "built_in" || s === "needs_attention" },
  { value: "not_connected", label: "Not connected", match: (s) => s === "not_connected" },
  { value: "coming_soon", label: "Coming soon", match: (s) => s === "coming_soon" },
];

export const managePath = (key: string) => `/dashboard/settings/integrations/${key}`;

export default function Integrations() {
  const { accountId, overview, error, loading, reload } = useIntegrations();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<TCategory | "all">("all");
  const [status, setStatus] = useState<TStatusFilter>("all");

  const states = useMemo(() => new Map(CATALOG.map((item) => [item.key, stateOf(item, overview)])), [overview]);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filter = STATUS_FILTERS.find((f) => f.value === status)!;
    return CATALOG.filter(
      (item) =>
        (category === "all" || item.category === category) &&
        filter.match(states.get(item.key)!) &&
        (!q || item.name.toLowerCase().includes(q) || item.summary.toLowerCase().includes(q) || item.category.toLowerCase().includes(q)),
    );
  }, [search, category, status, states]);

  const counts = useMemo(() => {
    const all = [...states.values()];
    return { connected: all.filter((s) => s === "connected" || s === "needs_attention").length, builtIn: all.filter((s) => s === "built_in").length, soon: all.filter((s) => s === "coming_soon").length };
  }, [states]);

  return (
    <div className="min-w-0">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--ky-primary-text)]">Settings / Integrations</p>
          <h1 className="mt-1 text-xl font-semibold leading-7 text-[var(--ky-text)]">Integrations</h1>
          <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Connect your channels and tools so messages and leads come into Kyra.</p>
        </div>
        {overview && (
          <p className="text-sm text-[var(--ky-text-secondary)]" aria-live="polite">
            <b className="text-[var(--ky-text)]">{counts.connected}</b> connected · <b className="text-[var(--ky-text)]">{counts.builtIn}</b> built in · {counts.soon} coming soon
          </p>
        )}
      </header>

      {error && (
        <div role="alert" className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-danger-bg)] px-4 py-3 text-sm text-[var(--ky-danger)]">
          <AlertTriangle className="size-4 shrink-0" />
          <span className="flex-1">Connection status could not be loaded. {error}</span>
          <button type="button" className={BUTTON} onClick={() => void reload()}>
            Try again
          </button>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-0 flex-1 basis-60">
            <span className="sr-only">Search integrations</span>
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search integrations"
              className="h-9 w-full rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] pl-9 pr-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:border-[var(--ky-brand-500)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
            />
          </label>
          <div role="radiogroup" aria-label="Status" className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((f) => (
              <Chip key={f.value} on={status === f.value} onClick={() => setStatus(f.value)}>
                {f.label}
              </Chip>
            ))}
          </div>
        </div>
        <div role="radiogroup" aria-label="Category" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(["all", ...CATEGORIES] as const).map((c) => (
            <Chip key={c} on={category === c} onClick={() => setCategory(c)} subtle>
              {c === "all" ? "All categories" : c}
            </Chip>
          ))}
        </div>
      </div>

      <ul className="mt-4 grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {shown.map((item) => (
          <IntegrationCard key={item.key} item={item} state={states.get(item.key)!} overview={overview} loading={loading && !overview} accountId={accountId} onChanged={() => void reload()} />
        ))}
      </ul>
      {!shown.length && (
        <div className="mt-8 flex flex-col items-center text-center">
          <span className="grid size-12 place-items-center rounded-full bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]">
            <Plug className="size-6" />
          </span>
          <p className="mt-3 text-sm font-semibold text-[var(--ky-text)]">No integrations match</p>
          <button
            type="button"
            className="mt-1 text-sm font-semibold text-[var(--ky-primary-text)] hover:underline"
            onClick={() => {
              setSearch("");
              setCategory("all");
              setStatus("all");
            }}
          >
            Show all
          </button>
        </div>
      )}
    </div>
  );
}

function Chip({ on, onClick, subtle, children }: { on: boolean; onClick: () => void; subtle?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 shrink-0 items-center rounded-lg border px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
        on
          ? "border-[var(--ky-brand-500)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
          : cn("border-[var(--ky-border)] text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]", subtle ? "bg-transparent" : "bg-[var(--ky-bg-surface)]"),
      )}
    >
      {children}
    </button>
  );
}

/** One line under the summary: what it is connected to. */
export function connectedTo(key: string, overview: TOverview | null) {
  const item = overview?.items[key as keyof TOverview["items"]];
  const d = item?.details;
  if (!item || !d) return null;
  switch (key) {
    case "whatsapp":
      return d.phone ? `${d.phone}${d.verifiedName ? ` · ${d.verifiedName}` : ""}` : null;
    case "facebook":
      return d.pages?.length ? `${d.pages.length} Page${d.pages.length > 1 ? "s" : ""}: ${d.pages.map((p: { name: string }) => p.name).join(", ")}` : null;
    case "instagram":
      return d.accounts?.length ? d.accounts.map((a: { username?: string; name?: string }) => (a.username ? `@${a.username}` : a.name)).join(", ") : null;
    case "website_chat":
      return `${d.live} of ${d.chatbots} chatbot${d.chatbots === 1 ? "" : "s"} live`;
    case "lead_forms":
      return `${d.live} of ${d.forms} form${d.forms === 1 ? "" : "s"} live`;
    case "webhooks":
      return d.tokens ? `${d.active} active token${d.active === 1 ? "" : "s"}` : null;
    default:
      return null;
  }
}

function IntegrationCard({ item, state, overview, loading, accountId, onChanged }: { item: TCatalogItem; state: TIntegrationState; overview: TOverview | null; loading: boolean; accountId: string; onChanged: () => void }) {
  const canManage = useCanManage(item);
  const data = overview?.items[item.key];
  const line = connectedTo(item.key, overview);
  const leads = data?.stats?.leads30d;
  const chats = data?.stats?.chats30d;
  const isOn = state === "connected" || state === "needs_attention";

  return (
    <li className="flex min-w-0 flex-col rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-5">
      <div className="flex items-start gap-3">
        <IntegrationLogo item={item} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <Link to={managePath(item.key)} className="truncate text-base font-semibold text-[var(--ky-text)] outline-none hover:underline focus-visible:underline">
              {item.name}
            </Link>
            {loading && !item.planned ? <Skeleton className="h-5 w-24 rounded-full" /> : <StateBadge state={state} />}
          </div>
          <p className="mt-0.5 text-xs text-[var(--ky-text-secondary)]">{item.category}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--ky-text-secondary)]">{item.summary}</p>
      {line && <p className="mt-2 truncate text-sm font-medium text-[var(--ky-text)]" title={line}>{line}</p>}
      {(leads !== undefined || chats !== undefined) && (isOn || state === "built_in") && (
        <p className="mt-1 text-xs text-[var(--ky-text-secondary)]">
          Last 30 days:{" "}
          {[chats !== undefined && `${chats.toLocaleString("en-IN")} chats`, leads !== undefined && `${leads.toLocaleString("en-IN")} leads`].filter(Boolean).join(" · ")}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        {item.planned ? (
          <>
            <button type="button" disabled className={BUTTON}>
              Coming soon
            </button>
            <Link to={managePath(item.key)} className={cn(BUTTON, "border-transparent text-[var(--ky-primary-text)]")}>
              What it will do <ArrowRight className="size-4" />
            </Link>
          </>
        ) : (
          <>
            {state === "not_connected" && item.setup && canManage && (
              <Link to={item.setup(accountId)} className={PRIMARY}>
                {item.key === "webhooks" ? "Create a token" : "Connect"}
              </Link>
            )}
            <Link to={managePath(item.key)} className={BUTTON}>
              Manage
            </Link>
            {isOn && item.disconnect && data?.integrationId && canManage && (
              <button type="button" className={cn(DANGER, "ml-auto")} onClick={() => confirmDisconnect(item, accountId, data.integrationId!, onChanged)}>
                Disconnect
              </button>
            )}
          </>
        )}
      </div>
    </li>
  );
}
