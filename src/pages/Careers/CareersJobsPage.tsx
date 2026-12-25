import { AlertTriangle, BriefcaseBusiness, CalendarClock, ExternalLink, Inbox, MapPin, MoreHorizontal, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FaLinkedin } from "react-icons/fa";
import { Link, useParams } from "react-router-dom";

import { KyraButton, KyraCombobox, kyraButtonClass } from "@/components/kyra";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { CAREERS_PATHS } from "@/constants";
import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { alertManager } from "@/stores/alert.store";

import { timeAgo } from "../LeadCentre/list/lead-list.model";
import { careersApi, daysUntil, errorMessage, jobPageLink, jobState, linkedinReady, useCareersSettings, type TJob } from "./careers.api";
import { CARD, CareersGate, PageHeader, Pill } from "./careers-ui";
import { LinkedinPostDialog } from "./LinkedinPostDialog";

// Careers › Jobs: every opening, whether it's on the website, and how many people applied.

type TShow = "all" | "live" | "draft" | "closed";
const SHOW_LABELS: Record<TShow, string> = { all: "All", live: "On website", draft: "Drafts", closed: "Closed" };

const toast = new ToastMessageService();

export default function CareersJobsPage() {
  return (
    <CareersGate>
      <JobsList />
    </CareersGate>
  );
}

