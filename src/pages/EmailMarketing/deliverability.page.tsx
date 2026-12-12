import { ArrowLeft, Check, CircleAlert, CircleCheck, CircleDashed, Clock, Copy, Globe, RefreshCw, Search, ShieldCheck, Wrench } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import { KyraButton } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { FEATURE } from "@/constants/subscription.constant";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import type { ApiError } from "@/types";

import { emailPaths } from "./email-paths";
import { emailPlusApi, type TDeliverability, type TDnsRecord } from "./services/email-plus.api";
import { CARD, CARD_TITLE, EmailPage, ErrorBanner, INPUT, MUTED, PageHeader, Pill, Skeleton } from "./ui/email-ui";

const RECORD_STATUS: Record<TDnsRecord["status"], { label: string; tone: "success" | "warning" | "danger" | "neutral"; icon: typeof Check }> = {
  verified: { label: "Verified", tone: "success", icon: CircleCheck },
  pending: { label: "Waiting for DNS", tone: "warning", icon: Clock },
  failed: { label: "Wrong value", tone: "danger", icon: CircleAlert },
  missing: { label: "Not added", tone: "neutral", icon: CircleDashed },
};
const DOMAIN_RE = /^(?!-)[a-z0-9-]+(\.[a-z0-9-]+)+$/i;

