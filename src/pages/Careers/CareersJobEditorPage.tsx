import { ArrowLeft, ExternalLink, Globe, Users } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { FaLinkedin } from "react-icons/fa";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { KyraButton, KyraDateTimeField, KyraFieldLabel, KyraRadioGroup, KyraSelectField, kyraButtonClass } from "@/components/kyra";
import { Skeleton } from "@/components/ui/skeleton";
import { CAREERS_PATHS } from "@/constants";
import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { careersApi, EMPTY_JOB, errorMessage, JOB_TYPES, jobPageLink, jobState, LIST_FIELDS, linkedinReady, useCareersSettings, type TJob, type TJobInput, type TJobStatus } from "./careers.api";
import { CARD, CareersGate, HINT, INPUT, ListEditor, PageHeader, Pill } from "./careers-ui";
import { LinkedinPostDialog } from "./LinkedinPostDialog";

// Careers › New job / Edit job. What's typed here is exactly what the website's job page shows.

const toast = new ToastMessageService();

const DEPARTMENTS = ["Engineering", "Design", "Marketing", "Sales", "Customer Success", "Human Resources", "Analytics", "Operations", "Finance"];

const STATUS_HELP: Record<TJobStatus, string> = {
  draft: "Only your team sees it. Nothing changes on the website.",
  open: "Shown on the careers page with an application form.",
  closed: "Taken off the website. People can't apply; applications so far stay.",
};

type TErrors = Partial<Record<"title" | "department" | "location", string>>;

/** The form's own checks; the server checks the same and more. */
export function validateJob(job: TJobInput): TErrors {
  const errors: TErrors = {};
  if (job.title.trim().length < 2) errors.title = "Enter the job title.";
  if (!job.department.trim()) errors.department = "Choose or type the team.";
  if (!job.location.trim()) errors.location = "Enter where the job is, like Remote or Noida.";
  return errors;
}

/** What gets saved: trimmed, empty lines dropped. */
export function cleanJob(job: TJobInput): TJobInput {
  const out = { ...job, title: job.title.trim(), department: job.department.trim(), location: job.location.trim(), experience: job.experience.trim(), salary: job.salary.trim(), overview: job.overview.trim() };
  for (const { key } of LIST_FIELDS) out[key] = job[key].map((s) => s.trim()).filter(Boolean);
  return out;
}

export default function CareersJobEditorPage() {
  return (
    <CareersGate>
      <JobEditor />
    </CareersGate>
  );
}

