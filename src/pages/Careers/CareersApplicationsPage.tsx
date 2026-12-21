import { AlertTriangle, ChevronLeft, ChevronRight, Download, FileText, Search, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { KyraButton, KyraCombobox } from "@/components/kyra";
import { Skeleton } from "@/components/ui/skeleton";
import { CAREERS_PATHS } from "@/constants";
import { cn } from "@/lib/utils";
import { ToastMessageService } from "@/services";

import { timeAgo } from "../LeadCentre/list/lead-list.model";
import { careersApi, errorMessage, STAGE_LABELS, STAGES, type TApplicationList, type TJob, type TStage } from "./careers.api";
import { CARD, CareersGate, PageHeader, StagePill, Stars } from "./careers-ui";

// Careers › Applications: everyone who applied, filtered by job and stage.
// Filters live in the address (?job=&stage=&q=&page=) so a link or the back button keeps them.

const toast = new ToastMessageService();
const LIMIT = 25;

export default function CareersApplicationsPage() {
  return (
    <CareersGate>
      <ApplicationsList />
    </CareersGate>
  );
}

function ApplicationsList() {
  const { accountId = "" } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const jobId = params.get("job") ?? "";
  const stage = (STAGES as readonly string[]).includes(params.get("stage") ?? "") ? (params.get("stage") as TStage) : undefined;
  const q = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);

  const [jobs, setJobs] = useState<TJob[]>([]);
  const [list, setList] = useState<TApplicationList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState(q);
  const [exporting, setExporting] = useState(false);

  const setParam = useCallback(
    (patch: Record<string, string | undefined>) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          for (const [key, value] of Object.entries(patch)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          if (!("page" in patch)) next.delete("page");
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  useEffect(() => {
    careersApi
      .jobs(accountId)
      .then((res) => setJobs(res?.docs ?? []))
      .catch(() => undefined);
  }, [accountId]);

  // Search as you type, after a short pause.
  useEffect(() => {
    const timer = setTimeout(() => search.trim() !== q && setParam({ q: search.trim() || undefined }), 350);
    return () => clearTimeout(timer);
  }, [search, q, setParam]);

  const query = useMemo(() => ({ jobId: jobId || undefined, stage, q: q || undefined, page, limit: LIMIT }), [jobId, stage, q, page]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await careersApi.applications(accountId, query);
      setList(res ?? null);
    } catch (err) {
      setError(errorMessage(err, "Applications could not be loaded."));
    }
  }, [accountId, query]);

  useEffect(() => {
    setList(null);
    void load();
  }, [load]);

  const jobOptions = useMemo(
    () => [
      { value: "", label: "All jobs" },
      { value: "general", label: "General applications" },
      ...jobs.map((j) => ({ value: j.id, label: j.title, hint: j.status === "open" ? undefined : j.status === "draft" ? "Draft" : "Closed" })),
    ],
    [jobs],
  );
  const allCount = list ? Object.values(list.stages).reduce((a, b) => a + b, 0) : null;
  const pages = list ? Math.max(1, Math.ceil(list.total / LIMIT)) : 1;

  const download = async () => {
    setExporting(true);
    try {
      const res = await careersApi.exportApplications(accountId, { jobId: query.jobId, stage, q: query.q });
      const url = URL.createObjectURL(res);
      const a = document.createElement("a");
      a.href = url;
      a.download = `applications-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.apiError(errorMessage(err, "Couldn't download the list."));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-w-0 px-4 py-5 sm:px-6">
      <PageHeader
        crumb="Company / Careers"
        title="Applications"
        description="Everyone who applied on the website. Resumes are in the HR inbox, attached to each application email."
        actions={
          <KyraButton variant="secondary" onClick={() => void download()} loading={exporting} loadingText="Preparing…" disabled={!list?.total}>
            <Download className="size-4" /> Download list
          </KyraButton>
        }
      />

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-1 basis-60">
          <span className="sr-only">Search applications</span>
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email or phone"
            className="h-10 w-full rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] pl-9 pr-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:border-[var(--ky-brand-500)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
          />
        </label>
        <div className="w-full sm:w-72">
          <KyraCombobox aria-label="Job" value={jobId} onValueChange={(value) => setParam({ job: value || undefined })} options={jobOptions} searchPlaceholder="Search jobs…" />
        </div>
      </div>

      <div role="radiogroup" aria-label="Stage" className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
        {([undefined, ...STAGES] as (TStage | undefined)[]).map((value) => {
          const count = value ? list?.stages[value] : allCount;
          return (
            <button
              key={value ?? "all"}
              type="button"
              role="radio"
              aria-checked={stage === value}
              onClick={() => setParam({ stage: value })}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                stage === value
                  ? "border-[var(--ky-brand-500)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
                  : "border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
              )}
            >
              {value ? STAGE_LABELS[value] : "All"}
              <span className="tabular-nums text-xs opacity-80">{count ?? "…"}</span>
            </button>
          );
        })}
      </div>

      {error ? (
        <div role="alert" className={cn(CARD, "mt-5 flex flex-col items-center px-6 py-14 text-center")}>
          <span className="grid size-12 place-items-center rounded-full bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]">
            <AlertTriangle className="size-6" />
          </span>
          <p className="mt-3 text-base font-semibold text-[var(--ky-text)]">{error}</p>
          <KyraButton variant="secondary" className="mt-4" onClick={() => void load()}>
            Try again
          </KyraButton>
        </div>
      ) : list && list.total === 0 ? (
        <div className="mt-5 flex flex-col items-center rounded-2xl border border-dashed border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <Users className="size-6" />
          </span>
          <p className="mt-3 text-base font-semibold text-[var(--ky-text)]">{jobId || stage || q ? "No applications match" : "No applications yet"}</p>
          <p className="mt-1 max-w-sm text-sm text-[var(--ky-text-secondary)]">
            {jobId || stage || q ? "Try another job or stage, or clear the search." : "When someone applies on the careers page, they appear here and HR gets an email with their resume."}
          </p>
          {(jobId || stage || q) && (
            <KyraButton
              variant="secondary"
              className="mt-4"
              onClick={() => {
                setSearch("");
                setParams({}, { replace: true });
              }}
            >
              Show all applications
            </KyraButton>
          )}
        </div>
      ) : (
        <div className={cn(CARD, "mt-5 overflow-hidden")}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-[var(--ky-bg-surface-sunken)] text-xs font-semibold text-[var(--ky-text-secondary)]">
                <tr>
                  <th scope="col" className="px-4 py-3">Applicant</th>
                  <th scope="col" className="px-4 py-3">Job</th>
                  <th scope="col" className="px-4 py-3">Stage</th>
                  <th scope="col" className="px-4 py-3">Rating</th>
                  <th scope="col" className="px-4 py-3">Applied</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ky-border)]" aria-busy={!list}>
                {!list
                  ? Array.from({ length: 6 }, (_, i) => (
                      <tr key={i}>
                        {Array.from({ length: 5 }, (__, j) => (
                          <td key={j} className="px-4 py-4">
                            <Skeleton className="h-4 w-24" />
                          </td>
                        ))}
                      </tr>
                    ))
                  : list.docs.map((a) => (
                      <tr
                        key={a.id}
                        className="cursor-pointer transition-colors hover:bg-[var(--ky-bg-surface-sunken)]"
                        onClick={(e) => {
                          if (!(e.target as HTMLElement).closest("a")) navigate(CAREERS_PATHS.application(accountId, a.id));
                        }}
                      >
                        <td className="px-4 py-3">
                          <Link to={CAREERS_PATHS.application(accountId, a.id)} className="font-semibold text-[var(--ky-text)] outline-none hover:underline focus-visible:underline">
                            {a.name}
                          </Link>
                          <span className="block text-xs text-[var(--ky-text-secondary)]">{[a.email, a.currentLocation, a.experience].filter(Boolean).join(" · ")}</span>
                        </td>
                        <td className="px-4 py-3 text-[var(--ky-text)]">
                          {a.jobTitle}
                          {a.resume.fileName && (
                            <span className="mt-0.5 flex items-center gap-1 text-xs text-[var(--ky-text-secondary)]" title={`Emailed to ${a.resume.emailedTo.join(", ")}`}>
                              <FileText className="size-3.5" aria-hidden /> Resume emailed
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <StagePill stage={a.stage} />
                        </td>
                        <td className="px-4 py-3">
                          <Stars value={a.rating} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[var(--ky-text-secondary)]">{timeAgo(a.createdAt)}</td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          {list && list.total > LIMIT && (
            <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t border-[var(--ky-border)] px-4 py-3 text-sm text-[var(--ky-text-secondary)]">
              <span>
                {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, list.total)} of {list.total.toLocaleString("en-IN")}
              </span>
              <span className="flex gap-2">
                <KyraButton variant="secondary" size="sm" disabled={page <= 1} onClick={() => setParam({ page: String(page - 1) })}>
                  <ChevronLeft className="size-4" /> Previous
                </KyraButton>
                <KyraButton variant="secondary" size="sm" disabled={page >= pages} onClick={() => setParam({ page: String(page + 1) })}>
                  Next <ChevronRight className="size-4" />
                </KyraButton>
              </span>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
