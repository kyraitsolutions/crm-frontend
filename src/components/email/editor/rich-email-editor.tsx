import { Code2, Eye, PenLine } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useId, useMemo, useRef, useState } from "react";
import ReactQuill from "react-quill-new";
import "react-quill-new/dist/quill.snow.css";

import { cn } from "@/lib/utils";
import { sanitizeHtml } from "@/utils/sanitize-html";
import type { ApiError } from "@/types";

import "../compose/compose.css";
import { inlineImageProblem, INLINE_IMAGE_TYPES, uploadInlineImage } from "./inline-image";
import { DriveDialog, InsertTools, LinkDialog } from "./insert-tools";

type TQuill = ReturnType<ReactQuill["getEditor"]>;

/** Designed HTML (tables, inline styles, full documents) that the visual editor would flatten. */
export const isDesignedHtml = (html: string) => /<table|\sstyle\s*=|<html|<body|<center/i.test(html);

const FORMAT_TOOLBAR = [
  [{ header: [1, 2, 3, false] }],
  ["bold", "italic", "underline", "strike"],
  [{ color: [] }, { background: [] }],
  [{ list: "ordered" }, { list: "bullet" }, { align: [] }],
  ["blockquote", "clean"],
];

/**
 * The email editor used on full pages (campaigns, templates, automations, signatures): formatting,
 * pictures uploaded to Kyra storage, emoji, links, Google Drive links, personal fields, and an HTML
 * view for designed templates. Light and dark come from the --ky-* tokens.
 */