/** Sender domain health: Amazon SES verification, DKIM, SPF and DMARC with copyable records. */
export default function DeliverabilityPage() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const permissions = useAccountAccessStore((s) => s.permissions) ?? [];
  const canSetUp = hasPermission(permissions, PERMISSIONS.EMAIL_MARKETING.UPDATE);
  const paths = emailPaths(accountId);
  const [params, setParams] = useSearchParams();
  const [domainInput, setDomainInput] = useState(params.get("domain") ?? "");
  const [data, setData] = useState<TDeliverability | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [settingUp, setSettingUp] = useState(false);

  const domain = params.get("domain") ?? "";
  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      const d = (await emailPlusApi.deliverability(accountId, domain || undefined)).data.doc;
      setData(d);
      if (!domainInput) setDomainInput(d.domain);
      setState("ready");
    } catch {
      setState("error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, domain]);
  useEffect(() => {
    void load();
  }, [load]);

  const lookUp = () => {
    const d = domainInput.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^.*@/, "");
    if (!DOMAIN_RE.test(d)) return enqueueSnackbar("Enter a domain like yourcompany.com", { variant: "error" });
    setDomainInput(d);
    setParams(d ? { domain: d } : {}, { replace: true });
  };

  const setUp = async () => {
    if (!data) return;
    setSettingUp(true);
    try {
      setData((await emailPlusApi.setUpDomain(accountId, data.domain)).data.doc);
      enqueueSnackbar("Records created. Add them at your domain provider, then check again.", { variant: "success" });
    } catch (e) {
      enqueueSnackbar((e as ApiError)?.message || "Couldn't set up the domain.", { variant: "error" });
    } finally {
      setSettingUp(false);
    }
  };

  const verified = data?.records.filter((r) => r.status === "verified").length ?? 0;

  return (
    <FeatureGate feature={FEATURE.EMAIL_MARKETING}>
      <EmailPage>
        <PageHeader
          title="Deliverability"
          icon={ShieldCheck}
          description="Prove your emails really come from you, so they land in the inbox instead of spam."
          back={
            <Link to={paths.overview} className={cn("mb-3 inline-flex items-center gap-1.5 text-xs font-medium hover:text-[var(--ky-text)]", MUTED)}>
              <ArrowLeft className="size-3.5" aria-hidden /> Overview
            </Link>
          }
          actions={
            <KyraButton variant="secondary" onClick={() => void load()} loading={state === "loading" && !!data} loadingText="Checking…">
              <RefreshCw aria-hidden /> Check again
            </KyraButton>
          }
        />

        <form
          className="mt-6 flex max-w-xl flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            lookUp();
          }}
        >
          <label className="relative flex-1">
            <span className="sr-only">Sending domain</span>
            <Globe className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
            <input value={domainInput} onChange={(e) => setDomainInput(e.target.value)} placeholder="yourcompany.com" className={cn(INPUT, "pl-9")} />
          </label>
          <KyraButton type="submit" variant="secondary">
            <Search aria-hidden /> Look up
          </KyraButton>
        </form>

        {state === "error" && (
          <div className="mt-4">
            <ErrorBanner text="Couldn't check the domain." onRetry={load} />
          </div>
        )}

        {!data ? (
          state === "loading" && (
            <div className="mt-6 space-y-4">
              <Skeleton className="h-28" />
              <Skeleton className="h-64" />
            </div>
          )
        ) : (
          <div className="mt-6 space-y-6">
            <section className={cn(CARD, "flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6")}>
              <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl", data.ready ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]" : "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]")}>
                {data.ready ? <ShieldCheck className="size-6" aria-hidden /> : <CircleAlert className="size-6" aria-hidden />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold text-[var(--ky-text)]">{data.ready ? `${data.domain} is ready to send` : `${data.domain} needs a few DNS records`}</p>
                <p className={cn("mt-0.5 text-sm", MUTED)}>
                  {verified} of {data.records.length} records verified · Amazon SES ({data.region || "default region"}): {data.ses.verification.toLowerCase()}
                  {data.ses.error && ` · ${data.ses.error}`}
                </p>
              </div>
              {!data.ses.setUp && canSetUp && (
                <KyraButton onClick={() => void setUp()} loading={settingUp} loadingText="Setting up…">
                  <Wrench aria-hidden /> Set up this domain
                </KyraButton>
              )}
            </section>

            <section className={cn(CARD, "overflow-hidden")} aria-labelledby="dl-records">
              <div className="p-5 pb-3 sm:px-6">
                <h2 id="dl-records" className={CARD_TITLE}>
                  DNS records
                </h2>
                <p className={cn("mt-1 text-sm", MUTED)}>
                  Add these where you bought the domain (GoDaddy, Hostinger, Cloudflare, Google Domains…). Changes can take up to 48 hours, usually minutes.
                </p>
              </div>
              <ul className="divide-y divide-[var(--ky-border)] border-t border-[var(--ky-border)]">
                {data.records.map((r, i) => {
                  const s = RECORD_STATUS[r.status];
                  return (
                    <li key={`${r.type}-${r.name}-${i}`} className="space-y-3 p-5 sm:px-6">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-[var(--ky-bg-surface-sunken)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--ky-text)]">{r.type}</span>
                        <span className="text-sm font-semibold text-[var(--ky-text)]">{r.purpose}</span>
                        <Pill tone={s.tone} icon={s.icon} className="ml-auto">
                          {s.label}
                        </Pill>
                      </div>
                      <p className={cn("text-sm", MUTED)}>{r.help}</p>
                      <div className="grid gap-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                        <CopyField label="Name / Host" value={r.name} />
                        <CopyField label="Value" value={r.value} />
                      </div>
                      {r.found && r.status !== "verified" && (
                        <p className="break-all text-xs text-[var(--ky-warning)]">
                          Found now: <span className="font-mono">{r.found}</span>
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className={cn(CARD, "grid gap-4 p-5 sm:p-6 md:grid-cols-3")}>
              {[
                ["SPF", "Lists the servers allowed to send for your domain. Amazon SES must be on it."],
                ["DKIM", "A signature on every email that proves it wasn't changed on the way."],
                ["DMARC", "Tells Gmail and Outlook what to do with emails that fail SPF or DKIM. Gmail and Yahoo require it for bulk senders."],
              ].map(([t, d]) => (
                <div key={t}>
                  <p className="text-sm font-semibold text-[var(--ky-text)]">{t}</p>
                  <p className={cn("mt-1 text-sm", MUTED)}>{d}</p>
                </div>
              ))}
            </section>
          </div>
        )}
      </EmailPage>
    </FeatureGate>
  );
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="min-w-0">
      <p className={cn("mb-1 text-xs", MUTED)}>{label}</p>
      <div className="flex items-center gap-1 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] pl-3">
        <code className="min-w-0 flex-1 truncate py-2 text-xs text-[var(--ky-text)]" title={value}>
          {value}
        </code>
        <KyraButton
          variant="ghost"
          size="icon-sm"
          aria-label={copied ? `${label} copied` : `Copy ${label.toLowerCase()}`}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            } catch {
              enqueueSnackbar("Couldn't copy. Select the text and copy it.", { variant: "error" });
            }
          }}
        >
          {copied ? <Check className="text-[var(--ky-success)]" aria-hidden /> : <Copy aria-hidden />}
        </KyraButton>
      </div>
    </div>
  );
}
