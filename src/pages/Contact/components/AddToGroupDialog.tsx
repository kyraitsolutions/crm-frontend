import { CircleCheck, Plus, Send, UsersRound } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";

import { KyraButton, KyraSelectField } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { emailPaths } from "@/pages/EmailMarketing/email-paths";
import { emailPlusApi, type TEmailGroup, type TImportResult } from "@/pages/EmailMarketing/services/email-plus.api";
import { GROUP_COLORS, groupColor, num } from "@/pages/EmailMarketing/ui/email-ui";
import type { ApiError } from "@/types";

const INPUT =
  "h-10 w-full rounded-[10px] border border-[var(--ky-border-strong)] bg-[var(--ky-bg-surface)] px-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:border-[var(--ky-brand-solid)] focus-visible:ring-[3px] focus-visible:ring-[var(--ky-ring)]";

/**
 * Puts the selected contacts (or everyone matching the list's filters) into an email group, new or
 * existing, e.g. "Christmas festival offer group". Then offers to send a campaign to it.
 */
export function AddToGroupDialog({
  open,
  onClose,
  accountId,
  contactIds,
  selectAllMatching,
  filters,
  count,
  intent = "group",
}: {
  open: boolean;
  onClose: () => void;
  accountId: string;
  contactIds: string[];
  selectAllMatching: boolean;
  filters: Record<string, unknown>;
  count: number;
  /** "campaign" when opened from "Email these contacts". */
  intent?: "group" | "campaign";
}) {
  const id = useId();
  const paths = emailPaths(accountId);
  const [groups, setGroups] = useState<TEmailGroup[] | null>(null);
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [name, setName] = useState("");
  const [groupId, setGroupId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<{ group: TEmailGroup; result: TImportResult } | null>(null);

  useEffect(() => {
    if (!open) return;
    setDone(null);
    setError("");
    setName("");
    setGroupId("");
    emailPlusApi
      .groups(accountId)
      .then((r) => {
        const list = r.data.docs ?? [];
        setGroups(list);
        setMode(list.length ? "existing" : "new");
      })
      .catch(() => {
        setGroups([]);
        setMode("new");
      });
  }, [open, accountId]);

  const submit = async () => {
    setError("");
    if (mode === "new" && !name.trim()) return setError("Name the group, e.g. Christmas festival offer group.");
    if (mode === "existing" && !groupId) return setError("Pick a group.");
    setBusy(true);
    try {
      const group =
        mode === "new"
          ? (await emailPlusApi.createGroup(accountId, { name: name.trim(), color: GROUP_COLORS[Math.floor(Math.random() * GROUP_COLORS.length)] })).data.doc
          : groups!.find((g) => g.id === groupId)!;
      const body = selectAllMatching ? { filters } : { contactIds };
      const result = (await emailPlusApi.importContacts(accountId, group.id, body)).data.doc;
      setDone({ group, result });
    } catch (e) {
      setError((e as ApiError)?.message || "Couldn't add them. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {intent === "campaign" ? <Send className="size-4" aria-hidden /> : <UsersRound className="size-4" aria-hidden />}
            {intent === "campaign" ? `Email ${num(count)} contacts` : `Add ${num(count)} contacts to an email group`}
          </DialogTitle>
          <DialogDescription className="text-[var(--ky-text-secondary)]">
            {intent === "campaign"
              ? "Campaigns go to email groups. Put these people in a group, then write the email — you can reuse the group later."
              : "Contacts without an email are skipped. People already in the group aren't added twice."}
          </DialogDescription>
        </DialogHeader>

        {done ? (
          <div className="space-y-4">
            <p role="status" className="flex items-start gap-2 rounded-xl bg-[var(--ky-success-bg)] px-4 py-3 text-sm text-[var(--ky-success)]">
              <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                Added {num(done.result.added)} to “{done.group.name}”
                {done.result.duplicates > 0 && ` · ${num(done.result.duplicates)} were already in it`}
                {count - done.result.total > 0 && ` · ${num(count - done.result.total)} have no email`}.
              </span>
            </p>
            <DialogFooter>
              <KyraButton asChild variant="secondary">
                <Link to={paths.group(done.group.id)} onClick={onClose}>
                  <UsersRound aria-hidden /> Open group
                </Link>
              </KyraButton>
              <KyraButton asChild>
                <Link to={`${paths.createCampaign}?group=${done.group.id}`} onClick={onClose}>
                  <Send aria-hidden /> Write the email
                </Link>
              </KyraButton>
            </DialogFooter>
          </div>
        ) : (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {!!groups?.length && (
              <div role="radiogroup" aria-label="Group" className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["existing", "Existing group"],
                    ["new", "New group"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={mode === k}
                    onClick={() => setMode(k)}
                    className={cn(
                      "flex h-10 items-center justify-center gap-2 rounded-xl border text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                      mode === k ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "border-[var(--ky-border)] text-[var(--ky-text-secondary)]",
                    )}
                  >
                    {k === "new" && <Plus className="size-4" aria-hidden />} {label}
                  </button>
                ))}
              </div>
            )}
            {mode === "new" ? (
              <div className="space-y-1.5">
                <label htmlFor={`${id}-n`} className="text-sm font-medium">
                  Group name
                </label>
                <input id={`${id}-n`} autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Christmas festival offer group" className={INPUT} />
              </div>
            ) : (
              <KyraSelectField
                id={`${id}-g`}
                label="Group"
                searchable
                options={(groups ?? []).map((g) => ({ value: g.id, label: `${g.name} (${num(g.memberCount)})` }))}
                value={groupId}
                onValueChange={setGroupId}
                placeholder="Pick a group"
              />
            )}
            {mode === "existing" && groupId && (
              <p className="flex items-center gap-2 text-xs text-[var(--ky-text-secondary)]">
                <span aria-hidden className="size-2 rounded-full" style={{ background: groupColor(groups?.find((g) => g.id === groupId)?.color) }} />
                Automations that start when someone joins this group will start for new people.
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm text-[var(--ky-danger)]">
                {error}
              </p>
            )}
            <DialogFooter>
              <KyraButton type="button" variant="ghost" onClick={onClose}>
                Cancel
              </KyraButton>
              <KyraButton type="submit" loading={busy} loadingText="Adding…">
                {mode === "new" ? "Create group and add" : "Add to group"}
              </KyraButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
