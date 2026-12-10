import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { KyraButton, kyraInputClass } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/utils";
import { AccountService } from "@/services/account.service";
import type { ApiError } from "@/types";
import type { IAccount } from "@/types/accounts.type";

// Create / edit workspace dialog: used by the workspace picker (Figma N1) and Settings › Workspaces.

const NAME_MAX = 60;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// The shared dialog uses the legacy --background, which stays white in dark mode: use Kyra surface tokens.
export const WORKSPACE_DIALOG =
  "border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] sm:max-w-md [&_[data-slot=dialog-description]]:text-[var(--ky-text-secondary)]";
const DIALOG = WORKSPACE_DIALOG;
const service = new AccountService();

export type TWorkspaceForm = { accountName: string; email: string };
export type TWorkspaceErrors = Partial<Record<keyof TWorkspaceForm | "form", string>>;
export type TWorkspaceEditor = { mode: "create" } | { mode: "edit"; account: IAccount };

export function validateWorkspace(form: TWorkspaceForm): TWorkspaceErrors {
  const errors: TWorkspaceErrors = {};
  const name = form.accountName.trim();
  if (name.length < 2) errors.accountName = "Enter a workspace name (at least 2 characters).";
  else if (name.length > NAME_MAX) errors.accountName = `Keep the name under ${NAME_MAX} characters.`;
  if (!EMAIL_RE.test(form.email.trim())) errors.email = "Enter a valid email address.";
  return errors;
}

/** Server error → which field it belongs to. */
export function workspaceErrorFor(error: ApiError | undefined): TWorkspaceErrors {
  if (error?.code === "WORKSPACE_EMAIL_TAKEN") return { email: error.message || "A workspace already uses this email." };
  if (error?.code === "WORKSPACE_INVALID") return /email/i.test(error.message) ? { email: error.message } : { accountName: error.message };
  if (error?.status === 403) return { form: error.message || "Your plan's workspace limit is reached." };
  return { form: error?.message || "Couldn't save. Check your connection and try again." };
}

function FieldError({ id, text }: { id: string; text?: string }) {
  return text ? (
    <p id={id} className="mt-1.5 text-xs text-[var(--ky-danger)]">
      {text}
    </p>
  ) : null;
}

export function WorkspaceEditor({ editor, onClose, onSaved }: { editor: TWorkspaceEditor | null; onClose: () => void; onSaved: (account: IAccount, created: boolean) => void }) {
  const editing = editor?.mode === "edit" ? editor.account : null;
  const [form, setForm] = useState<TWorkspaceForm>({ accountName: "", email: "" });
  const [errors, setErrors] = useState<TWorkspaceErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editor) return;
    setForm({ accountName: editing?.accountName ?? "", email: editing?.email ?? "" });
    setErrors({});
  }, [editor, editing]);

  const unchanged = !!editing && form.accountName.trim() === editing.accountName && form.email.trim().toLowerCase() === editing.email.toLowerCase();

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateWorkspace(form);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(found.accountName ? "workspace-name" : "workspace-email")?.focus();
      return;
    }
    setSaving(true);
    const body = { accountName: form.accountName.trim(), email: form.email.trim().toLowerCase() };
    try {
      if (editing) {
        const res = await service.updateAccount(editing.id, body);
        onSaved({ ...editing, ...body, ...((res?.data as { doc?: IAccount })?.doc ?? {}) }, false);
      } else {
        const res = await service.createAccount(body);
        const doc = (res?.data as { doc?: Partial<IAccount> })?.doc ?? {};
        onSaved({ status: "active", createdAt: new Date().toISOString(), ...body, ...doc, id: String(doc.id ?? "") } as IAccount, true);
      }
    } catch (error) {
      setErrors(workspaceErrorFor(error as ApiError));
    } finally {
      setSaving(false);
    }
  };

  const set = (key: keyof TWorkspaceForm) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined, form: undefined }));
  };

  return (
    <Dialog open={!!editor} onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent className={DIALOG}>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit workspace" : "Create workspace"}</DialogTitle>
          <DialogDescription>{editing ? "Change the name or the contact email." : "A new workspace starts empty: its own leads, inbox and channels."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="grid gap-4">
          <div>
            <label htmlFor="workspace-name" className="text-xs font-medium text-[var(--ky-text-secondary)]">
              Workspace name
            </label>
            <input
              id="workspace-name"
              value={form.accountName}
              onChange={(e) => set("accountName")(e.target.value)}
              maxLength={NAME_MAX + 10}
              autoFocus
              placeholder="e.g. Northstar Sales"
              aria-invalid={!!errors.accountName}
              aria-describedby={errors.accountName ? "workspace-name-error" : undefined}
              className={cn(kyraInputClass, "mt-1.5")}
            />
            <FieldError id="workspace-name-error" text={errors.accountName} />
          </div>
          <div>
            <label htmlFor="workspace-email" className="text-xs font-medium text-[var(--ky-text-secondary)]">
              Workspace email
            </label>
            <input
              id="workspace-email"
              type="email"
              inputMode="email"
              autoComplete="off"
              value={form.email}
              onChange={(e) => set("email")(e.target.value)}
              placeholder="sales@company.com"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "workspace-email-error" : "workspace-email-hint"}
              className={cn(kyraInputClass, "mt-1.5")}
            />
            {errors.email ? (
              <FieldError id="workspace-email-error" text={errors.email} />
            ) : (
              <p id="workspace-email-hint" className="mt-1.5 text-xs text-[var(--ky-text-secondary)]">
                Each workspace needs its own email.
              </p>
            )}
          </div>
          {errors.form && (
            <div role="alert" className="rounded-xl bg-[var(--ky-danger-bg)] px-3 py-2.5 text-sm text-[var(--ky-danger)]">
              {errors.form}
              {/limit/i.test(errors.form) && (
                <>
                  {" "}
                  <Link to={`${ROUTES.DASHBOARD}/settings/my-plan`} className="font-medium underline">
                    See your plan
                  </Link>
                </>
              )}
            </div>
          )}
          <DialogFooter className="mt-1 gap-2">
            <KyraButton variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" disabled={unchanged} loading={saving} loadingText={editing ? "Saving…" : "Creating…"}>
              {editing ? "Save changes" : "Create workspace"}
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
