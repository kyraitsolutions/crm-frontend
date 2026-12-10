import {
  BadgeCheck,
  CircleAlert,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  LayoutTemplate,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Paperclip,
  PenLine,
  Plus,
  Presentation,
  Send,
  Sparkles,
  Trash2,
  Settings2,
  Type,
  UploadCloud,
  X,
} from "lucide-react";
import { closeSnackbar, enqueueSnackbar } from "notistack";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from "react";
import ReactQuill from "react-quill-new";
import "react-quill-new/dist/quill.snow.css";

import { Link } from "react-router-dom";

import { DriveDialog, InsertTools, LinkDialog } from "@/components/email/editor/insert-tools";
import { inlineImageProblem, INLINE_IMAGE_TYPES, uploadInlineImage } from "@/components/email/editor/inline-image";
import { KyraButton } from "@/components/kyra";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { emailPaths } from "@/pages/EmailMarketing/email-paths";
import { emailPlusApi, type TSignature } from "@/pages/EmailMarketing/services/email-plus.api";
import { sanitizeHtml } from "@/utils/sanitize-html";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";
import { AiAssist } from "./ai-assist";
import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_TOTAL_BYTES,
  composeApi,
  formatBytes,
  MAX_RECIPIENTS,
  type TEmailTemplate,
  type TSenderInfo,
} from "./compose.api";
import {
  draftKey,
  emptyDraft,
  isDraftEmpty,
  useEmailCompose,
  type TComposeDraft,
  type TUpload,
} from "./compose.store";
import { isValidEmail, RecipientField } from "./recipient-field";
import { formatWhen, ScheduleMenu } from "./schedule-menu";
import "./compose.css";

const UNDO_MS = 5000;
const ICON_BUTTON =
  "grid size-9 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none transition-colors hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-40 aria-pressed:bg-[var(--ky-primary-subtle)] aria-pressed:text-[var(--ky-primary-text)] [&_svg]:size-[18px]";
const BAR_BUTTON =
  "grid size-8 place-items-center rounded-md text-white/80 outline-none transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 [&_svg]:size-4";

export function fileIcon(name: string) {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext))
    return <FileImage aria-hidden className="text-[#0ea5e9]" />;
  if (["xls", "xlsx", "csv"].includes(ext))
    return <FileSpreadsheet aria-hidden className="text-[#16a34a]" />;
  if (["ppt", "pptx"].includes(ext))
    return <Presentation aria-hidden className="text-[#ea580c]" />;
  if (ext === "zip")
    return <FileArchive aria-hidden className="text-[#a16207]" />;
  if (ext === "pdf") return <FileText aria-hidden className="text-[#dc2626]" />;
  return <FileText aria-hidden className="text-[#2563eb]" />;
}

/** PUT to the presigned URL with progress (fetch can't report upload progress). */
function putWithProgress(
  url: string,
  file: File,
  contentType: string,
  onProgress: (pct: number) => void,
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.upload.onprogress = (e) =>
      e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error("Upload failed"));
    xhr.onerror = () =>
      reject(new Error("Upload failed. Check your connection."));
    xhr.send(file);
  });
}

type TProblem = Partial<
  Record<"to" | "subject" | "html" | "attachments" | "form", string>
>;

/** What's wrong before sending (null = ready). */
export function composeProblems(d: TComposeDraft): TProblem | null {
  const p: TProblem = {};
  const all = [...d.to, ...d.cc, ...d.bcc];
  if (!d.to.length) p.to = "Add at least one recipient.";
  else if (all.some((r) => !isValidEmail(r.email)))
    p.to = "Fix the addresses marked in red.";
  else if (all.length > MAX_RECIPIENTS)
    p.to = `Send to at most ${MAX_RECIPIENTS} people at once.`;
  if (!d.subject.trim()) p.subject = "Add a subject.";
  if (!d.html.replace(/<[^>]*>|&nbsp;/g, "").trim() && !/<img\s/i.test(d.html)) p.html = "Write a message.";
  if (d.attachments.some((a) => a.progress < 100 && !a.error))
    p.attachments = "Wait for attachments to finish uploading.";
  else if (d.attachments.some((a) => a.error))
    p.attachments = "Remove the attachments that failed to upload.";
  return Object.keys(p).length ? p : null;
}

