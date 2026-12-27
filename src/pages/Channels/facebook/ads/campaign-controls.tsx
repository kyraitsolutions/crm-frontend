import { useEffect, useState } from "react";

import { KyraButton } from "@/components/kyra/kyra-button";
import { KyraFieldLabel } from "@/components/kyra/kyra-field-label";
import { kyraInputClass } from "@/components/kyra/kyra-field-styles";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { formatMoney, useAdsPermissions } from "./ads-ui";
import { metaAdsApi, type TBudget } from "./meta-ads.api";

// Controls shared by Campaigns and a campaign's page: the on/off switch, budget, rename and archive.
// Turning on spends money (publish permission); pausing only needs edit.

const toast = new ToastMessageService();
export type TLevelWord = "campaign" | "ad set" | "ad";

/** On / off for a campaign, ad set or ad. Off → on asks for the publish permission. */
export function OnOffSwitch({ id, name, isOn, level, onChanged }: { id: string; name: string; isOn: boolean; level: TLevelWord; onChanged: (on: boolean) => void }) {
  const accountId = useAuthStore((state) => state.accountId);
  const { canEdit, canPublish } = useAdsPermissions();
  const [busy, setBusy] = useState(false);
  const allowed = isOn ? canEdit : canPublish;

  const toggle = async (on: boolean) => {
    if (!accountId) return;
    setBusy(true);
    try {
      await metaAdsApi.setOn(String(accountId), id, on);
      onChanged(on);
      toast.success(on ? `${name} is on. Meta may review it before it runs.` : `${name} is paused`);
    } catch (error) {
      toast.error((error as ApiError)?.message || `Couldn't ${on ? "turn on" : "pause"} the ${level}. Try again.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Switch
      checked={isOn}
      disabled={busy || !allowed}
      onCheckedChange={(on) => void toggle(on)}
      aria-label={`${isOn ? "Pause" : "Turn on"} ${level} ${name}`}
      title={allowed ? undefined : isOn ? "Pausing needs the Meta Ads edit permission" : "Turning ads on spends money: needs the Meta Ads send permission"}
      className="data-[state=checked]:bg-[var(--ky-brand-solid)]"
    />
  );
}

export function BudgetDialog({
  target,
  currency,
  onOpenChange,
  onSaved,
}: {
  target: { id: string; name: string; level: TLevelWord; budget: TBudget } | null;
  currency: string | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (id: string, amount: number) => void;
}) {
  const accountId = useAuthStore((state) => state.accountId);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setValue(target.budget ? String(target.budget.total) : "");
      setError(null);
    }
  }, [target]);

  if (!target) return null;
  const kind = target.budget?.kind ?? "daily";

  const save = async () => {
    const amount = Number(value);
    if (!accountId) return;
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a budget above zero.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await metaAdsApi.setBudget(String(accountId), target.id, amount);
      onSaved(target.id, amount);
      toast.success(`${kind === "daily" ? "Daily" : "Total"} budget set to ${formatMoney(amount, currency)}`);
      onOpenChange(false);
    } catch (err) {
      setError((err as ApiError)?.message || "Meta didn't accept the budget. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !saving && onOpenChange(open)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{kind === "daily" ? "Daily budget" : "Total budget"}</DialogTitle>
          <DialogDescription>
            {target.name}: {kind === "daily" ? "the most Meta spends on this " + target.level + " per day (it can go a little over on some days and under on others)." : "the most Meta spends on this " + target.level + " from start to end."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <KyraFieldLabel htmlFor="ads-budget" label={`Budget (${currency ?? "currency"})`} requirement="required" />
          <input
            id="ads-budget"
            inputMode="decimal"
            autoFocus
            className={kyraInputClass}
            value={value}
            onChange={(event) => setValue(event.target.value.replace(/[^\d.]/g, ""))}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "ads-budget-error" : undefined}
          />
          {error && (
            <p id="ads-budget-error" className="text-xs text-[var(--ky-danger)]">
              {error}
            </p>
          )}
          <DialogFooter className="gap-2 pt-3">
            <KyraButton type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" loading={saving} loadingText="Saving…">
              Save budget
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RenameDialog({ target, onOpenChange, onSaved }: { target: { id: string; name: string; level: TLevelWord } | null; onOpenChange: (open: boolean) => void; onSaved: (id: string, name: string) => void }) {
  const accountId = useAuthStore((state) => state.accountId);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setValue(target.name);
      setError(null);
    }
  }, [target]);

  if (!target) return null;
  const save = async () => {
    const name = value.trim();
    if (!accountId) return;
    if (!name) {
      setError("Enter a name.");
      return;
    }
    setSaving(true);
    try {
      await metaAdsApi.rename(String(accountId), target.id, name);
      onSaved(target.id, name);
      toast.success("Renamed");
      onOpenChange(false);
    } catch (err) {
      setError((err as ApiError)?.message || "Couldn't rename. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !saving && onOpenChange(open)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rename {target.level}</DialogTitle>
          <DialogDescription>Only you and your team see this name; people seeing the ad don't.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <KyraFieldLabel htmlFor="ads-rename" label="Name" requirement="required" />
          <input id="ads-rename" autoFocus maxLength={200} className={kyraInputClass} value={value} onChange={(event) => setValue(event.target.value)} aria-invalid={Boolean(error)} />
          {error && <p className="text-xs text-[var(--ky-danger)]">{error}</p>}
          <DialogFooter className="gap-2 pt-3">
            <KyraButton type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" loading={saving} loadingText="Saving…">
              Save
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ArchiveDialog({ target, onOpenChange, onDone }: { target: { id: string; name: string; level: TLevelWord } | null; onOpenChange: (open: boolean) => void; onDone: (id: string) => void }) {
  const accountId = useAuthStore((state) => state.accountId);
  const [busy, setBusy] = useState(false);
  if (!target) return null;
  const archive = async () => {
    if (!accountId) return;
    setBusy(true);
    try {
      await metaAdsApi.archive(String(accountId), target.id);
      onDone(target.id);
      toast.success(`${target.name} archived`);
      onOpenChange(false);
    } catch (err) {
      toast.error((err as ApiError)?.message || "Couldn't archive. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(open) => !busy && onOpenChange(open)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Archive {target.name}?</DialogTitle>
          <DialogDescription>
            It stops for good and moves to "Ended". Its results stay in reports. Archived {target.level}s can't be turned back on; create a new one instead.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <KyraButton variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </KyraButton>
          <KyraButton variant="danger-solid" loading={busy} loadingText="Archiving…" onClick={() => void archive()}>
            Archive
          </KyraButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
