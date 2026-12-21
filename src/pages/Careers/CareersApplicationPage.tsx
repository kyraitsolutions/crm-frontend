import { ArrowLeft, BriefcaseBusiness, Building2, Clock, ExternalLink, FileText, Globe, Mail, MapPin, Phone, Send, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { FaLinkedin } from "react-icons/fa";
import { Link, useNavigate, useParams } from "react-router-dom";

import { KyraButton, KyraSelectField, kyraButtonClass } from "@/components/kyra";
import { Skeleton } from "@/components/ui/skeleton";
import { CAREERS_PATHS } from "@/constants";
import { cn } from "@/lib/utils";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { alertManager } from "@/stores/alert.store";

import { timeAgo } from "../LeadCentre/list/lead-list.model";
import { careersApi, errorMessage, fileSize, STAGE_LABELS, STAGES, type TApplicationFull, type TStage } from "./careers.api";
import { CARD, CareersGate, HINT, INPUT, PageHeader, StagePill, Stars } from "./careers-ui";

// Careers › one application: details, stage, rating, team notes and history.

const toast = new ToastMessageService();

const when = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";

export default function CareersApplicationPage() {
  return (
    <CareersGate>
      <ApplicationDetail />
    </CareersGate>
  );
}

function ApplicationDetail() {
  const { accountId = "", applicationId = "" } = useParams();
  const navigate = useNavigate();
  const permissions = useAccountAccessStore((state) => state.permissions);
  const canEdit = hasPermission(permissions, PERMISSIONS.CAREERS.EDIT);

  const [app, setApp] = useState<TApplicationFull | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    let alive = true;
    careersApi
      .application(accountId, applicationId)
      .then((res) => alive && setApp(res?.doc ?? null))
      .catch((err) => alive && setError(errorMessage(err, "This application could not be loaded.")));
    return () => {
      alive = false;
    };
  }, [accountId, applicationId]);

  const change = async (patch: { stage?: TStage; rating?: number }, done: string) => {
    if (!app) return;
    const before = app;
    setApp({ ...app, ...patch });
    try {
      const res = await careersApi.updateApplication(accountId, app.id, patch);
      if (res?.doc) setApp(res.doc);
      toast.success(done);
    } catch (err) {
      setApp(before);
      toast.apiError(errorMessage(err, "Couldn't update the application."));
    }
  };

  const addNote = async () => {
    if (!app || !note.trim()) return;
    setSavingNote(true);
    try {
      const res = await careersApi.addNote(accountId, app.id, note.trim());
      if (res?.doc) setApp(res.doc);
      setNote("");
    } catch (err) {
      toast.apiError(errorMessage(err, "Couldn't add the note."));
    } finally {
      setSavingNote(false);
    }
  };

  const remove = () =>
    app &&
    alertManager.show({
      type: "warning",
      title: "Delete this application?",
      message: `${app.name}'s details, notes and history are removed for good. Use this when someone asks us to delete their data. The email with their resume stays in the HR inbox: delete it there too.`,
      confirmText: "Delete application",
      cancelText: "Cancel",
      onConfirm: async () => {
        try {
          await careersApi.deleteApplication(accountId, app.id);
          toast.success("Application deleted");
          navigate(CAREERS_PATHS.applications(accountId), { replace: true });
        } catch (err) {
          toast.apiError(errorMessage(err, "Couldn't delete the application."));
        }
      },
    });

  if (error) {
    return (
      <div className="px-4 py-5 sm:px-6">
        <div className={cn(CARD, "flex flex-col items-center px-6 py-14 text-center")}>
          <p className="text-base font-semibold text-[var(--ky-text)]">{error}</p>
          <Link to={CAREERS_PATHS.applications(accountId)} className={kyraButtonClass({ variant: "secondary", className: "mt-4" })}>
            Back to applications
          </Link>
        </div>
      </div>
    );
  }
  if (!app) {
    return (
      <div className="px-4 py-5 sm:px-6" aria-busy>
        <Skeleton className="h-6 w-60" />
        <Skeleton className="mt-6 h-80 w-full rounded-2xl" />
      </div>
    );
  }

  const utm = [app.source.utmSource, app.source.utmMedium, app.source.utmCampaign].filter(Boolean).join(" / ");

  return (
    <div className="min-w-0 px-4 py-5 sm:px-6">
      <Link to={CAREERS_PATHS.applications(accountId, app.jobId ?? "general")} className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ky-text-secondary)] outline-none hover:text-[var(--ky-text)] focus-visible:underline">
        <ArrowLeft className="size-4" /> Applications
      </Link>
      <div className="mt-2">
        <PageHeader
          crumb={`Applied for ${app.jobTitle}`}
          title={app.name}
          description={`Applied ${timeAgo(app.createdAt).toLowerCase()} · ${when(app.createdAt)}`}
          actions={
            <>
              <StagePill stage={app.stage} />
              {canEdit && (
                <KyraButton variant="ghost" size="sm" onClick={remove} className="text-[var(--ky-danger)]">
                  <Trash2 className="size-4" /> Delete
                </KyraButton>
              )}
            </>
          }
        />
      </div>

      <div className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid min-w-0 gap-5">
          <section aria-labelledby="app-contact" className={cn(CARD, "p-5 sm:p-6")}>
            <h2 id="app-contact" className="text-base font-semibold text-[var(--ky-text)]">
              Applicant
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <Detail icon={Mail} label="Email">
                <a href={`mailto:${app.email}`} className="text-[var(--ky-primary-text)] hover:underline">
                  {app.email}
                </a>
              </Detail>
              <Detail icon={Phone} label="Phone">
                {app.phone ? (
                  <a href={`tel:${app.phone}`} className="text-[var(--ky-primary-text)] hover:underline">
                    {app.phone}
                  </a>
                ) : null}
              </Detail>
              <Detail icon={MapPin} label="Lives in">{app.currentLocation}</Detail>
              <Detail icon={BriefcaseBusiness} label="Experience">{app.experience}</Detail>
              <Detail icon={Building2} label="Current company">{app.currentCompany}</Detail>
              <Detail icon={Clock} label="Notice period">{app.noticePeriod}</Detail>
              <Detail icon={FaLinkedin} label="LinkedIn">
                {app.linkedinUrl ? <ExternalA href={app.linkedinUrl} /> : null}
              </Detail>
              <Detail icon={Globe} label="Portfolio">
                {app.portfolioUrl ? <ExternalA href={app.portfolioUrl} /> : null}
              </Detail>
            </dl>
            {app.coverNote && (
              <div className="mt-5 rounded-xl bg-[var(--ky-bg-surface-sunken)] p-4">
                <p className="text-xs font-semibold text-[var(--ky-text-secondary)]">Cover note</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[var(--ky-text)]">{app.coverNote}</p>
              </div>
            )}
          </section>

          <section aria-labelledby="app-notes" className={cn(CARD, "p-5 sm:p-6")}>
            <h2 id="app-notes" className="text-base font-semibold text-[var(--ky-text)]">
              Team notes
            </h2>
            <p className={HINT}>Interview feedback and next steps. Only your team sees these.</p>
            {canEdit && (
              <div className="mt-4">
                <label htmlFor="app-note" className="sr-only">
                  New note
                </label>
                <textarea
                  id="app-note"
                  rows={3}
                  className={cn(INPUT, "h-auto py-2 leading-6")}
                  value={note}
                  maxLength={2000}
                  placeholder="Strong React answers in the first round; schedule a culture-fit call."
                  onChange={(e) => setNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void addNote();
                  }}
                />
                <div className="mt-2 flex justify-end">
                  <KyraButton size="sm" onClick={() => void addNote()} loading={savingNote} disabled={!note.trim()}>
                    <Send className="size-4" /> Add note
                  </KyraButton>
                </div>
              </div>
            )}
            {app.notes.length ? (
              <ul className="mt-4 space-y-3">
                {app.notes.map((n) => (
                  <li key={n.id} className="rounded-xl border border-[var(--ky-border)] p-3">
                    <p className="whitespace-pre-wrap text-sm leading-6 text-[var(--ky-text)]">{n.text}</p>
                    <p className="mt-1 text-xs text-[var(--ky-text-secondary)]">
                      {n.authorName} · {when(n.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-[var(--ky-text-secondary)]">No notes yet.</p>
            )}
          </section>
        </div>

        <aside className="grid gap-5 xl:sticky xl:top-4">
          <section aria-labelledby="app-review" className={cn(CARD, "p-5")}>
            <h2 id="app-review" className="text-base font-semibold text-[var(--ky-text)]">
              Review
            </h2>
            <div className="mt-4">
              <KyraSelectField
                id="app-stage"
                label="Stage"
                value={app.stage}
                disabled={!canEdit}
                onValueChange={(value) => value !== app.stage && void change({ stage: value as TStage }, `Moved to ${STAGE_LABELS[value as TStage]}`)}
                options={STAGES.map((s) => ({ value: s, label: STAGE_LABELS[s] }))}
              />
            </div>
            <div className="mt-4">
              <p className="text-sm font-medium text-[var(--ky-text)]">Rating</p>
              <div className="mt-1">
                <Stars size="md" value={app.rating} onChange={canEdit ? (rating) => void change({ rating }, rating ? `Rated ${rating} of 5` : "Rating cleared") : undefined} />
              </div>
            </div>
          </section>

          <section aria-labelledby="app-resume" className={cn(CARD, "p-5")}>
            <h2 id="app-resume" className="flex items-center gap-2 text-base font-semibold text-[var(--ky-text)]">
              <FileText className="size-4" /> Resume
            </h2>
            {app.resume.fileName ? (
              <>
                <p className="mt-2 break-all text-sm font-medium text-[var(--ky-text)]">
                  {app.resume.fileName} <span className="font-normal text-[var(--ky-text-secondary)]">({fileSize(app.resume.size)})</span>
                </p>
                <p className={HINT}>
                  Emailed to {app.resume.emailedTo.join(", ")} on {when(app.resume.emailedAt)}. For privacy it isn't stored in the dashboard: search the inbox for “{app.name}”.
                </p>
              </>
            ) : (
              <p className={HINT}>No resume on record.</p>
            )}
          </section>

          <section aria-labelledby="app-history" className={cn(CARD, "p-5")}>
            <h2 id="app-history" className="text-base font-semibold text-[var(--ky-text)]">
              History
            </h2>
            <ol className="mt-3 space-y-3 border-l border-[var(--ky-border)] pl-4">
              {app.history.map((h, i) => (
                <li key={i} className="relative text-sm">
                  <span aria-hidden className="absolute -left-[21px] top-1.5 size-2.5 rounded-full border-2 border-[var(--ky-bg-surface)] bg-[var(--ky-brand-solid)]" />
                  <span className="font-medium text-[var(--ky-text)]">{STAGE_LABELS[h.stage]}</span>
                  <span className="block text-xs text-[var(--ky-text-secondary)]">
                    {[h.byName, when(h.at)].filter(Boolean).join(" · ")}
                  </span>
                </li>
              ))}
            </ol>
            {(app.source.page || utm || app.consentAt) && (
              <dl className="mt-4 space-y-1 border-t border-[var(--ky-border)] pt-3 text-xs text-[var(--ky-text-secondary)]">
                {app.source.page && (
                  <div>
                    <dt className="inline">Applied from: </dt>
                    <dd className="inline break-all">{app.source.page}</dd>
                  </div>
                )}
                {utm && (
                  <div>
                    <dt className="inline">Campaign: </dt>
                    <dd className="inline">{utm}</dd>
                  </div>
                )}
                {app.consentAt && (
                  <div>
                    <dt className="inline">Agreed to data use: </dt>
                    <dd className="inline">{when(app.consentAt)}</dd>
                  </div>
                )}
              </dl>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function Detail({ icon: Icon, label, children }: { icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-[var(--ky-text-secondary)]">{label}</dt>
        <dd className="truncate text-sm text-[var(--ky-text)]">{children || <span className="text-[var(--ky-text-secondary)]">Not given</span>}</dd>
      </div>
    </div>
  );
}

function ExternalA({ href }: { href: string }) {
  // Only web links: the server already refuses anything else.
  const safe = /^https?:\/\//i.test(href) ? href : undefined;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex max-w-full items-center gap-1 text-[var(--ky-primary-text)] hover:underline">
      <span className="truncate">{href.replace(/^https?:\/\/(www\.)?/i, "")}</span> <ExternalLink className="size-3.5 shrink-0" />
    </a>
  );
}
