import { PenLine, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useId, useState } from "react";

import { EmailPreviewFrame, RichEmailEditor } from "@/components/email/editor/rich-email-editor";
import { KyraButton, KyraCheckbox } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { emailPlusApi, type TSignature } from "./services/email-plus.api";
import { CARD, DIALOG, EmailPage, EmptyState, ErrorBanner, INPUT, MUTED, PageHeader, Pill, Skeleton } from "./ui/email-ui";

const STARTER = (name: string, company: string) =>
  `<p><strong>${name || "Your name"}</strong><br>${company || "Your company"}</p><p>📞 +91 00000 00000 · <a href="https://kyracrm.com">yourcompany.com</a></p>`;

/** Email signatures: the footer added under emails you write in Kyra, like Gmail's. Yours only. */
export default function SignaturesPage() {
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const [list, setList] = useState<TSignature[] | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [editing, setEditing] = useState<TSignature | "new" | null>(null);

  const load = useCallback(async () => {
    if (!accountId) return;
    setState("loading");
    try {
      setList((await emailPlusApi.signatures(accountId)).data.docs ?? []);
      setState("ready");
    } catch {
      setState("error");
    }
  }, [accountId]);
  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (s: TSignature) => {
    if (!window.confirm(`Delete the signature “${s.name}”?`)) return;
    try {
      await emailPlusApi.deleteSignature(accountId, s.id);
      enqueueSnackbar("Signature deleted", { variant: "success" });
      await load();
    } catch (e) {
      enqueueSnackbar((e as ApiError)?.message || "Couldn't delete it.", { variant: "error" });
    }
  };
  const makeDefault = async (s: TSignature) => {
    try {
      await emailPlusApi.updateSignature(accountId, s.id, { isDefault: true });
      enqueueSnackbar(`“${s.name}” is now your default`, { variant: "success" });
      await load();
    } catch (e) {
      enqueueSnackbar((e as ApiError)?.message || "Couldn't change it.", { variant: "error" });
    }
  };

  return (
    <EmailPage>
      <PageHeader
        title="Signatures"
        icon={PenLine}
        description="Your footer under every email you write in Kyra: name, title, phone, logo and links. Only you see your signatures."
        actions={
          (list?.length ?? 0) < 10 && (
            <KyraButton onClick={() => setEditing("new")}>
              <Plus aria-hidden /> New signature
            </KyraButton>
          )
        }
      />
      {state === "error" && (
        <div className="mt-4">
          <ErrorBanner text="Couldn't load signatures." onRetry={load} />
        </div>
      )}
      <div className="mt-6">
        {!list ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        ) : !list.length ? (
          <EmptyState
            icon={PenLine}
            title="No signature yet"
            text="Add one and it's put under new emails automatically. You can switch or remove it in each email."
            action={
              <KyraButton onClick={() => setEditing("new")}>
                <Plus aria-hidden /> Create a signature
              </KyraButton>
            }
          />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {list.map((s) => (
              <li key={s.id} className={cn(CARD, "flex flex-col overflow-hidden")}>
                <div className="flex items-center gap-2 p-4">
                  <p className="min-w-0 flex-1 truncate font-semibold text-[var(--ky-text)]">{s.name}</p>
                  {s.isDefault ? (
                    <Pill tone="brand" icon={Star}>
                      Default
                    </Pill>
                  ) : (
                    <KyraButton variant="link" size="sm" onClick={() => void makeDefault(s)}>
                      Make default
                    </KyraButton>
                  )}
                  <KyraButton variant="ghost" size="icon-sm" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}>
                    <Pencil aria-hidden />
                  </KyraButton>
                  <KyraButton variant="ghost" size="icon-sm" aria-label={`Delete ${s.name}`} onClick={() => void remove(s)}>
                    <Trash2 aria-hidden />
                  </KyraButton>
                </div>
                <div className="border-t border-[var(--ky-border)] bg-white">
                  <EmailPreviewFrame html={s.html} className="h-36" title={`${s.name} signature`} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <SignatureDialog
        accountId={accountId}
        signature={editing === "new" ? null : editing}
        open={!!editing}
        first={!list?.length}
        onOpenChange={(o) => !o && setEditing(null)}
        onSaved={() => {
          setEditing(null);
          void load();
        }}
      />
    </EmailPage>
  );
}

export function SignatureDialog({
  accountId,
  signature,
  open,
  first,
  onOpenChange,
  onSaved,
}: {
  accountId: string;
  signature: TSignature | null;
  open: boolean;
  first?: boolean;
  onOpenChange: (o: boolean) => void;
  onSaved: (s: TSignature) => void;
}) {
  const id = useId();
  const user = useAuthStore((s) => s.user);
  const company = useAuthStore((s) => s.accountName) ?? "";
  const [name, setName] = useState("");
  const [html, setHtml] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(0);
  useEffect(() => {
    if (!open) return;
    const profile = (user as { userProfile?: { firstName?: string; lastName?: string }; firstName?: string; lastName?: string } | null)?.userProfile ?? (user as { firstName?: string; lastName?: string } | null);
    const person = [profile?.firstName, profile?.lastName].filter(Boolean).join(" ");
    setName(signature?.name ?? (first ? "Work" : ""));
    setHtml(signature?.html ?? STARTER(person, company));
    setIsDefault(signature?.isDefault ?? !!first);
    setError("");
    setKey((k) => k + 1);
  }, [open, signature, first, user, company]);

  const save = async () => {
    if (!name.trim()) return setError("Give it a name, like Work or Short.");
    if (!html.replace(/<[^>]*>|&nbsp;/g, "").trim() && !/<img/i.test(html)) return setError("Write the signature.");
    setBusy(true);
    try {
      const body = { name: name.trim(), html, isDefault };
      const res = signature ? await emailPlusApi.updateSignature(accountId, signature.id, body) : await emailPlusApi.createSignature(accountId, body);
      enqueueSnackbar("Signature saved", { variant: "success" });
      onSaved(res.data.doc);
    } catch (e) {
      setError((e as ApiError)?.message || "Couldn't save it.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(DIALOG, "flex max-h-[92vh] flex-col gap-0 p-0 sm:max-w-3xl")}>
        <DialogHeader className="border-b border-[var(--ky-border)] p-5">
          <DialogTitle className="flex items-center gap-2">
            <PenLine className="size-4" aria-hidden /> {signature ? "Edit signature" : "New signature"}
          </DialogTitle>
          <DialogDescription>Add your name, title, phone, a logo (Insert picture) and links. Keep it short: 3–4 lines read best.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          <div className="space-y-1.5">
            <label htmlFor={`${id}-n`} className="text-sm font-medium">
              Name
            </label>
            <input id={`${id}-n`} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Work" className={INPUT} />
          </div>
          <RichEmailEditor key={key} value={html} onChange={setHtml} accountId={accountId} label="Signature" mergeTags={false} drive={false} minHeight="min-h-48" placeholder="Your name, title, phone…" />
          <KyraCheckbox id={`${id}-d`} checked={isDefault} onCheckedChange={(v) => setIsDefault(v === true)} label="Add it to new emails automatically" />
          {error && (
            <p role="alert" className="text-sm text-[var(--ky-danger)]">
              {error}
            </p>
          )}
          <p className={cn("text-xs", MUTED)}>Pictures are linked from Kyra's storage, so the logo shows in Gmail and Outlook without being an attachment.</p>
        </div>
        <DialogFooter className="border-t border-[var(--ky-border)] p-4">
          <KyraButton variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </KyraButton>
          <KyraButton onClick={() => void save()} loading={busy} loadingText="Saving…">
            Save signature
          </KyraButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
