import { Mail, Save } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";

import { KyraButton } from "@/components/kyra";
import { Skeleton } from "@/components/ui/skeleton";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { ToastMessageService } from "@/services";
import { useAccountAccessStore } from "@/stores/account-access.store";

import { careersApi, errorMessage, type TCareersSettings } from "./careers.api";
import { CARD, CareersGate, HINT, ListEditor, PageHeader } from "./careers-ui";

// Careers › Settings: who gets each application (with the resume attached) by email.

const toast = new ToastMessageService();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function CareersSettingsPage() {
  return (
    <CareersGate>
      <SettingsForm />
    </CareersGate>
  );
}

function SettingsForm() {
  const { accountId = "" } = useParams();
  const permissions = useAccountAccessStore((state) => state.permissions);
  const canEdit = hasPermission(permissions, PERMISSIONS.CAREERS.EDIT);

  const [saved, setSaved] = useState<TCareersSettings | null>(null);
  const [emails, setEmails] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await careersApi.settings(accountId);
      setSaved(res.doc);
      setEmails(res.doc.notifyEmails);
    } catch (err) {
      setError(errorMessage(err, "Settings could not be loaded."));
    }
  }, [accountId]);

  useEffect(() => {
    void load();
  }, [load]);

  const cleaned = useMemo(() => emails.map((e) => e.trim().toLowerCase()).filter(Boolean), [emails]);
  const invalid = cleaned.filter((e) => !EMAIL.test(e));
  const dirty = !!saved && cleaned.join(",") !== saved.notifyEmails.join(",");

  const save = async () => {
    if (invalid.length) return;
    setSaving(true);
    try {
      const res = await careersApi.updateSettings(accountId, { notifyEmails: [...new Set(cleaned)] });
      setSaved(res.doc);
      setEmails(res.doc.notifyEmails);
      toast.success("Settings saved");
    } catch (err) {
      toast.error(errorMessage(err, "Settings could not be saved."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader crumb="Careers" title="Settings" description="Where new applications are sent." />

      {error ? (
        <div className={`${CARD} p-6 text-sm text-[var(--ky-danger)]`}>
          {error}{" "}
          <button type="button" className="font-medium underline" onClick={() => void load()}>
            Try again
          </button>
        </div>
      ) : !saved ? (
        <Skeleton className="h-56 w-full rounded-2xl" />
      ) : (
        <section className={`${CARD} max-w-2xl p-6`}>
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
              <Mail className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[var(--ky-text)]">Application emails</h2>
              <p className={HINT}>
                Each application is emailed to these addresses with the resume attached. Resumes aren't stored anywhere else, so keep the emails. The applicant's
                details also appear under Applications.
              </p>
            </div>
          </div>

          <div className="mt-6">
            {canEdit ? (
              <ListEditor
                id="careers-notify-emails"
                label="Send applications to"
                hint={saved.defaultEmail ? `Leave empty to use the workspace email, ${saved.defaultEmail}. Press Enter to add another address.` : "Press Enter to add another address."}
                placeholder="hr@yourcompany.com"
                value={emails}
                onChange={setEmails}
              />
            ) : (
              <p className="text-sm text-[var(--ky-text)]">
                {saved.notifyEmails.length ? saved.notifyEmails.join(", ") : `${saved.defaultEmail || "No address"} (workspace email)`}
              </p>
            )}
            {invalid.length > 0 && (
              <p role="alert" className="mt-2 text-xs text-[var(--ky-danger)]">
                Check {invalid.length === 1 ? "this address" : "these addresses"}: {invalid.join(", ")}
              </p>
            )}
          </div>

          {canEdit && (
            <div className="mt-6 flex justify-end">
              <KyraButton onClick={() => void save()} loading={saving} loadingText="Saving…" disabled={!dirty || invalid.length > 0}>
                <Save className="size-4" aria-hidden /> Save
              </KyraButton>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