function JobsList() {
  const { accountId = "" } = useParams();
  const permissions = useAccountAccessStore((state) => state.permissions);
  const canEdit = hasPermission(permissions, PERMISSIONS.CAREERS.EDIT);

  const [jobs, setJobs] = useState<TJob[] | null>(null);
  const [general, setGeneral] = useState({ applications: 0, newApplications: 0 });
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState<TShow>("all");
  const [department, setDepartment] = useState("all");
  const [sharing, setSharing] = useState<TJob | null>(null);
  const settings = useCareersSettings(accountId);
  const canShare = canEdit && linkedinReady(settings);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await careersApi.jobs(accountId);
      setJobs(res?.docs ?? []);
      setGeneral(res?.general ?? { applications: 0, newApplications: 0 });
    } catch (err) {
      setError(errorMessage(err, "Jobs could not be loaded."));
    }
  }, [accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  const departments = useMemo(() => [...new Set((jobs ?? []).map((j) => j.department))].sort(), [jobs]);
  const counts = useMemo(() => {
    const list = jobs ?? [];
    return { all: list.length, live: list.filter((j) => j.live).length, draft: list.filter((j) => j.status === "draft").length, closed: list.filter((j) => j.status === "closed").length };
  }, [jobs]);
  const totals = useMemo(() => (jobs ?? []).reduce((acc, j) => ({ applications: acc.applications + j.applications, fresh: acc.fresh + j.newApplications }), { applications: general.applications, fresh: general.newApplications }), [jobs, general]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (jobs ?? []).filter(
      (job) =>
        (show === "all" || (show === "live" ? job.live : job.status === show)) &&
        (department === "all" || job.department === department) &&
        (!q || `${job.title} ${job.department} ${job.location}`.toLowerCase().includes(q)),
    );
  }, [jobs, search, show, department]);

  const setOpen = async (job: TJob, open: boolean) => {
    const status = open ? "open" : "closed";
    setJobs((list) => list?.map((j) => (j.id === job.id ? { ...j, status, live: open && (daysUntil(j.closesAt) ?? 1) > 0 } : j)) ?? null);
    try {
      const res = await careersApi.updateJob(accountId, job.id, { status });
      if (res?.doc) setJobs((list) => list?.map((j) => (j.id === job.id ? res.doc : j)) ?? null);
      toast.success(open ? `“${job.title}” is on the website` : `“${job.title}” is closed and off the website`);
    } catch (err) {
      setJobs((list) => list?.map((j) => (j.id === job.id ? job : j)) ?? null);
      toast.apiError(errorMessage(err, "Couldn't change the job."));
    }
  };

  const remove = (job: TJob) =>
    alertManager.show({
      type: "warning",
      title: "Delete this job?",
      message: `“${job.title}” will be removed from the website and from this list. ${job.applications ? `Its ${job.applications} application${job.applications > 1 ? "s stay" : " stays"} in Applications.` : ""} To only stop applications, close the job instead.`,
      confirmText: "Delete job",
      cancelText: "Cancel",
      onConfirm: async () => {
        const before = jobs;
        setJobs((list) => list?.filter((j) => j.id !== job.id) ?? null);
        try {
          await careersApi.deleteJob(accountId, job.id);
          toast.success("Job deleted");
        } catch (err) {
          setJobs(before);
          toast.apiError(errorMessage(err, "Couldn't delete the job."));
        }
      },
    });

  return (
    <div className="min-w-0 px-4 py-5 sm:px-6">
      <PageHeader
        crumb="Company / Careers"
        title="Jobs"
        description="Openings on the careers page of the website. Open a job to show it there; close it to stop applications."
        actions={
          canEdit && (
            <Link to={CAREERS_PATHS.newJob(accountId)} className={kyraButtonClass()}>
              <Plus className="size-4" /> New job
            </Link>
          )
        }
      />

      <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={BriefcaseBusiness} label="On the website" value={jobs ? counts.live : null} />
        <Stat icon={Pencil} label="Drafts" value={jobs ? counts.draft : null} />
        <Stat icon={Users} label="Applications" value={jobs ? totals.applications : null} to={CAREERS_PATHS.applications(accountId)} />
        <Stat icon={Inbox} label="New, not reviewed" value={jobs ? totals.fresh : null} to={`${CAREERS_PATHS.applications(accountId)}?stage=new`} highlight={totals.fresh > 0} />
      </dl>

      {error ? (
        <div role="alert" className={cn(CARD, "mt-6 flex flex-col items-center px-6 py-14 text-center")}>
          <span className="grid size-12 place-items-center rounded-full bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]">
            <AlertTriangle className="size-6" />
          </span>
          <p className="mt-3 text-base font-semibold text-[var(--ky-text)]">Jobs could not be loaded</p>
          <p className="mt-1 max-w-sm text-sm text-[var(--ky-text-secondary)]">{error}</p>
          <KyraButton variant="secondary" className="mt-4" onClick={() => void load()}>
            Try again
          </KyraButton>
        </div>
      ) : jobs && jobs.length === 0 ? (
        <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] px-6 py-16 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <BriefcaseBusiness className="size-6" />
          </span>
          <p className="mt-3 text-base font-semibold text-[var(--ky-text)]">No jobs yet</p>
          <p className="mt-1 max-w-sm text-sm text-[var(--ky-text-secondary)]">Add a job, open it, and it appears on the careers page with an application form.</p>
          {canEdit && (
            <Link to={CAREERS_PATHS.newJob(accountId)} className={kyraButtonClass({ className: "mt-4" })}>
              <Plus className="size-4" /> Add your first job
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <label className="relative min-w-0 flex-1 basis-60">
              <span className="sr-only">Search jobs</span>
              <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by title, team or location"
                className="h-10 w-full rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] pl-9 pr-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:border-[var(--ky-brand-500)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
              />
            </label>
            <div role="radiogroup" aria-label="Show" className="flex flex-wrap gap-1.5">
              {(Object.keys(SHOW_LABELS) as TShow[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={show === value}
                  onClick={() => setShow(value)}
                  className={cn(
                    "inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                    show === value
                      ? "border-[var(--ky-brand-500)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
                      : "border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                  )}
                >
                  {SHOW_LABELS[value]}
                  <span className="tabular-nums text-xs opacity-80">{jobs ? counts[value] : "…"}</span>
                </button>
              ))}
            </div>
            {departments.length > 1 && (
              <div className="w-full sm:w-52">
                <KyraCombobox
                  aria-label="Team"
                  value={department}
                  onValueChange={setDepartment}
                  options={[{ value: "all", label: "All teams" }, ...departments.map((d) => ({ value: d, label: d }))]}
                />
              </div>
            )}
          </div>

          <ul className="mt-4 grid gap-3" aria-busy={!jobs}>
            {!jobs
              ? Array.from({ length: 4 }, (_, i) => (
                  <li key={i} className={cn(CARD, "p-5")}>
                    <Skeleton className="h-5 w-56" />
                    <Skeleton className="mt-2 h-4 w-80" />
                  </li>
                ))
              : shown.map((job) => (
                  <JobRow
                    key={job.id}
                    job={job}
                    accountId={accountId}
                    canEdit={canEdit}
                    pageLink={jobPageLink(settings?.careersPageUrl, job.slug)}
                    onShare={canShare && job.status === "open" ? () => setSharing(job) : undefined}
                    onOpen={(open) => void setOpen(job, open)}
                    onDelete={() => remove(job)}
                  />
                ))}
          </ul>
          {jobs && !shown.length && (
            <p className="mt-10 text-center text-sm text-[var(--ky-text-secondary)]">
              No jobs match.{" "}
              <button type="button" className="font-semibold text-[var(--ky-primary-text)] hover:underline" onClick={() => { setSearch(""); setShow("all"); setDepartment("all"); }}>
                Show all jobs
              </button>
            </p>
          )}

          {jobs && (
            <Link to={CAREERS_PATHS.applications(accountId, "general")} className={cn(CARD, "mt-4 flex items-center justify-between gap-4 p-4 text-sm outline-none hover:border-[var(--ky-brand-300)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]")}>
              <span>
                <span className="font-semibold text-[var(--ky-text)]">General applications</span>
                <span className="block text-[var(--ky-text-secondary)]">People who sent a resume without picking a job (“Don't see the right role?”).</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {general.newApplications > 0 && <Pill tone="brand">{general.newApplications} new</Pill>}
                <span className="font-semibold tabular-nums text-[var(--ky-text)]">{general.applications}</span>
              </span>
            </Link>
          )}
        </>
      )}

      <LinkedinPostDialog
        accountId={accountId}
        job={sharing}
        onClose={() => setSharing(null)}
        onPosted={(post) => setJobs((list) => list?.map((j) => (j.id === sharing?.id ? { ...j, linkedinPost: post } : j)) ?? null)}
      />
    </div>
  );
}

function Stat({ icon: Icon, label, value, to, highlight }: { icon: typeof Users; label: string; value: number | null; to?: string; highlight?: boolean }) {
  const body = (
    <>
      <dt className="flex items-center gap-2 text-xs font-medium text-[var(--ky-text-secondary)]">
        <Icon className="size-4" aria-hidden /> {label}
      </dt>
      <dd className={cn("mt-1 text-2xl font-semibold tabular-nums", highlight ? "text-[var(--ky-primary-text)]" : "text-[var(--ky-text)]")}>{value === null ? <Skeleton className="h-7 w-10" /> : value.toLocaleString("en-IN")}</dd>
    </>
  );
  return to ? (
    <Link to={to} className={cn(CARD, "block p-4 outline-none transition-colors hover:border-[var(--ky-brand-300)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]")}>
      {body}
    </Link>
  ) : (
    <div className={cn(CARD, "p-4")}>{body}</div>
  );
}

type TRowProps = { job: TJob; accountId: string; canEdit: boolean; pageLink: string; onShare?: () => void; onOpen: (open: boolean) => void; onDelete: () => void };

function JobRow({ job, accountId, canEdit, pageLink, onShare, onOpen, onDelete }: TRowProps) {
  const state = jobState(job);
  const left = daysUntil(job.closesAt);
  return (
    <li className={cn(CARD, "flex flex-wrap items-center gap-x-6 gap-y-3 p-4 sm:p-5")}>
      <div className="min-w-0 flex-1 basis-72">
        <div className="flex flex-wrap items-center gap-2">
          <Link to={CAREERS_PATHS.job(accountId, job.id)} className="truncate text-base font-semibold text-[var(--ky-text)] outline-none hover:underline focus-visible:underline">
            {job.title}
          </Link>
          <Pill tone={state.tone}>{state.label}</Pill>
          {job.linkedinPost && (
            <a
              href={job.linkedinPost.url || undefined}
              target="_blank"
              rel="noopener noreferrer"
              title={`Posted on LinkedIn${job.linkedinPost.authorName ? ` as ${job.linkedinPost.authorName}` : ""}, ${new Date(job.linkedinPost.postedAt).toLocaleDateString()}`}
              className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
            >
              <Pill tone="info">
                <FaLinkedin className="size-3" aria-hidden /> On LinkedIn
              </Pill>
            </a>
          )}
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--ky-text-secondary)]">
          <span>{job.department}</span>
          <span>{job.type}</span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden /> {job.location}
          </span>
          {left !== null && job.status === "open" && (
            <span className={cn("inline-flex items-center gap-1", left <= 3 && "text-[var(--ky-warning)]")}>
              <CalendarClock className="size-3.5" aria-hidden /> {left > 0 ? `Closes in ${left} day${left > 1 ? "s" : ""}` : "Closing date passed"}
            </span>
          )}
          <span>Updated {timeAgo(job.updatedAt)}</span>
        </p>
      </div>

      <Link to={CAREERS_PATHS.applications(accountId, job.id)} className="flex items-center gap-2 rounded-lg px-2 py-1 text-sm outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]" aria-label={`${job.applications} applications for ${job.title}`}>
        <Users className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />
        <span className="font-semibold tabular-nums text-[var(--ky-text)]">{job.applications}</span>
        <span className="text-[var(--ky-text-secondary)]">applied</span>
        {job.newApplications > 0 && <Pill tone="brand">{job.newApplications} new</Pill>}
      </Link>

      <div className="ml-auto flex items-center gap-2">
        <label className="flex items-center gap-2 text-xs font-medium text-[var(--ky-text-secondary)]">
          <span>{job.status === "open" ? "Open" : "Closed"}</span>
          <Switch checked={job.status === "open"} disabled={!canEdit} onCheckedChange={onOpen} aria-label={`${job.title} takes applications`} className="data-[state=checked]:bg-[var(--ky-brand-solid)]" />
        </label>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <KyraButton variant="ghost" size="icon-sm" aria-label={`More for ${job.title}`}>
              <MoreHorizontal className="size-4" />
            </KyraButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem asChild className="gap-2">
              <Link to={CAREERS_PATHS.job(accountId, job.id)}>
                <Pencil className="size-4" /> {canEdit ? "Edit job" : "View job"}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="gap-2">
              <Link to={CAREERS_PATHS.applications(accountId, job.id)}>
                <Users className="size-4" /> See applications
              </Link>
            </DropdownMenuItem>
            {onShare && (
              <DropdownMenuItem className="gap-2" onSelect={onShare}>
                <FaLinkedin className="size-4" /> {job.linkedinPost ? "Post on LinkedIn again" : "Post on LinkedIn"}
              </DropdownMenuItem>
            )}
            {job.live && pageLink && (
              <DropdownMenuItem asChild className="gap-2">
                <a href={pageLink} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="size-4" /> View on website
                </a>
              </DropdownMenuItem>
            )}
            {canEdit && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="gap-2 text-[var(--ky-danger)] focus:text-[var(--ky-danger)]" onSelect={onDelete}>
                  <Trash2 className="size-4" /> Delete
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </li>
  );
}