export function RichEmailEditor({
  value,
  onChange,
  accountId,
  label,
  placeholder = "Write your email…",
  allowHtml = true,
  mergeTags = true,
  drive = true,
  invalid,
  describedBy,
  className,
  minHeight = "min-h-80",
}: {
  value: string;
  onChange: (html: string) => void;
  accountId: string;
  label: string;
  placeholder?: string;
  allowHtml?: boolean;
  mergeTags?: boolean;
  drive?: boolean;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
  minHeight?: string;
}) {
  const id = useId();
  const quillRef = useRef<ReactQuill>(null);
  const codeRef = useRef<HTMLTextAreaElement>(null);
  const lastRange = useRef<{ index: number; length: number } | null>(null);
  const [mode, setMode] = useState<"visual" | "html" | "preview">(() => (allowHtml && isDesignedHtml(value) ? "html" : "visual"));
  const [uploading, setUploading] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkText, setLinkText] = useState("");
  const [driveOpen, setDriveOpen] = useState(false);

  const quill = (): TQuill | null => quillRef.current?.getEditor() ?? null;
  /** Where to insert: the caret, or the last place the caret was, or the end. */
  const caret = (q: TQuill) => q.getSelection() ?? lastRange.current ?? { index: Math.max(0, q.getLength() - 1), length: 0 };

  const upload = useCallback(
    async (file: File, at?: number) => {
      const problem = inlineImageProblem(file);
      if (problem) return enqueueSnackbar(problem, { variant: "error" });
      setUploading(true);
      try {
        const url = await uploadInlineImage(accountId, file);
        const q = quill();
        if (!q) return;
        const index = at ?? caret(q).index;
        q.insertEmbed(index, "image", url, "user");
        q.setSelection(index + 1, 0, "user");
      } catch (e) {
        enqueueSnackbar((e as ApiError)?.message || "The picture didn't upload.", { variant: "error" });
      } finally {
        setUploading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [accountId],
  );
  const uploadRef = useRef(upload);
  uploadRef.current = upload;

  const modules = useMemo(
    () => ({
      toolbar: FORMAT_TOOLBAR,
      // Pasted or dropped pictures go to storage instead of being embedded as huge base64 text.
      uploader: {
        mimetypes: INLINE_IMAGE_TYPES,
        handler: (range: { index: number }, files: File[]) => {
          for (const file of files) void uploadRef.current(file, range.index);
        },
      },
    }),
    [],
  );

  const insertCode = (text: string) => {
    const el = codeRef.current;
    if (!el) return onChange(value + text);
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? start;
    onChange(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + text.length, start + text.length);
    });
  };

  const insertText = (text: string) => {
    if (mode !== "visual") return insertCode(text);
    const q = quill();
    if (!q) return;
    const r = caret(q);
    q.insertText(r.index, text, "user");
    q.setSelection(r.index + text.length, 0, "user");
  };

  const insertLink = (text: string, url: string, prefix = "") => {
    if (mode !== "visual") {
      const safe = text.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c] as string);
      return insertCode(`<a href="${url.replace(/"/g, "&quot;")}">${prefix}${safe}</a>`);
    }
    const q = quill();
    if (!q) return;
    const r = caret(q);
    const selected = r.length ? q.getText(r.index, r.length) : "";
    if (r.length && selected === text) {
      q.formatText(r.index, r.length, "link", url, "user");
      q.setSelection(r.index + r.length, 0, "user");
      return;
    }
    if (r.length) q.deleteText(r.index, r.length, "user");
    const shown = prefix + text;
    q.insertText(r.index, shown, { link: url }, "user");
    q.insertText(r.index + shown.length, " ", { link: false }, "user");
    q.setSelection(r.index + shown.length + 1, 0, "user");
  };

  const openLink = () => {
    const q = mode === "visual" ? quill() : null;
    const r = q ? caret(q) : null;
    setLinkText(q && r?.length ? q.getText(r.index, r.length) : "");
    setLinkOpen(true);
  };

  const switchTo = (next: "visual" | "html" | "preview") => {
    if (next === "visual" && mode !== "visual" && isDesignedHtml(value)) {
      const ok = window.confirm("This email has a custom design. The visual editor keeps the text but may drop the layout and colours. Switch anyway?");
      if (!ok) return;
    }
    setMode(next);
  };

  const tabs: { key: "visual" | "html" | "preview"; label: string; icon: typeof Eye }[] = [
    { key: "visual", label: "Write", icon: PenLine },
    { key: "html", label: "HTML", icon: Code2 },
    { key: "preview", label: "Preview", icon: Eye },
  ];

  return (
    <div className={cn("overflow-hidden rounded-xl border bg-[var(--ky-bg-surface)]", invalid ? "border-[var(--ky-danger)]" : "border-[var(--ky-border)]", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ky-border)] px-2 py-1.5">
        <InsertTools
          onEmoji={insertText}
          onPicture={mode === "preview" ? undefined : (f) => void upload(f)}
          uploading={uploading}
          onLink={openLink}
          onDrive={drive ? () => setDriveOpen(true) : undefined}
          onMergeTag={mergeTags ? insertText : undefined}
        />
        {allowHtml && (
          <div role="tablist" aria-label="Editor view" className="flex rounded-lg bg-[var(--ky-bg-surface-sunken)] p-0.5">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={mode === t.key}
                onClick={() => switchTo(t.key)}
                className={cn(
                  "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                  mode === t.key ? "bg-[var(--ky-bg-surface)] text-[var(--ky-text)] shadow-[var(--ky-shadow-xs)]" : "text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
                )}
              >
                <t.icon className="size-3.5" aria-hidden />
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {mode === "visual" && (
        <ReactQuill
          ref={quillRef}
          theme="snow"
          value={value}
          onChange={(html) => onChange(html === "<p><br></p>" ? "" : html)}
          onChangeSelection={(range) => {
            if (range) lastRange.current = range;
          }}
          modules={modules}
          placeholder={placeholder}
          className={cn("ky-compose-editor ky-rich-editor", minHeight)}
          aria-label={label}
        />
      )}
      {mode === "html" && (
        <textarea
          ref={codeRef}
          id={`${id}-html`}
          aria-label={`${label} (HTML)`}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          spellCheck={false}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="<p>Paste or write HTML…</p>"
          className={cn("block w-full resize-y bg-[var(--ky-bg-surface)] p-4 font-mono text-xs leading-relaxed text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-disabled)]", minHeight)}
        />
      )}
      {mode === "preview" && <EmailPreviewFrame html={value} className={minHeight} />}

      <LinkDialog open={linkOpen} onOpenChange={setLinkOpen} initialText={linkText} onInsert={(t, u) => insertLink(t, u)} />
      <DriveDialog open={driveOpen} onOpenChange={setDriveOpen} onInsert={(n, u) => insertLink(n, u, "📎 ")} />
    </div>
  );
}

const QL_SIZE: Record<string, string> = { small: "font-size:0.85em", large: "font-size:1.5em", huge: "font-size:2.25em" };

/** The editor's ql-* classes as inline styles, the same way the server saves them. */
export function inlineQuillClasses(html: string): string {
  if (!/class="[^"]*ql-/.test(html) || typeof DOMParser === "undefined") return html;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  doc.body.querySelectorAll<HTMLElement>("[class*='ql-']").forEach((el) => {
    const styles: string[] = [];
    for (const cls of Array.from(el.classList)) {
      const m = /^ql-(size|align|indent)-(\w+)$/.exec(cls);
      if (!m) continue;
      if (m[1] === "size" && QL_SIZE[m[2]]) styles.push(QL_SIZE[m[2]]);
      if (m[1] === "align") styles.push(`text-align:${m[2]}`);
      if (m[1] === "indent") styles.push(`padding-left:${Number(m[2]) * 3}em`);
      el.classList.remove(cls);
    }
    if (styles.length) el.setAttribute("style", [el.getAttribute("style"), ...styles].filter(Boolean).join(";"));
  });
  return doc.body.innerHTML;
}

/**
 * Shows an email the way an inbox would: on white, in a sandboxed frame (no scripts), sanitized.
 * Emails are white in almost every client, so the preview stays white in dark mode too.
 */
export function EmailPreviewFrame({ html, className, title = "Email preview" }: { html: string; className?: string; title?: string }) {
  const doc = useMemo(
    () =>
      `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>body{margin:0;padding:24px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#1f2937;background:#fff;word-break:break-word}img{max-width:100%;height:auto}a{color:#2563eb}</style></head><body>${
        sanitizeHtml(inlineQuillClasses(html)) || '<p style="color:#9ca3af">Nothing to preview yet.</p>'
      }</body></html>`,
    [html],
  );
  return <iframe title={title} sandbox="allow-popups" srcDoc={doc} className={cn("block w-full border-0 bg-white", className)} />;
}