export function EmailComposeWindow() {
  const {
    open,
    mode,
    context,
    draft,
    session,
    setMode,
    setDraft,
    close,
    restore,
  } = useEmailCompose();
  const accountId = useAuthStore((s) => s.accountId);
  const user = useAuthStore((s) => s.user);
  const workspaceName = useAuthStore((s) => s.accountName);
  const [showCc, setShowCc] = useState(false);
  const [showBcc, setShowBcc] = useState(false);
  const [showFormat, setShowFormat] = useState(false);
  const [showAi, setShowAi] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [problems, setProblems] = useState<TProblem | null>(null);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const key = draftKey(accountId, context);

  const person = user?.userProfile?.firstName ? user.userProfile : user;
  const senderName =
    [person?.firstName, person?.lastName].filter(Boolean).join(" ").trim() ||
    user?.email?.split("@")[0] ||
    "";
  const fromLabel = senderName && workspaceName ? `${senderName} via ${workspaceName}` : senderName || workspaceName || "";

  // Opening: bring back this lead's saved draft, if any.
  useEffect(() => {
    if (!session) return;
    setShowAi(false);
    setProblems(null);
    setConfirmDiscard(false);
    setRestoredDraft(false);
    try {
      const saved = JSON.parse(
        localStorage.getItem(key) ?? "null",
      ) as TComposeDraft | null;
      if (saved && !isDraftEmpty(saved)) {
        const kept = saved.attachments.filter(
          (a) => a.progress === 100 && !a.error,
        );
        setDraft({
          ...saved,
          to: saved.to.length ? saved.to : (context.to ?? []),
          attachments: kept,
        });
        setShowCc(saved.cc.length > 0);
        setShowBcc(saved.bcc.length > 0);
        setRestoredDraft(true);
        return;
      }
    } catch {
      /* ignore a broken saved draft */
    }
    setShowCc(false);
    setShowBcc(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  // Autosave the draft on this device (like Gmail's "Draft saved").
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      if (isDraftEmpty(draft)) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(draft));
    }, 400);
    return () => window.clearTimeout(t);
  }, [draft, key, open]);

  // ── Insert: emoji, pictures, links, Drive links (at the caret, like Gmail) ──
  const quillRef = useRef<ReactQuill>(null);
  const lastRange = useRef<{ index: number; length: number } | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkText, setLinkText] = useState("");
  const [driveOpen, setDriveOpen] = useState(false);
  const [picturing, setPicturing] = useState(false);
  const caret = () => {
    const q = quillRef.current?.getEditor();
    if (!q) return null;
    return { q, r: q.getSelection() ?? lastRange.current ?? { index: Math.max(0, q.getLength() - 1), length: 0 } };
  };
  const insertText = (text: string) => {
    const c = caret();
    if (!c) return;
    c.q.insertText(c.r.index, text, "user");
    c.q.setSelection(c.r.index + text.length, 0, "user");
  };
  const insertLink = (text: string, url: string, prefix = "") => {
    const c = caret();
    if (!c) return;
    const { q, r } = c;
    if (r.length && q.getText(r.index, r.length) === text) {
      q.formatText(r.index, r.length, "link", url, "user");
      return;
    }
    if (r.length) q.deleteText(r.index, r.length, "user");
    const shown = prefix + text;
    q.insertText(r.index, shown, { link: url }, "user");
    q.insertText(r.index + shown.length, " ", { link: false }, "user");
    q.setSelection(r.index + shown.length + 1, 0, "user");
  };
  const insertPicture = useCallback(
    async (file: File, at?: number) => {
      const problem = inlineImageProblem(file);
      if (problem) return void enqueueSnackbar(problem, { variant: "error" });
      if (!accountId) return;
      setPicturing(true);
      try {
        const url = await uploadInlineImage(accountId, file);
        const q = quillRef.current?.getEditor();
        if (!q) return;
        const index = at ?? (q.getSelection() ?? lastRange.current ?? { index: q.getLength() - 1 }).index;
        q.insertEmbed(index, "image", url, "user");
        q.setSelection(index + 1, 0, "user");
      } catch (e) {
        enqueueSnackbar((e as ApiError)?.message || "The picture didn't upload.", { variant: "error" });
      } finally {
        setPicturing(false);
      }
    },
    [accountId],
  );
  const pictureRef = useRef(insertPicture);
  pictureRef.current = insertPicture;

  const modules = useMemo(
    () => ({
      toolbar: [
        [{ size: ["small", false, "large"] }],
        ["bold", "italic", "underline", "strike"],
        [{ list: "ordered" }, { list: "bullet" }, { align: [] }],
        ["link", "blockquote", "clean"],
      ],
      // Pasted or dropped pictures go to storage instead of huge base64 text in the email.
      uploader: {
        mimetypes: INLINE_IMAGE_TYPES,
        handler: (range: { index: number }, files: File[]) => {
          for (const f of files) void pictureRef.current(f, range.index);
        },
      },
    }),
    [],
  );

  // ── Signature (added under the message when sending) ──
  const [signatures, setSignatures] = useState<TSignature[] | null>(null);
  // Each new email re-reads signatures, so one added a moment ago is offered.
  useEffect(() => setSignatures(null), [session]);
  useEffect(() => {
    if (!open || !accountId || signatures) return;
    emailPlusApi
      .signatures(accountId)
      .then((r) => setSignatures(r.data.docs ?? []))
      .catch(() => setSignatures([]));
  }, [open, accountId, signatures]);
  const signature =
    draft.signatureId === null
      ? null
      : ((draft.signatureId ? signatures?.find((x) => x.id === draft.signatureId) : signatures?.find((x) => x.isDefault)) ?? null);
  const signatureRef = useRef(signature);
  signatureRef.current = signature;

  // ── Attachments ──
  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      if (!accountId) return;
      const list = Array.from(files);
      let used = useEmailCompose
        .getState()
        .draft.attachments.reduce((sum, a) => sum + a.size, 0);
      for (const file of list) {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const base: TUpload = {
          id,
          key: "",
          name: file.name,
          size: file.size,
          contentType: file.type,
          progress: 0,
        };
        const update = (patch: Partial<TUpload>) =>
          useEmailCompose.setState((s) => ({
            draft: {
              ...s.draft,
              attachments: s.draft.attachments.map((a) =>
                a.id === id ? { ...a, ...patch } : a,
              ),
            },
          }));
        const tooBig = used + file.size > ATTACHMENT_TOTAL_BYTES;
        useEmailCompose.setState((s) => ({
          draft: {
            ...s.draft,
            attachments: [
              ...s.draft.attachments,
              tooBig ? { ...base, error: "Over the 7 MB limit" } : base,
            ],
          },
        }));
        if (tooBig) continue;
        used += file.size;
        try {
          const res = await composeApi.uploadUrl(accountId, {
            fileName: file.name,
            size: file.size,
          });
          const doc = res.data.doc;
          update({
            key: doc.key,
            contentType: doc.contentType,
            name: doc.name,
          });
          await putWithProgress(doc.uploadUrl, file, doc.contentType, (pct) =>
            update({ progress: Math.min(pct, 99) }),
          );
          update({ progress: 100 });
        } catch (e) {
          used -= file.size;
          update({ error: (e as ApiError)?.message || "Upload failed" });
        }
      }
    },
    [accountId],
  );

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) void addFiles(e.dataTransfer.files);
  };

  // ── Send (with Undo) ──
  const send = useCallback(
    (scheduledAt?: Date) => {
      const current = useEmailCompose.getState();
      const found = composeProblems(current.draft);
      setProblems(found);
      if (found) {
        if (found.to) document.getElementById("compose-to")?.focus();
        else if (found.subject) subjectRef.current?.focus();
        return;
      }
      if (!accountId) return;
      const snapshot = { draft: current.draft, context: current.context };
      const payload = {
        to: snapshot.draft.to.map((r) => r.email),
        cc: snapshot.draft.cc.map((r) => r.email),
        bcc: snapshot.draft.bcc.map((r) => r.email),
        subject: snapshot.draft.subject.trim(),
        html: signatureRef.current
          ? `${snapshot.draft.html}<p><br></p><div>-- <br>${signatureRef.current.html}</div>`
          : snapshot.draft.html,
        attachments: snapshot.draft.attachments.map(
          ({ key: k, name, size, contentType }) => ({
            key: k,
            name,
            size,
            contentType,
          }),
        ),
        scheduledAt: scheduledAt?.toISOString() ?? null,
        leadId: snapshot.context.leadId ?? null,
        contactId: snapshot.context.contactId ?? null,
      };
      localStorage.removeItem(draftKey(accountId, snapshot.context));
      close();

      let undone = false;
      const timer = window.setTimeout(async () => {
        if (undone) return;
        try {
          const res = await composeApi.send(accountId, payload);
          const sent = res.data?.doc;
          if (scheduledAt && sent?.id) {
            enqueueSnackbar(`Scheduled for ${formatWhen(scheduledAt)}`, {
              variant: "success",
              anchorOrigin: { vertical: "bottom", horizontal: "left" },
              action: (k) => (
                <button
                  type="button"
                  className="rounded-md px-2 py-1 text-sm font-semibold underline-offset-2 hover:underline"
                  onClick={async () => {
                    closeSnackbar(k);
                    try {
                      await composeApi.cancel(accountId, sent.id);
                      restore(snapshot.draft, snapshot.context);
                      enqueueSnackbar(
                        "Scheduled email cancelled. It's back in the editor.",
                        {
                          variant: "info",
                          anchorOrigin: {
                            vertical: "bottom",
                            horizontal: "left",
                          },
                        },
                      );
                    } catch (e) {
                      enqueueSnackbar(
                        (e as ApiError)?.message || "Couldn't cancel it.",
                        {
                          variant: "error",
                          anchorOrigin: {
                            vertical: "bottom",
                            horizontal: "left",
                          },
                        },
                      );
                    }
                  }}
                >
                  Cancel send
                </button>
              ),
            });
          } else {
            enqueueSnackbar("Message sent", {
              variant: "success",
              anchorOrigin: { vertical: "bottom", horizontal: "left" },
            });
          }
        } catch (e) {
          // Nothing is lost: the message goes back into the window.
          restore(snapshot.draft, snapshot.context);
          enqueueSnackbar(
            (e as ApiError)?.message ||
              "Couldn't send. Your message is back in the editor.",
            {
              variant: "error",
              anchorOrigin: { vertical: "bottom", horizontal: "left" },
            },
          );
        }
      }, UNDO_MS);

      enqueueSnackbar(
        scheduledAt ? `Scheduling for ${formatWhen(scheduledAt)}…` : "Sending…",
        {
          variant: "info",
          autoHideDuration: UNDO_MS,
          anchorOrigin: { vertical: "bottom", horizontal: "left" },
          action: (k) => (
            <button
              type="button"
              className="rounded-md px-2 py-1 text-sm font-semibold underline-offset-2 hover:underline"
              onClick={() => {
                undone = true;
                window.clearTimeout(timer);
                closeSnackbar(k);
                restore(snapshot.draft, snapshot.context);
              }}
            >
              Undo
            </button>
          ),
        },
      );
    },
    [accountId, close, restore],
  );

  // Ctrl / ⌘ + Enter sends; Esc folds the window away.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (!windowRef.current?.contains(document.activeElement)) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        send();
      } else if (
        e.key === "Escape" &&
        !document.querySelector("[data-radix-popper-content-wrapper]")
      ) {
        setMode("minimized");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, send, setMode]);

  if (!open || !accountId) return null;

  const title = context.title || draft.subject.trim() || "New message";
  const totalBytes = draft.attachments
    .filter((a) => !a.error)
    .reduce((sum, a) => sum + a.size, 0);
  const uploading = draft.attachments.some((a) => a.progress < 100 && !a.error);

  const discard = () => {
    localStorage.removeItem(key);
    setDraft(emptyDraft());
    setConfirmDiscard(false);
    close();
  };

  if (mode === "minimized") {
    return (
      <div
        className="fixed bottom-0 right-4 z-50 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-t-xl shadow-[var(--ky-shadow-xl)] sm:right-6"
        role="dialog"
        aria-label={title}
      >
        <div className="flex h-11 items-center gap-1 bg-[var(--ky-bg-sidebar)] pl-3 pr-1 text-white">
          <button
            type="button"
            onClick={() => setMode("normal")}
            className="min-w-0 flex-1 truncate text-left text-sm font-medium outline-none focus-visible:underline"
          >
            {title}
          </button>
          <button
            type="button"
            className={BAR_BUTTON}
            onClick={() => setMode("normal")}
            aria-label="Restore"
          >
            <Maximize2 aria-hidden className="!size-3.5" />
          </button>
          <button
            type="button"
            className={BAR_BUTTON}
            onClick={close}
            aria-label="Close (draft is saved)"
          >
            <X aria-hidden />
          </button>
        </div>
      </div>
    );
  }

  const maximized = mode === "maximized";
  const panel = (
    <div
      ref={windowRef}
      role="dialog"
      aria-modal={maximized || undefined}
      aria-label={title}
      onDragEnter={(e) => {
        if (e.dataTransfer.types.includes("Files")) setDragging(true);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node))
          setDragging(false);
      }}
      onDrop={onDrop}
      className={cn(
        "ky-compose fixed z-50 flex flex-col overflow-hidden bg-[var(--ky-bg-surface)] text-[var(--ky-text)] shadow-[var(--ky-shadow-xl)] ring-1 ring-[var(--ky-border)]",
        // Phones: full screen. Larger: Gmail-style window bottom-right, or centred when maximised.
        "inset-0 sm:inset-auto",
        maximized
          ? "sm:left-1/2 sm:top-1/2 sm:h-[min(88dvh,900px)] sm:w-[min(1040px,92vw)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
          : "sm:bottom-0 sm:right-6 sm:h-[min(620px,calc(100dvh-4.5rem))] sm:w-[540px] sm:rounded-t-2xl",
      )}
    >
      {/* Title bar */}
      <div className="flex h-11 shrink-0 items-center gap-1 bg-[var(--ky-bg-sidebar)] pl-4 pr-1.5 text-white">
        <p className="min-w-0 flex-1 truncate text-sm font-medium">{title}</p>
        <button
          type="button"
          className={cn(BAR_BUTTON, "max-sm:hidden")}
          onClick={() => setMode("minimized")}
          aria-label="Minimise"
          title="Minimise (Esc)"
        >
          <Minus aria-hidden />
        </button>
        <button
          type="button"
          className={cn(BAR_BUTTON, "max-sm:hidden")}
          onClick={() => setMode(maximized ? "normal" : "maximized")}
          aria-label={maximized ? "Exit full screen" : "Full screen"}
          title={maximized ? "Exit full screen" : "Full screen"}
        >
          {maximized ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
        </button>
        <button
          type="button"
          className={BAR_BUTTON}
          onClick={close}
          aria-label="Close (draft is saved)"
          title="Close (draft is saved)"
        >
          <X aria-hidden />
        </button>
      </div>

      {/* Header rows keep their height; the editor below takes what is left. */}
      <div className="max-h-[45%] shrink-0 overflow-y-auto">
        <FromRow
          accountId={accountId ?? ""}
          open={open}
          fallbackName={fromLabel || "Kyra"}
          replyTo={user?.email}
        />

        <RecipientField
          id="compose-to"
          label="To"
          value={draft.to}
          onChange={(to) => {
            setDraft({ to });
            setProblems((p) => (p ? { ...p, to: undefined } : p));
          }}
          autoFocus={!draft.to.length}
          invalid={!!problems?.to}
          trailing={
            <>
              {!showCc && (
                <button
                  type="button"
                  onClick={() => setShowCc(true)}
                  className="rounded-md px-1.5 py-1 text-sm text-[var(--ky-text-secondary)] outline-none hover:text-[var(--ky-text)] hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                >
                  Cc
                </button>
              )}
              {!showBcc && (
                <button
                  type="button"
                  onClick={() => setShowBcc(true)}
                  className="rounded-md px-1.5 py-1 text-sm text-[var(--ky-text-secondary)] outline-none hover:text-[var(--ky-text)] hover:underline focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                >
                  Bcc
                </button>
              )}
            </>
          }
        />
        {showCc && (
          <RecipientField
            id="compose-cc"
            label="Cc"
            value={draft.cc}
            onChange={(cc) => setDraft({ cc })}
            autoFocus={!draft.cc.length}
          />
        )}
        {showBcc && (
          <RecipientField
            id="compose-bcc"
            label="Bcc"
            value={draft.bcc}
            onChange={(bcc) => setDraft({ bcc })}
            autoFocus={!draft.bcc.length}
          />
        )}

        <div
          className={cn(
            "flex items-center border-b border-[var(--ky-border)] px-4",
            problems?.subject && "bg-[var(--ky-danger-bg)]",
          )}
        >
          <input
            ref={subjectRef}
            value={draft.subject}
            maxLength={250}
            onChange={(e) => {
              setDraft({ subject: e.target.value });
              setProblems((p) => (p ? { ...p, subject: undefined } : p));
            }}
            placeholder="Subject"
            aria-label="Subject"
            aria-invalid={!!problems?.subject}
            className="h-11 w-full bg-transparent text-sm font-medium text-[var(--ky-text)] outline-none placeholder:font-normal placeholder:text-[var(--ky-text-disabled)]"
          />
        </div>

        {restoredDraft && (
          <p className="flex items-center gap-2 border-b border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-4 py-1.5 text-xs text-[var(--ky-text-secondary)]">
            Your unsent draft is back.
            <button
              type="button"
              onClick={() => setConfirmDiscard(true)}
              className="font-medium text-[var(--ky-primary-text)] hover:underline"
            >
              Start over
            </button>
          </p>
        )}
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col">
        {showAi && (
          <div className="min-h-0 shrink overflow-y-auto">
            <AiAssist
              accountId={accountId}
              leadId={context.leadId}
              subject={draft.subject}
              html={draft.html}
              onClose={() => setShowAi(false)}
              onInsert={(r) => {
                setDraft({
                  html: r.html,
                  subject: draft.subject.trim() ? draft.subject : r.subject,
                });
                setShowAi(false);
              }}
            />
          </div>
        )}
        <ReactQuill
          ref={quillRef}
          key={session}
          theme="snow"
          value={draft.html}
          onChangeSelection={(range) => {
            if (range) lastRange.current = range;
          }}
          onChange={(html) => {
            setDraft({ html });
            setProblems((p) => (p ? { ...p, html: undefined } : p));
          }}
          modules={modules}
          placeholder="Write your message… Use {{name}} for the recipient's name."
          className={cn(
            "ky-compose-editor min-h-24 flex-1",
            !showFormat && "ky-compose-plain",
          )}
        />

        {signatures && (signature || signatures.length > 0) && (
          <SignatureStrip
            accountId={accountId ?? ""}
            signatures={signatures}
            current={signature}
            onPick={(id) => setDraft({ signatureId: id })}
          />
        )}
        {signatures && !signatures.length && (
          <p className="shrink-0 px-4 pb-1 text-xs text-[var(--ky-text-secondary)]">
            <Link
              to={emailPaths(accountId ?? "").signatures}
              className="inline-flex items-center gap-1 hover:text-[var(--ky-primary-text)] hover:underline"
            >
              <PenLine className="size-3.5" aria-hidden /> Add a signature
            </Link>
          </p>
        )}

        {draft.attachments.length > 0 && (
          <ul
            className="flex max-h-32 shrink-0 flex-wrap gap-2 overflow-y-auto px-4 py-2"
            aria-label="Attachments"
          >
            {draft.attachments.map((a) => (
              <li
                key={a.id}
                className={cn(
                  "relative flex w-[15rem] max-w-full items-center gap-2.5 overflow-hidden rounded-xl border bg-[var(--ky-bg-surface)] py-2 pl-2.5 pr-1.5 [&_svg]:size-5",
                  a.error
                    ? "border-[var(--ky-danger)]"
                    : "border-[var(--ky-border)]",
                )}
              >
                {a.error ? (
                  <CircleAlert
                    aria-hidden
                    className="text-[var(--ky-danger)]"
                  />
                ) : (
                  fileIcon(a.name)
                )}
                <span className="min-w-0 flex-1">
                  <span
                    className="block truncate text-sm font-medium"
                    title={a.name}
                  >
                    {a.name}
                  </span>
                  <span
                    className={cn(
                      "block text-xs",
                      a.error
                        ? "text-[var(--ky-danger)]"
                        : "text-[var(--ky-text-secondary)]",
                    )}
                  >
                    {a.error
                      ? a.error
                      : a.progress < 100
                        ? `Uploading… ${a.progress}%`
                        : formatBytes(a.size)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      attachments: draft.attachments.filter(
                        (x) => x.id !== a.id,
                      ),
                    })
                  }
                  className="grid size-7 shrink-0 place-items-center rounded-md text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] [&_svg]:!size-4"
                  aria-label={`Remove ${a.name}`}
                >
                  <X aria-hidden />
                </button>
                {a.progress < 100 && !a.error && (
                  <span
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[var(--ky-bg-surface-sunken)]"
                    aria-hidden
                  >
                    <span
                      className="block h-full bg-[var(--ky-brand-solid)] transition-[width]"
                      style={{ width: `${a.progress}%` }}
                    />
                  </span>
                )}
              </li>
            ))}
            <li className="flex items-end pb-1 text-xs text-[var(--ky-text-secondary)]">
              {formatBytes(totalBytes)} of 7 MB
            </li>
          </ul>
        )}

        {dragging && (
          <div className="pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-2xl border-2 border-dashed border-[var(--ky-brand-solid)] bg-[color-mix(in_oklab,var(--ky-bg-surface)_88%,transparent)]">
            <span className="flex flex-col items-center gap-2 text-sm font-medium text-[var(--ky-primary-text)]">
              <UploadCloud className="size-8" aria-hidden />
              Drop files to attach
            </span>
          </div>
        )}
      </div>

      {problems &&
        (problems.html ||
          problems.attachments ||
          problems.to ||
          problems.subject) && (
          <p
            role="alert"
            className="flex items-center gap-2 border-t border-[var(--ky-border)] bg-[var(--ky-danger-bg)] px-4 py-2 text-sm text-[var(--ky-danger)]"
          >
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {problems.to ||
              problems.subject ||
              problems.html ||
              problems.attachments}
          </p>
        )}

      {confirmDiscard && (
        <div
          role="alertdialog"
          aria-label="Discard draft?"
          className="flex flex-wrap items-center gap-2 border-t border-[var(--ky-border)] bg-[var(--ky-danger-bg)] px-4 py-2.5"
        >
          <p className="flex-1 text-sm text-[var(--ky-text)]">
            Discard this draft? This can't be undone.
          </p>
          <KyraButton
            size="sm"
            variant="ghost"
            onClick={() => setConfirmDiscard(false)}
          >
            Keep
          </KyraButton>
          <KyraButton size="sm" variant="danger-solid" onClick={discard}>
            Discard
          </KyraButton>
        </div>
      )}

      {/* Footer */}
      <div className="flex shrink-0 items-center gap-1 border-t border-[var(--ky-border)] px-3 py-2.5">
        <div className="flex">
          <button
            type="button"
            onClick={() => send()}
            disabled={uploading}
            title="Send (Ctrl + Enter)"
            className="inline-flex h-10 items-center gap-2 rounded-l-xl bg-[var(--ky-brand-solid)] pl-4 pr-3.5 text-sm font-medium text-[var(--ky-brand-on-solid)] outline-none transition-colors hover:bg-[var(--ky-primary-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Send className="size-4" aria-hidden />
            )}
            Send
          </button>
          <ScheduleMenu
            disabled={uploading}
            onSchedule={(when) => send(when)}
          />
        </div>

        <div className="ml-1 flex min-w-0 items-center overflow-x-auto [scrollbar-width:none]">
          <FooterButton
            label="Formatting"
            pressed={showFormat}
            onClick={() => setShowFormat((v) => !v)}
          >
            <Type aria-hidden />
          </FooterButton>
          <FooterButton
            label="Attach files (7 MB total)"
            onClick={() => fileInput.current?.click()}
          >
            <Paperclip aria-hidden />
          </FooterButton>
          <InsertTools
            className="[&_button]:size-9"
            onEmoji={insertText}
            onPicture={(f) => void insertPicture(f)}
            uploading={picturing}
            onLink={() => {
              const c = caret();
              setLinkText(c && c.r.length ? c.q.getText(c.r.index, c.r.length) : "");
              setLinkOpen(true);
            }}
            onDrive={() => setDriveOpen(true)}
          />
          <TemplateButton
            accountId={accountId}
            draft={draft}
            onPick={(t) =>
              setDraft({
                subject: draft.subject.trim()
                  ? draft.subject
                  : (t.subject ?? ""),
                html: t.html ?? "",
              })
            }
          />
          <button
            type="button"
            onClick={() => setShowAi((v) => !v)}
            aria-pressed={showAi}
            className="ml-1 inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-medium text-[#7c3aed] outline-none transition-colors hover:bg-[color-mix(in_oklab,#7c3aed_10%,transparent)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] aria-pressed:bg-[color-mix(in_oklab,#7c3aed_14%,transparent)] dark:text-[#a78bfa] [&_svg]:size-4"
          >
            <Sparkles aria-hidden />
            <span className="max-[400px]:sr-only">Write with AI</span>
          </button>
        </div>

        <span className="ml-auto flex items-center gap-1">
          <FooterButton
            label="Discard draft"
            onClick={() =>
              isDraftEmpty(draft) && !draft.to.length
                ? discard()
                : setConfirmDiscard(true)
            }
          >
            <Trash2 aria-hidden />
          </FooterButton>
        </span>
        <LinkDialog open={linkOpen} onOpenChange={setLinkOpen} initialText={linkText} onInsert={(t, u) => insertLink(t, u)} />
        <DriveDialog open={driveOpen} onOpenChange={setDriveOpen} onInsert={(n, u) => insertLink(n, u, "📎 ")} />
        <input
          ref={fileInput}
          type="file"
          multiple
          accept={ATTACHMENT_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            if (e.target.files?.length) void addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
    </div>
  );

  return maximized ? (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/40 max-sm:hidden"
        onClick={() => setMode("normal")}
        aria-hidden
      />
      {panel}
    </>
  ) : (
    panel
  );
}

