import { ClipboardPaste, FileSpreadsheet, Link2, Sheet as SheetIcon, Upload, Users, X } from "lucide-react";
import { useRef, useState } from "react";
import { FaGoogleDrive } from "react-icons/fa";

import { KyraButton, KyraSelectField } from "@/components/kyra";
import { contactStatusOptions, sourceOptions } from "@/constants/dropdown.constant";
import { cn } from "@/lib/utils";
import type { ApiError } from "@/types";

import { emailPlusApi, type TImportPreview, type TImportResult, type TSheetMapping } from "../services/email-plus.api";
import { INPUT, MUTED, num } from "../ui/email-ui";

type TSource = "file" | "sheet" | "paste" | "contacts";
const SOURCES: { key: TSource; label: string; icon: typeof Upload }[] = [
  { key: "file", label: "Upload file", icon: Upload },
  { key: "sheet", label: "Google Sheet", icon: SheetIcon },
  { key: "paste", label: "Paste", icon: ClipboardPaste },
  { key: "contacts", label: "From contacts", icon: Users },
];
const MAX_MB = 10;

/**
 * Adds people to a group from an Excel/CSV file, a Google Sheet link, pasted text or CRM contacts.
 * Files and sheets show their columns first so the right one is used as the email.
 */
export function GroupImport({ accountId, groupId, onDone, initial = "file" }: { accountId: string; groupId: string; onDone: (r: TImportResult) => void; initial?: TSource }) {
  const [source, setSource] = useState<TSource>(initial);
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [filters, setFilters] = useState<{ source: string; status: string }>({ source: "", status: "subscribed" });
  const [preview, setPreview] = useState<TImportPreview | null>(null);
  const [mapping, setMapping] = useState<TSheetMapping | null>(null);
  const [busy, setBusy] = useState<"" | "reading" | "importing">("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<TImportResult | null>(null);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = (next?: TSource) => {
    setPreview(null);
    setMapping(null);
    setError("");
    setResult(null);
    if (next) setSource(next);
  };

  const read = async (target?: File) => {
    setError("");
    setResult(null);
    setBusy("reading");
    try {
      const res = source === "file" || target ? await emailPlusApi.previewFile(accountId, (target ?? file)!) : await emailPlusApi.previewSheet(accountId, url.trim());
      setPreview(res.data.doc);
      setMapping(res.data.doc.mapping);
    } catch (e) {
      setPreview(null);
      setError((e as ApiError)?.message || "Couldn't read it.");
    } finally {
      setBusy("");
    }
  };

  const choose = (f?: File | null) => {
    if (!f) return;
    if (!/\.(csv|xlsx|txt|tsv)$/i.test(f.name)) return setError("Use a .csv or .xlsx file. Old .xls files: open in Excel and Save As .xlsx.");
    if (f.size > MAX_MB * 1024 * 1024) return setError(`Files up to ${MAX_MB} MB. Split it into smaller files.`);
    setFile(f);
    void read(f);
  };

  const finish = (r: TImportResult) => {
    setResult(r);
    setPreview(null);
    setMapping(null);
    setFile(null);
    setText("");
    onDone(r);
  };

  const run = async () => {
    setError("");
    setBusy("importing");
    try {
      let r: TImportResult;
      if (source === "file") r = (await emailPlusApi.importFile(accountId, groupId, file!, mapping!)).data.doc;
      else if (source === "sheet") r = (await emailPlusApi.importSheet(accountId, groupId, url.trim(), mapping!)).data.doc;
      else if (source === "paste") r = (await emailPlusApi.importPaste(accountId, groupId, text)).data.doc;
      else {
        const f: Record<string, string> = {};
        if (filters.source) f.source = filters.source;
        if (filters.status) f.status = filters.status;
        r = (await emailPlusApi.importContacts(accountId, groupId, { filters: f })).data.doc;
      }
      finish(r);
    } catch (e) {
      setError((e as ApiError)?.message || "The import didn't finish. Try again.");
    } finally {
      setBusy("");
    }
  };

  const colOptions = (optional: boolean) => [...(optional ? [{ label: "None", value: "" }] : []), ...(preview?.columns ?? []).map((c, i) => ({ label: c || `Column ${i + 1}`, value: String(i) }))];
  const setCol = (key: keyof TSheetMapping, v: string) => mapping && setMapping({ ...mapping, [key]: v === "" ? null : Number(v) } as TSheetMapping);
  const pastedCount = text.split(/[\n,;]+/).filter((l) => /@/.test(l)).length;

  return (
    <div>
      <div role="tablist" aria-label="Add people from" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {SOURCES.map((s) => (
          <button
            key={s.key}
            type="button"
            role="tab"
            aria-selected={source === s.key}
            onClick={() => reset(s.key)}
            className={cn(
              "flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
              source === s.key ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "border-[var(--ky-border)] text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]",
            )}
          >
            <s.icon className="size-4" aria-hidden /> {s.label}
          </button>
        ))}
      </div>

      <div className="mt-5 space-y-4">
        {source === "file" && !preview && (
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              choose(e.dataTransfer.files?.[0]);
            }}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--ky-ring)]",
              drag ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)]" : "border-[var(--ky-border)] hover:border-[var(--ky-border-strong)]",
            )}
          >
            <FileSpreadsheet className="size-8 text-[var(--ky-primary-text)]" aria-hidden />
            <span className="mt-3 text-sm font-semibold text-[var(--ky-text)]">{busy === "reading" ? "Reading the file…" : "Drop an Excel or CSV file here, or click to choose"}</span>
            <span className={cn("mt-1 text-xs", MUTED)}>.xlsx or .csv · up to {MAX_MB} MB and 100,000 rows · first sheet is used</span>
            <input ref={inputRef} type="file" accept=".csv,.xlsx,.txt,.tsv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" onChange={(e) => choose(e.target.files?.[0])} />
          </label>
        )}

        {source === "sheet" && !preview && (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (url.trim()) void read();
            }}
          >
            <label htmlFor="gi-url" className="text-sm font-medium text-[var(--ky-text)]">
              Google Sheet link
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
                <input id="gi-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" className={cn(INPUT, "pl-9")} />
              </div>
              <KyraButton type="submit" disabled={!url.trim()} loading={busy === "reading"} loadingText="Reading…">
                Read sheet
              </KyraButton>
            </div>
            <p className={cn("flex items-start gap-2 text-xs", MUTED)}>
              <FaGoogleDrive className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              In Google Sheets choose Share › General access › Anyone with the link (Viewer). The tab open in your link is the one imported.
            </p>
          </form>
        )}

        {source === "paste" && (
          <div className="space-y-2">
            <label htmlFor="gi-paste" className="text-sm font-medium text-[var(--ky-text)]">
              Email addresses
            </label>
            <textarea
              id="gi-paste"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={8}
              placeholder={"asha@example.com\nRahul Mehta <rahul@company.in>\npriya@example.com, Priya Shah"}
              className={cn(INPUT, "h-auto resize-y py-2 font-mono text-xs leading-relaxed")}
            />
            <p className={cn("text-xs", MUTED)}>One per line. “Name &lt;email&gt;” and “email, name” work too. Up to 5,000 at a time.{pastedCount > 0 && ` · ${num(pastedCount)} found`}</p>
          </div>
        )}

        {source === "contacts" && (
          <div className="space-y-3">
            <div className="grid gap-4 sm:grid-cols-2">
              <KyraSelectField
                id="gi-src"
                label="Source"
                options={[{ label: "Any source", value: "" }, { label: "Chatbot", value: "chatbot" }, ...sourceOptions]}
                value={filters.source}
                onValueChange={(v) => setFilters((f) => ({ ...f, source: v }))}
              />
              <KyraSelectField id="gi-status" label="Status" options={[{ label: "Any status", value: "" }, ...contactStatusOptions]} value={filters.status} onValueChange={(v) => setFilters((f) => ({ ...f, status: v }))} />
            </div>
            <p className={cn("text-xs", MUTED)}>Adds every contact with an email that matches. To pick people one by one, select them on the Contacts page and choose “Add to email group”.</p>
          </div>
        )}

        {preview && mapping && (
          <div className="space-y-4 rounded-2xl border border-[var(--ky-border)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[var(--ky-text)]">
                {num(preview.totalRows)} rows found {file && source === "file" && <span className={cn("font-normal", MUTED)}>in {file.name}</span>}
              </p>
              <KyraButton variant="ghost" size="sm" onClick={() => reset()}>
                <X aria-hidden /> Choose another
              </KyraButton>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KyraSelectField id="gi-email" label="Email column" options={colOptions(false)} value={String(mapping.email)} onValueChange={(v) => setCol("email", v)} />
              <KyraSelectField id="gi-name" label="Full name" options={colOptions(true)} value={mapping.name == null ? "" : String(mapping.name)} onValueChange={(v) => setCol("name", v)} />
              <KyraSelectField id="gi-first" label="First name" options={colOptions(true)} value={mapping.firstName == null ? "" : String(mapping.firstName)} onValueChange={(v) => setCol("firstName", v)} />
              <KyraSelectField id="gi-last" label="Last name" options={colOptions(true)} value={mapping.lastName == null ? "" : String(mapping.lastName)} onValueChange={(v) => setCol("lastName", v)} />
            </div>
            <div className="overflow-x-auto rounded-xl border border-[var(--ky-border)]">
              <table className="w-full min-w-[480px] text-xs">
                <caption className="sr-only">First rows of the sheet</caption>
                <thead>
                  <tr className="bg-[var(--ky-bg-surface-sunken)] text-left">
                    {preview.columns.map((c, i) => (
                      <th key={i} className={cn("whitespace-nowrap px-3 py-2 font-medium", i === mapping.email ? "text-[var(--ky-primary-text)]" : MUTED)}>
                        {c || `Column ${i + 1}`}
                        {i === mapping.email && " · email"}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.sample.map((row, r) => (
                    <tr key={r} className="border-t border-[var(--ky-border)]">
                      {preview.columns.map((_, i) => (
                        <td key={i} className={cn("max-w-[14rem] truncate whitespace-nowrap px-3 py-2", i === mapping.email ? "font-medium text-[var(--ky-text)]" : "text-[var(--ky-text-secondary)]")}>
                          {row[i] ?? ""}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={cn("text-xs", MUTED)}>Every column is kept, so you can export the list later exactly as you imported it. Duplicates and rows without a valid email are skipped.</p>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-[var(--ky-danger-bg)] px-4 py-3 text-sm text-[var(--ky-danger)]">
            {error}
          </p>
        )}
        {result && (
          <p role="status" className="rounded-xl bg-[var(--ky-success-bg)] px-4 py-3 text-sm text-[var(--ky-success)]">
            Added {num(result.added)} {result.added === 1 ? "person" : "people"}
            {result.duplicates > 0 && ` · ${num(result.duplicates)} already in the group`}
            {(result.skipped ?? 0) > 0 && ` · ${num(result.skipped)} rows without a valid email skipped`}.
          </p>
        )}

        {(preview || source === "paste" || source === "contacts") && (
          <div className="flex justify-end">
            <KyraButton onClick={() => void run()} loading={busy === "importing"} loadingText="Adding…" disabled={(source === "paste" && !pastedCount) || ((source === "file" || source === "sheet") && !mapping)}>
              <Upload aria-hidden />
              {source === "contacts" ? "Add matching contacts" : source === "paste" ? `Add ${pastedCount ? num(pastedCount) : ""} addresses` : `Import ${num(preview?.totalRows ?? 0)} rows`}
            </KyraButton>
          </div>
        )}
      </div>
    </div>
  );
}
