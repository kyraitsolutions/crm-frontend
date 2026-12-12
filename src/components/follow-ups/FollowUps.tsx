import { Bell, CalendarClock, CalendarDays, Check, ChevronDown, Link2, Loader2, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { KyraDateTimePicker } from "@/components/kyra/date-time/kyra-date-time-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LIVE_CHAT_SOCKET_EVENTS } from "@/constants/socketEvent.constatn";
import { cn } from "@/lib/utils";
import { ToastMessageService } from "@/services";
import { useSocketEvent } from "@/websocket/socket.hook";

import { dueLabel, followUpEntry, quickTimes, useFollowUpStore, type TFollowUp, type TFollowUpTarget } from "./follow-up.api";

/** Follow-up picker, list and the "next follow-up" chip, shared by the inbox and the Lead Centre. */

const toast = new ToastMessageService();
const TONE = {
  danger: "text-[var(--ky-danger,#dc2626)]",
  warning: "text-[color-mix(in_oklab,#d97706_85%,var(--ky-text))]",
  normal: "text-[var(--ky-text-secondary)]",
  muted: "text-[var(--ky-text-secondary)]",
};

/** Loads the follow-ups of a lead / chat and keeps them fresh (socket). */
export function useFollowUps(accountId: string, target: TFollowUpTarget) {
  const entry = useFollowUpStore(useMemo(() => followUpEntry(target), [target.type, target.id])); // eslint-disable-line react-hooks/exhaustive-deps
  const load = useFollowUpStore((s) => s.load);
  const reloadAll = useFollowUpStore((s) => s.reloadAll);
  useEffect(() => {
    if (accountId && target.id) void load(accountId, target);
  }, [accountId, target.type, target.id, load]); // eslint-disable-line react-hooks/exhaustive-deps
  useSocketEvent(
    LIVE_CHAT_SOCKET_EVENTS.FOLLOW_UPS.CHANGED,
    useCallback(() => accountId && reloadAll(accountId), [accountId, reloadAll]),
  );
  const next = entry.items.find((x) => !x.done) ?? null;
  return { ...entry, next };
}

/** Quick times or any date and time, plus an optional note. */
export function FollowUpPicker({
  accountId,
  target,
  children,
  align = "end",
  disabled,
}: {
  accountId: string;
  target: TFollowUpTarget;
  children: React.ReactNode;
  align?: "start" | "center" | "end";
  disabled?: boolean;
}) {
  const add = useFollowUpStore((s) => s.add);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState<Date | null>(null);
  const [custom, setCustom] = useState(false);
  const [saving, setSaving] = useState(false);
  const quick = useMemo(() => (open ? quickTimes() : []), [open]);

  useEffect(() => {
    if (!open) {
      setTitle("");
      setWhen(null);
      setCustom(false);
    }
  }, [open]);

  const save = async () => {
    if (!when) return;
    if (when.getTime() < Date.now() - 60_000) {
      toast.error("Pick a time in the future.");
      return;
    }
    setSaving(true);
    try {
      await add(accountId, target, { title: title.trim(), dueAt: when.toISOString() });
      toast.success(`Follow-up set for ${dueLabel(when).text}. You'll get an alert then.`);
      setOpen(false);
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't save the follow-up");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        {children}
      </PopoverTrigger>
      <PopoverContent align={align} collisionPadding={12} className="max-h-[var(--radix-popover-content-available-height)] w-[min(340px,calc(100vw-24px))] space-y-3 overflow-y-auto rounded-2xl border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-4 text-[var(--ky-text)]">
        <div>
          <p className="text-sm font-semibold">Set a follow-up</p>
          <p className="mt-0.5 text-xs text-[var(--ky-text-secondary)]">You'll get a notification when it's due.</p>
        </div>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          placeholder="What to follow up on (optional)"
          aria-label="Follow-up note"
          className="h-9 w-full rounded-lg border border-[var(--ky-border)] bg-transparent px-3 text-sm outline-none placeholder:text-[var(--ky-text-secondary)] focus:border-[var(--ky-brand-solid)]"
        />
        <div role="radiogroup" aria-label="When" className="flex flex-wrap gap-1.5">
          {quick.map((q) => {
            const active = when?.getTime() === q.at.getTime() && !custom;
            return (
              <button
                key={q.label}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => (setWhen(q.at), setCustom(false))}
                className={cn(
                  "h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors",
                  active ? "border-[var(--ky-brand-solid)] bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" : "border-[var(--ky-border)] text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]",
                )}
              >
                {q.label}
              </button>
            );
          })}
        </div>
        <div>
          <button
            type="button"
            onClick={() => {
              setCustom((v) => !v);
              if (!custom && !when) setWhen(quick[2]?.at ?? null);
            }}
            aria-expanded={custom}
            className={cn(
              "flex h-9 w-full items-center gap-2 rounded-lg border px-3 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
              custom ? "border-[var(--ky-brand-solid)]" : "border-[var(--ky-border)] hover:bg-[var(--ky-bg-surface-sunken)]",
            )}
          >
            <CalendarDays className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />
            <span className={cn("flex-1 truncate", !custom && "text-[var(--ky-text-secondary)]")}>{custom && when ? dueLabel(when).text : "Pick a date and time"}</span>
            <ChevronDown className={cn("size-4 text-[var(--ky-text-secondary)] transition-transform", custom && "rotate-180")} aria-hidden />
          </button>
          {custom && <KyraDateTimePicker className="mt-3" value={when} onChange={setWhen} min={new Date()} />}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-[var(--ky-border)] pt-3">
          <span className="min-w-0 truncate text-xs text-[var(--ky-text-secondary)]">{custom ? "" : when ? dueLabel(when).text : "Choose a time"}</span>
          <button
            type="button"
            disabled={!when || saving}
            onClick={() => void save()}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--ky-brand-solid)] px-4 text-sm font-semibold text-[var(--ky-brand-on-solid)] disabled:opacity-50"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Bell className="size-4" />} Set reminder
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Open follow-ups (soonest first), then done ones folded away. */
export function FollowUpList({ accountId, target, canEdit, emptyText }: { accountId: string; target: TFollowUpTarget; canEdit: boolean; emptyText?: string }) {
  const { items, loading, error } = useFollowUps(accountId, target);
  const setDone = useFollowUpStore((s) => s.setDone);
  const remove = useFollowUpStore((s) => s.remove);
  const [showDone, setShowDone] = useState(false);
  const open = items.filter((x) => !x.done);
  const done = items.filter((x) => x.done);

  const act = async (fn: () => Promise<void>, ok: string) => {
    try {
      await fn();
      toast.success(ok);
    } catch (err) {
      toast.error((err as { message?: string })?.message || "Couldn't update the follow-up");
    }
  };

  if (loading && !items.length) return <Loader2 className="size-4 animate-spin text-[var(--ky-text-secondary)]" aria-label="Loading follow-ups" />;
  if (error && !items.length) return <p className="text-sm text-[var(--ky-text-secondary)]">{error}</p>;

  return (
    <div>
      {!open.length ? (
        <p className="text-sm text-[var(--ky-text-secondary)]">{emptyText ?? "No follow-ups planned."}</p>
      ) : (
        <ul className="space-y-2">
          {open.map((f) => (
            <Item key={f.id} f={f} canEdit={canEdit} onDone={() => act(() => setDone(accountId, target, f.id, true), "Marked done")} onRemove={() => act(() => remove(accountId, target, f.id), "Follow-up removed")} />
          ))}
        </ul>
      )}
      {!!done.length && (
        <div className="mt-2">
          <button type="button" onClick={() => setShowDone((v) => !v)} className="text-xs font-semibold text-[var(--ky-text-secondary)] hover:text-[var(--ky-text)]" aria-expanded={showDone}>
            {showDone ? "Hide" : "Show"} {done.length} done
          </button>
          {showDone && (
            <ul className="mt-2 space-y-2">
              {done.map((f) => (
                <Item key={f.id} f={f} canEdit={canEdit} onDone={() => act(() => setDone(accountId, target, f.id, false), "Reopened")} onRemove={() => act(() => remove(accountId, target, f.id), "Follow-up removed")} />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Item({ f, canEdit, onDone, onRemove }: { f: TFollowUp; canEdit: boolean; onDone: () => void; onRemove: () => void }) {
  const due = dueLabel(f.dueAt);
  return (
    <li className="group flex items-start gap-3 rounded-xl border border-[var(--ky-border)] p-3">
      <button
        type="button"
        disabled={!canEdit}
        onClick={onDone}
        aria-label={f.done ? `Reopen: ${f.title}` : `Mark done: ${f.title}`}
        className={cn(
          "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border transition-colors disabled:opacity-50",
          f.done ? "border-[var(--ky-brand-solid)] bg-[var(--ky-brand-solid)] text-[var(--ky-brand-on-solid)]" : "border-[var(--ky-border-strong,var(--ky-border))] hover:border-[var(--ky-brand-solid)]",
        )}
      >
        {f.done && <Check className="size-3" />}
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn("text-sm font-medium text-[var(--ky-text)]", f.done && "text-[var(--ky-text-secondary)] line-through")}>{f.title || "Follow up"}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
          <span className={cn("inline-flex items-center gap-1 font-medium", f.done ? TONE.muted : TONE[due.tone])}>
            <CalendarClock className="size-3.5" aria-hidden />
            {due.text}
          </span>
          {f.assignee && <span className="text-[var(--ky-text-secondary)]">{f.assignee.name}</span>}
          {f.linked && (
            <span className="inline-flex items-center gap-0.5 text-[var(--ky-text-secondary)]">
              <Link2 className="size-3" aria-hidden /> {f.entityType === "lead" ? "From the lead" : "From the chat"}
            </span>
          )}
        </p>
      </div>
      {canEdit && (
        <button type="button" onClick={onRemove} aria-label={`Remove: ${f.title}`} className="grid size-7 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] opacity-60 hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-danger,#dc2626)] hover:opacity-100 group-hover:opacity-100">
          <Trash2 className="size-3.5" />
        </button>
      )}
    </li>
  );
}

/** Small "+ Add" button that opens the picker. */
export function AddFollowUpButton({ accountId, target, disabled }: { accountId: string; target: TFollowUpTarget; disabled?: boolean }) {
  return (
    <FollowUpPicker accountId={accountId} target={target} disabled={disabled}>
      <button type="button" disabled={disabled} className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-[var(--ky-primary-text)] hover:bg-[var(--ky-primary-subtle)] disabled:opacity-50">
        <Plus className="size-3.5" /> Add
      </button>
    </FollowUpPicker>
  );
}

export { dueLabel };