function JobEditor() {
  const { accountId = "", jobId } = useParams();
  const navigate = useNavigate();
  const permissions = useAccountAccessStore((state) => state.permissions);
  const canEdit = hasPermission(permissions, PERMISSIONS.CAREERS.EDIT);
  const isNew = !jobId;

  const [saved, setSaved] = useState<TJob | null>(null);
  const [job, setJob] = useState<TJobInput>(EMPTY_JOB);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<TErrors>({});
  const [saving, setSaving] = useState(false);
  const [departments, setDepartments] = useState<string[]>(DEPARTMENTS);
  const location = useLocation();
  const settings = useCareersSettings(accountId);
  const canShare = canEdit && linkedinReady(settings);
  /** The LinkedIn dialog: offer = asked right after publishing. */
  const [sharing, setSharing] = useState<{ offer: boolean } | null>(null);
  const offerAfterCreate = (location.state as { offerLinkedin?: boolean } | null)?.offerLinkedin === true;

  // Just published from "New job": offer LinkedIn once the job and the connection are known.
  useEffect(() => {
    if (!offerAfterCreate || !saved || settings === undefined) return;
    navigate(location.pathname, { replace: true, state: null });
    if (saved.status === "open" && canShare) setSharing({ offer: true });
  }, [offerAfterCreate, saved, settings, canShare, navigate, location.pathname]);

  useEffect(() => {
    let alive = true;
    // Teams already used on other jobs come first in the list.
    careersApi
      .jobs(accountId)
      .then((res) => alive && setDepartments([...new Set([...(res?.docs ?? []).map((j) => j.department), ...DEPARTMENTS])]))
      .catch(() => undefined);
    if (jobId) {
      careersApi
        .job(accountId, jobId)
        .then((res) => {
          if (!alive || !res?.doc) return;
          setSaved(res.doc);
          setJob(pick(res.doc));
        })
        .catch((err) => alive && setLoadError(errorMessage(err, "This job could not be loaded.")));
    }
    return () => {
      alive = false;
    };
  }, [accountId, jobId]);

  const update = (patch: Partial<TJobInput>) => {
    setJob((current) => ({ ...current, ...patch }));
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key as keyof TErrors];
      return next;
    });
  };

  const dirty = useMemo(() => !saved || JSON.stringify(cleanJob(job)) !== JSON.stringify(cleanJob(pick(saved))), [job, saved]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!canEdit) return;
    const found = validateJob(job);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`job-${first}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      const body = cleanJob(job);
      if (isNew) {
        const res = await careersApi.createJob(accountId, body);
        toast.success(body.status === "open" ? "Job is live on the website" : "Job saved");
        navigate(res?.doc ? CAREERS_PATHS.job(accountId, res.doc.id) : CAREERS_PATHS.jobs(accountId), { replace: true, state: { offerLinkedin: body.status === "open" } });
      } else {
        const res = await careersApi.updateJob(accountId, jobId, body);
        const wasOpen = saved?.status === "open";
        if (res?.doc) {
          setSaved(res.doc);
          setJob(pick(res.doc));
        }
        toast.success(!wasOpen && res?.doc?.status === "open" ? "Job is live on the website" : "Job saved");
        if (!wasOpen && res?.doc?.status === "open" && canShare && !res.doc.linkedinPost) setSharing({ offer: true });
      }
    } catch (err) {
      toast.apiError(errorMessage(err, "Couldn't save the job."));
    } finally {
      setSaving(false);
    }
  };

  if (loadError) {
    return (
      <div className="px-4 py-5 sm:px-6">
        <div className={cn(CARD, "flex flex-col items-center px-6 py-14 text-center")}>
          <p className="text-base font-semibold text-[var(--ky-text)]">{loadError}</p>
          <Link to={CAREERS_PATHS.jobs(accountId)} className={kyraButtonClass({ variant: "secondary", className: "mt-4" })}>
            Back to jobs
          </Link>
        </div>
      </div>
    );
  }
  if (!isNew && !saved) {
    return (
      <div className="px-4 py-5 sm:px-6" aria-busy>
        <Skeleton className="h-6 w-60" />
        <Skeleton className="mt-6 h-96 w-full rounded-2xl" />
      </div>
    );
  }

  const state = saved ? jobState(saved) : null;
  const readOnly = !canEdit;

  return (
    <form className="min-w-0 px-4 py-5 sm:px-6" onSubmit={save} noValidate>
      <Link to={CAREERS_PATHS.jobs(accountId)} className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ky-text-secondary)] outline-none hover:text-[var(--ky-text)] focus-visible:underline">
        <ArrowLeft className="size-4" /> Jobs
      </Link>
      <div className="mt-2">
        <PageHeader
          crumb="Company / Careers"
          title={isNew ? "New job" : saved!.title}
          description={isNew ? "Fill in the job and choose Open to put it on the careers page." : undefined}
          actions={
            <>
              {state && <Pill tone={state.tone}>{state.label}</Pill>}
              {canEdit && (
                <KyraButton type="submit" loading={saving} loadingText="Saving…" disabled={!dirty && !isNew}>
                  {isNew ? (job.status === "open" ? "Publish job" : "Save job") : "Save changes"}
                </KyraButton>
              )}
            </>
          }
        />
      </div>

      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-5">
          <section aria-labelledby="job-basics" className={cn(CARD, "p-5 sm:p-6")}>
            <h2 id="job-basics" className="text-base font-semibold text-[var(--ky-text)]">
              Job details
            </h2>
            <fieldset disabled={readOnly} className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field id="job-title" label="Job title" required error={errors.title} className="sm:col-span-2">
                <input id="job-title" className={INPUT} value={job.title} maxLength={120} placeholder="Frontend Developer" aria-invalid={!!errors.title} onChange={(e) => update({ title: e.target.value })} />
              </Field>
              <KyraSelectField
                id="job-department"
                label="Team"
                requirement="required"
                value={job.department}
                onValueChange={(department) => update({ department })}
                options={departments.map((d) => ({ value: d, label: d }))}
                placeholder="Choose or type a team"
                allowCustom
                error={errors.department}
                disabled={readOnly}
              />
              <KyraSelectField id="job-type" label="Job type" value={job.type} onValueChange={(type) => update({ type: type as TJobInput["type"] })} options={JOB_TYPES.map((t) => ({ value: t, label: t }))} disabled={readOnly} />
              <Field id="job-location" label="Location" required error={errors.location}>
                <input id="job-location" className={INPUT} value={job.location} maxLength={120} placeholder="Remote, or Noida (on-site)" aria-invalid={!!errors.location} onChange={(e) => update({ location: e.target.value })} />
              </Field>
              <Field id="job-experience" label="Experience">
                <input id="job-experience" className={INPUT} value={job.experience} maxLength={60} placeholder="2–4 years" onChange={(e) => update({ experience: e.target.value })} />
              </Field>
              <Field id="job-salary" label="Salary" hint="Optional. Shown on the website when filled in.">
                <input id="job-salary" className={INPUT} value={job.salary} maxLength={60} placeholder="₹6–9 LPA" onChange={(e) => update({ salary: e.target.value })} />
              </Field>
            </fieldset>
          </section>

          <section aria-labelledby="job-about" className={cn(CARD, "p-5 sm:p-6")}>
            <h2 id="job-about" className="text-base font-semibold text-[var(--ky-text)]">
              About the role
            </h2>
            <fieldset disabled={readOnly} className="mt-4">
              <Field id="job-overview" label="Overview" hint="Two or three sentences: what the role is and why it matters.">
                <textarea id="job-overview" rows={4} className={cn(INPUT, "h-auto py-2 leading-6")} value={job.overview} maxLength={3000} onChange={(e) => update({ overview: e.target.value })} />
              </Field>
              <div className="mt-6 grid gap-6 lg:grid-cols-2">
                {LIST_FIELDS.map((field) => (
                  <ListEditor key={field.key} id={`job-${field.key}`} label={field.label} placeholder={field.placeholder} value={job[field.key]} onChange={(value) => update({ [field.key]: value } as Partial<TJobInput>)} />
                ))}
              </div>
              <p className={cn(HINT, "mt-4")}>Press Enter for a new line. Empty lines are left out.</p>
            </fieldset>
          </section>
        </div>

        <aside className="grid gap-5 xl:sticky xl:top-4">
          <section aria-labelledby="job-publish" className={cn(CARD, "p-5")}>
            <h2 id="job-publish" className="text-base font-semibold text-[var(--ky-text)]">
              On the website
            </h2>
            <fieldset disabled={readOnly} className="mt-3">
              <KyraRadioGroup<TJobStatus>
                label="Status"
                value={job.status}
                onValueChange={(status) => update({ status })}
                options={[
                  { value: "draft", label: "Draft" },
                  { value: "open", label: "Open" },
                  { value: "closed", label: "Closed" },
                ]}
              />
              <p className={HINT}>{STATUS_HELP[job.status]}</p>

              <div className="mt-5">
                <KyraDateTimeField
                  id="job-closes"
                  label="Stop applications on"
                  showTime={false}
                  allowClear
                  min={new Date()}
                  placeholder="No closing date"
                  value={job.closesAt ? new Date(job.closesAt) : null}
                  disabled={readOnly}
                  onChange={(date) => {
                    // The whole chosen day counts: close at the end of it.
                    if (date) date.setHours(23, 59, 59, 0);
                    update({ closesAt: date ? date.toISOString() : null });
                  }}
                />
                <p className={HINT}>Optional. After this day the job leaves the website by itself.</p>
              </div>

              <div className="mt-5">
                <Field id="job-order" label="Position in the list" hint="Lower numbers show first. Jobs with the same number: newest first.">
                  <input id="job-order" type="number" inputMode="numeric" min={0} max={100000} className={INPUT} value={job.sortOrder} onChange={(e) => update({ sortOrder: Math.max(0, Math.min(100000, Number(e.target.value) || 0)) })} />
                </Field>
              </div>

              {!isNew && (
                <div className="mt-5">
                  <Field id="job-slug" label="Web address" hint="Changing it breaks links people already have. Leave it unless you need to.">
                    <div className="flex items-center rounded-lg border border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface-sunken)] pl-3 text-sm text-[var(--ky-text-secondary)] focus-within:border-[var(--ky-brand-500)] focus-within:ring-2 focus-within:ring-[var(--ky-ring)]">
                      <span className="shrink-0">/careers/</span>
                      <input id="job-slug" className="h-10 min-w-0 flex-1 rounded-r-lg bg-[var(--ky-bg-surface)] px-2 text-[var(--ky-text)] outline-none" value={job.slug ?? ""} maxLength={80} onChange={(e) => update({ slug: e.target.value })} />
                    </div>
                  </Field>
                </div>
              )}
            </fieldset>

            {saved?.live && jobPageLink(settings?.careersPageUrl, saved.slug) && (
              <a href={jobPageLink(settings?.careersPageUrl, saved.slug)} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ky-primary-text)] hover:underline">
                <Globe className="size-4" /> View on website <ExternalLink className="size-3.5" />
              </a>
            )}
            {isNew && <p className={cn(HINT, "mt-5")}>The job's web address (the last part of its link) is made from its title.</p>}
          </section>

          {saved && settings?.linkedin && canEdit && (
            <LinkedinCard accountId={accountId} job={saved} ready={canShare} configured={settings.linkedin.configured} onShare={() => setSharing({ offer: false })} />
          )}

          {saved && (
            <Link to={CAREERS_PATHS.applications(accountId, saved.id)} className={cn(CARD, "flex items-center justify-between gap-3 p-5 outline-none hover:border-[var(--ky-brand-300)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]")}>
              <span className="flex items-center gap-2 text-sm font-semibold text-[var(--ky-text)]">
                <Users className="size-4" /> Applications
              </span>
              <span className="flex items-center gap-2">
                {saved.newApplications > 0 && <Pill tone="brand">{saved.newApplications} new</Pill>}
                <span className="font-semibold tabular-nums">{saved.applications}</span>
              </span>
            </Link>
          )}
        </aside>
      </div>

      <LinkedinPostDialog
        accountId={accountId}
        job={sharing && saved ? saved : null}
        offer={sharing?.offer}
        onClose={() => setSharing(null)}
        onPosted={(post) => setSaved((current) => (current ? { ...current, linkedinPost: post } : current))}
      />
    </form>
  );
}

/** Side card: last LinkedIn post of this job, and the button to post it. */
function LinkedinCard({ accountId, job, ready, configured, onShare }: { accountId: string; job: TJob; ready: boolean; configured: boolean; onShare: () => void }) {
  const post = job.linkedinPost;
  return (
    <section className={cn(CARD, "p-5")}>
      <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--ky-text)]">
        <FaLinkedin className="size-4 text-[#0A66C2] dark:text-[#4A9FE8]" aria-hidden /> LinkedIn
      </h2>
      {post ? (
        <p className={HINT}>
          Posted{post.authorName ? ` as ${post.authorName}` : ""} on {new Date(post.postedAt).toLocaleDateString()}.{" "}
          {post.url && (
            <a href={post.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-[var(--ky-primary-text)] hover:underline">
              View post <ExternalLink className="size-3" aria-hidden />
            </a>
          )}
        </p>
      ) : (
        <p className={HINT}>Share this job on your LinkedIn profile or company Page.</p>
      )}
      {!configured ? (
        <p className={cn(HINT, "mt-3")}>LinkedIn isn't set up for Kyra yet. Ask Kyra support.</p>
      ) : !ready ? (
        <p className={cn(HINT, "mt-3")}>
          <Link to={CAREERS_PATHS.settings(accountId)} className="font-medium text-[var(--ky-primary-text)] hover:underline">
            Connect LinkedIn in Settings
          </Link>{" "}
          to post from here.
        </p>
      ) : job.status !== "open" ? (
        <p className={cn(HINT, "mt-3")}>Publish the job (status Open) to post it.</p>
      ) : (
        <KyraButton type="button" variant="secondary" size="sm" className="mt-3" onClick={onShare}>
          <FaLinkedin className="size-4" aria-hidden /> {post ? "Post again" : "Post on LinkedIn"}
        </KyraButton>
      )}
    </section>
  );
}

/** The fields this form edits, from a saved job. */
const pick = (job: TJob): TJobInput => {
  const out = { ...EMPTY_JOB, slug: job.slug } as TJobInput;
  for (const key of Object.keys(EMPTY_JOB) as (keyof TJobInput)[]) (out as Record<string, unknown>)[key] = job[key] ?? EMPTY_JOB[key];
  return out;
};

function Field({ id, label, required, hint, error, className, children }: { id: string; label: string; required?: boolean; hint?: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <KyraFieldLabel htmlFor={id} label={label} requirement={required ? "required" : undefined} />
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs leading-4 text-[var(--ky-danger)]">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs leading-4 text-[var(--ky-text-secondary)]">{hint}</p>
      )}
    </div>
  );
}
