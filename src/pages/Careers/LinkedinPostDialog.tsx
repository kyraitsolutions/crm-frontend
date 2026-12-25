import { ExternalLink, Link2, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { FaLinkedin } from "react-icons/fa";

import { KyraButton, KyraSelectField } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ToastMessageService } from "@/services";

import { careersApi, errorMessage, type TJob, type TLinkedinPost, type TLinkedinPreview } from "./careers.api";
import { HINT } from "./careers-ui";

// "Post on LinkedIn": the suggested text (editable), who it goes out as, then publish.

const toast = new ToastMessageService();
export const LINKEDIN_MAX = 3000;

type Props = {
  accountId: string;
  job: Pick<TJob, "id" | "title"> | null;
  /** Asked right after publishing: worded as an offer, with "Not now". */
  offer?: boolean;
  onClose: () => void;
  onPosted: (post: TLinkedinPost) => void;
};

export function LinkedinPostDialog({ accountId, job, offer, onClose, onPosted }: Props) {
  const open = !!job;
  const [preview, setPreview] = useState<TLinkedinPreview | null>(null);
  const [text, setText] = useState("");
  const [author, setAuthor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    if (!job) return;
    let alive = true;
    setPreview(null);
    setError(null);
    careersApi
      .linkedinPreview(accountId, job.id)
      .then((res) => {
        if (!alive || !res?.doc) return;
        setPreview(res.doc);
        setText(res.doc.text);
        setAuthor(res.doc.status.author);
      })
      .catch((err) => alive && setError(errorMessage(err, "The post couldn't be prepared.")));
    return () => {
      alive = false;
    };
  }, [accountId, job]);

  const status = preview?.status;
  const blocked = status ? (!status.connected ? "Connect LinkedIn in Careers › Settings first." : status.expired ? "Your LinkedIn sign-in has run out. Reconnect it in Careers › Settings." : null) : null;
  const tooLong = text.length > LINKEDIN_MAX;

  const post = async () => {
    if (!job || !text.trim() || tooLong) return;
    setPosting(true);
    try {
      const res = await careersApi.linkedinShare(accountId, job.id, { text: text.trim(), author: author || undefined });
      if (res?.doc) onPosted(res.doc);
      toast.success("Posted on LinkedIn");
      onClose();
    } catch (err) {
      toast.apiError(errorMessage(err, "Couldn't post on LinkedIn."));
    } finally {
      setPosting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !posting && onClose()}>
      <DialogContent className="gap-0 rounded-xl border-ky-border bg-ky-bg-surface p-0 text-ky-text sm:max-w-xl">
        <div className="flex items-start gap-3 border-b border-ky-border px-5 py-4 pr-12">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ky-primary-subtle text-[#0A66C2] dark:text-[#4A9FE8]">
            <FaLinkedin className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <DialogTitle className="text-base font-semibold text-ky-text">{offer ? "Also post this job on LinkedIn?" : "Post on LinkedIn"}</DialogTitle>
            <DialogDescription className="mt-0.5 truncate text-sm text-ky-text-secondary">{job?.title}</DialogDescription>
          </div>
        </div>

        <div className="max-h-[65vh] space-y-4 overflow-y-auto px-5 py-4">
          {error ? (
            <p role="alert" className="text-sm text-ky-danger">
              {error}
            </p>
          ) : !preview ? (
            <div className="space-y-3">
              <Skeleton className="h-11 w-full rounded-lg" />
              <Skeleton className="h-48 w-full rounded-lg" />
            </div>
          ) : blocked ? (
            <p role="alert" className="rounded-lg bg-ky-warning-bg px-3 py-2.5 text-sm text-ky-warning">
              {blocked}
            </p>
          ) : (
            <>
              {preview.lastPost && (
                <p className="rounded-lg bg-ky-bg-surface-sunken px-3 py-2.5 text-sm text-ky-text-secondary">
                  Already posted as {preview.lastPost.authorName || "you"} on {new Date(preview.lastPost.postedAt).toLocaleDateString()}.{" "}
                  {preview.lastPost.url && (
                    <a href={preview.lastPost.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-ky-primary-text hover:underline">
                      View post <ExternalLink className="size-3" aria-hidden />
                    </a>
                  )}{" "}
                  Posting again makes a new post.
                </p>
              )}

              {status && status.authors.length > 1 && (
                <KyraSelectField
                  id="linkedin-author"
                  label="Post as"
                  value={author}
                  onValueChange={setAuthor}
                  options={status.authors.map((a) => ({ value: a.urn, label: a.kind === "organization" ? `${a.name} (company Page)` : a.name }))}
                />
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="linkedin-text" className="text-sm font-medium text-ky-text">
                  Post text
                </label>
                <textarea
                  id="linkedin-text"
                  rows={10}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  aria-invalid={tooLong || undefined}
                  className="w-full resize-y rounded-[10px] border border-ky-border-strong bg-ky-bg-surface px-3 py-2.5 text-sm leading-6 text-ky-text outline-none placeholder:text-ky-text-secondary focus-visible:border-ky-primary focus-visible:ring-[3px] focus-visible:ring-ky-ring aria-invalid:border-ky-danger"
                />
                <div className="flex justify-between gap-3 text-xs">
                  <span className="text-ky-text-secondary">{status?.authors.length === 1 ? `Posts as ${status.authors[0].name}.` : "Edit freely: this is exactly what LinkedIn shows."}</span>
                  <span className={tooLong ? "font-semibold text-ky-danger" : "tabular-nums text-ky-text-secondary"}>
                    {text.length.toLocaleString()} / {LINKEDIN_MAX.toLocaleString()}
                  </span>
                </div>
              </div>

              {preview.link ? (
                <p className="flex items-center gap-2 text-xs text-ky-text-secondary">
                  <Link2 className="size-3.5 shrink-0" aria-hidden />
                  <span className="truncate">Link card: {preview.link}</span>
                </p>
              ) : (
                <p className={HINT}>No link card: add your careers page address in Careers › Settings so the post links to the job.</p>
              )}
            </>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-ky-border px-5 py-3 sm:flex-row sm:justify-end">
          <KyraButton variant="secondary" onClick={onClose} disabled={posting}>
            {offer ? "Not now" : "Cancel"}
          </KyraButton>
          {!blocked && (
            <KyraButton onClick={() => void post()} loading={posting} loadingText="Posting…" disabled={!preview || !text.trim() || tooLong}>
              <Send className="size-4" aria-hidden /> Post on LinkedIn
            </KyraButton>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