/** The signature under the message, with a menu to switch, remove or manage signatures. */
function SignatureStrip({
  accountId,
  signatures,
  current,
  onPick,
}: {
  accountId: string;
  signatures: TSignature[];
  current: TSignature | null;
  onPick: (id: string | null) => void;
}) {
  return (
    <div className="max-h-28 shrink-0 overflow-y-auto px-4 pb-2">
      <div className="flex items-center gap-2 text-xs text-[var(--ky-text-secondary)]">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
              aria-label={current ? `Signature: ${current.name}. Change` : "No signature. Add one"}
            >
              <PenLine className="size-3.5" aria-hidden />
              {current ? current.name : "No signature"}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-56 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)]">
            <DropdownMenuLabel className="text-xs font-normal text-[var(--ky-text-secondary)]">Signature</DropdownMenuLabel>
            {signatures.map((sig) => (
              <DropdownMenuItem key={sig.id} onSelect={() => onPick(sig.id)} className="justify-between">
                <span className="truncate">{sig.name}</span>
                {sig.id === current?.id && <span className="text-xs text-[var(--ky-primary-text)]">In use</span>}
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem onSelect={() => onPick(null)}>No signature</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to={emailPaths(accountId).signatures}>
                <Settings2 className="size-4" aria-hidden /> Manage signatures
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to={emailPaths(accountId).signatures}>
                <Plus className="size-4" aria-hidden /> New signature
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {current && (
        <div
          className="ky-compose-signature mt-1 border-l-2 border-[var(--ky-border)] pl-3 text-sm text-[var(--ky-text-secondary)] [&_a]:text-[var(--ky-primary-text)] [&_img]:max-h-16 [&_img]:max-w-[12rem] [&_p]:m-0"
          // Sanitized: allowlisted tags, safe links and pictures only.
          dangerouslySetInnerHTML={{ __html: sanitizeHtml(current.html) }}
        />
      )}
    </div>
  );
}

function FooterButton({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={ICON_BUTTON}
    >
      {children}
    </button>
  );
}

function TemplateButton({
  accountId,
  draft,
  onPick,
}: {
  accountId: string;
  draft: TComposeDraft;
  onPick: (t: TEmailTemplate) => void;
}) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<TEmailTemplate[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState<TEmailTemplate | null>(null);
  const hasText = !!draft.html.replace(/<[^>]*>/g, "").trim();

  // Reload each time it opens, so a template made a moment ago shows up.
  useEffect(() => {
    if (!open) {
      setList(null);
      setError("");
      return;
    }
    composeApi
      .templates(accountId)
      .then((res) => setList((res.data?.docs ?? []) as TEmailTemplate[]))
      .catch((e: ApiError) =>
        setError(e?.message || "Couldn't load templates."),
      );
  }, [open, accountId]);

  const shown = (list ?? []).filter((t) =>
    `${t.name} ${t.subject ?? ""}`
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const pick = (t: TEmailTemplate) => {
    if (hasText && !pending) return setPending(t);
    onPick(t);
    setPending(null);
    setOpen(false);
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setPending(null);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Insert template"
          title="Insert template"
          className={ICON_BUTTON}
        >
          <LayoutTemplate aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        sideOffset={8}
        className="w-80 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-2 text-[var(--ky-text)]"
      >
        {pending ? (
          <div className="grid gap-3 p-2">
            <p className="text-sm">
              Replace your message with{" "}
              <span className="font-medium">“{pending.name}”</span>?
            </p>
            <div className="flex justify-end gap-2">
              <KyraButton
                size="sm"
                variant="ghost"
                onClick={() => setPending(null)}
              >
                Cancel
              </KyraButton>
              <KyraButton size="sm" onClick={() => pick(pending)}>
                Replace
              </KyraButton>
            </div>
          </div>
        ) : (
          <>
            <p className="px-2 pb-2 pt-1 text-xs font-medium text-[var(--ky-text-secondary)]">
              Email templates
            </p>
            {(list?.length ?? 0) > 3 && (
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search templates"
                aria-label="Search templates"
                className="mb-2 h-9 w-full rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 text-sm outline-none focus:border-[var(--ky-brand-solid)] focus:ring-2 focus:ring-[var(--ky-ring)]"
              />
            )}
            {error ? (
              <p className="px-2 py-3 text-sm text-[var(--ky-danger)]">
                {error}
              </p>
            ) : !list ? (
              <p className="flex items-center gap-2 px-2 py-3 text-sm text-[var(--ky-text-secondary)]">
                <Loader2 className="size-4 animate-spin" aria-hidden /> Loading
                templates…
              </p>
            ) : shown.length === 0 ? (
              list.length ? (
                <p className="px-2 py-3 text-sm text-[var(--ky-text-secondary)]">
                  No templates match.
                </p>
              ) : (
                <div className="grid justify-items-start gap-2 px-2 py-3">
                  <p className="text-sm text-[var(--ky-text-secondary)]">
                    No templates yet. Save an email once and reuse it here.
                  </p>
                  <KyraButton asChild size="sm" variant="secondary">
                    <Link
                      to={`${emailPaths(accountId).templates}?new=1`}
                      onClick={() => setOpen(false)}
                    >
                      <Plus aria-hidden /> Create a template
                    </Link>
                  </KyraButton>
                </div>
              )
            ) : (
              <ul
                className="max-h-64 overflow-y-auto"
                role="listbox"
                aria-label="Email templates"
              >
                {shown.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => pick(t)}
                      className="flex w-full flex-col rounded-lg px-2 py-2 text-left outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:bg-[var(--ky-bg-surface-sunken)]"
                    >
                      <span className="truncate text-sm font-medium">
                        {t.name}
                      </span>
                      {t.subject && (
                        <span className="truncate text-xs text-[var(--ky-text-secondary)]">
                          {t.subject}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

/**
 * The From line. Says plainly when mail goes out from the shared address, and offers
 * "Send from your own email" (domain setup on the Deliverability page) until it's connected.
 */
function FromRow({
  accountId,
  open,
  fallbackName,
  replyTo,
}: {
  accountId: string;
  open: boolean;
  fallbackName: string;
  replyTo?: string;
}) {
  const [info, setInfo] = useState<TSenderInfo | null>(null);
  useEffect(() => {
    if (!open || !accountId || info) return;
    let live = true;
    composeApi
      .sender(accountId)
      .then((r) => live && setInfo(r.data.doc ?? null))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [open, accountId, info]);

  const setupLink = info?.domain ? `${emailPaths(accountId).deliverability}?domain=${encodeURIComponent(info.domain)}` : emailPaths(accountId).deliverability;
  const muted = "text-[var(--ky-text-secondary)]";
  const link = "font-medium text-[var(--ky-brand-solid)] hover:underline";

  return (
    <div className="border-b border-[var(--ky-border)] px-4 py-2 text-sm">
      <div className="flex items-center gap-2">
        <span className={cn("w-10 shrink-0", muted)}>From</span>
        <span className="min-w-0 flex-1 truncate">
          <span className="font-medium">{info?.fromName || fallbackName}</span>
          {info && <span className={muted}> &lt;{info.fromEmail}&gt;</span>}
          {info?.status === "connected" ? (
            <BadgeCheck className="ml-1 inline size-4 align-[-3px] text-[var(--ky-success)]" aria-label="Your own address is connected" />
          ) : (
            (info?.replyTo || replyTo) && <span className={muted}> · replies go to {info?.replyTo || replyTo}</span>
          )}
        </span>
      </div>
      {info && info.status !== "connected" && info.status !== "unknown" && (
        <p className={cn("mt-1 flex items-start gap-1.5 pl-12 text-xs", muted)} role="note">
          <CircleAlert className="mt-px size-3.5 shrink-0 text-[var(--ky-warning)]" aria-hidden />
          <span>
            {info.status === "pending" ? (
              <>
                {info.domain} is waiting for its DNS records, so this goes from {info.sharedEmail} for now.{" "}
                <Link to={setupLink} className={link}>
                  Finish setup
                </Link>
              </>
            ) : info.status === "personal" ? (
              <>Personal addresses like {info.domain} can't send through Kyra, so people see {info.sharedEmail}. Replies still come to you.</>
            ) : (
              <>
                People see &ldquo;{info.fromName}&rdquo; &lt;{info.sharedEmail}&gt;.{" "}
                <Link to={setupLink} className={link}>
                  Send from your own email
                </Link>
              </>
            )}
          </span>
        </p>
      )}
    </div>
  );
}
