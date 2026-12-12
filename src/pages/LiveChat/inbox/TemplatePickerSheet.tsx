import { Check, FileText, Loader2, Search } from "lucide-react";
import { useEffect, useState } from "react";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import useDebounce from "@/hooks/useDebounce";
import { cn } from "@/lib/utils";
import { whatsappTemplateService } from "@/pages/Channels/whatsapp/services/whatsapp-template.service";
import type { TTemplate } from "@/pages/Channels/whatsapp/types/templates";
import { getComponentText } from "@/pages/Channels/whatsapp/utils/template/template.utils";

/**
 * "Choose an approved template" (Figma "N6 Template picker"): a side sheet on desktop, a
 * bottom sheet on phones. Only APPROVED templates (WhatsApp refuses the rest), searched
 * on the server.
 */

const LANGUAGE = (code?: string) => {
  try {
    return code ? new Intl.DisplayNames(["en"], { type: "language" }).of(code.replace("_", "-")) ?? code : "";
  } catch {
    return code ?? "";
  }
};

export function TemplatePickerSheet({ open, onOpenChange, accountId, onUse }: { open: boolean; onOpenChange: (open: boolean) => void; accountId: string; onUse: (template: TTemplate) => void }) {
  const [search, setSearch] = useState("");
  const query = useDebounce(search, 300);
  const [templates, setTemplates] = useState<TTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [phone, setPhone] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setPhone(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    if (!open || !accountId) return;
    let alive = true;
    setLoading(true);
    setFailed(false);
    whatsappTemplateService
      .getTemplates(accountId, { status: "APPROVED", search: query, page: 1, limit: 50 } as never)
      .then((res) => alive && setTemplates(((res?.data?.docs ?? []) as TTemplate[]).filter((t) => String(t.status).toUpperCase() === "APPROVED")))
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [open, accountId, query]);

  useEffect(() => {
    if (!open) {
      setPicked(null);
      setSearch("");
    }
  }, [open]);

  const chosen = templates.find((t) => String(t.id) === picked) ?? null;
  const body = chosen ? getComponentText(chosen.components, "BODY") : "";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={phone ? "bottom" : "right"}
        className={cn(
          "gap-0 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0 text-[var(--ky-text)]",
          phone ? "max-h-[85dvh] rounded-t-2xl" : "w-full sm:max-w-md",
        )}
      >
        <div className="px-5 pb-3 pt-5">
          <SheetTitle className="pr-8 text-lg font-semibold text-[var(--ky-text)]">Choose an approved template</SheetTitle>
          <SheetDescription className="mt-1 text-sm text-[var(--ky-text-secondary)]">The 24-hour reply window has closed. WhatsApp only allows approved templates until the customer writes again.</SheetDescription>
          <label className="mt-4 flex h-10 items-center gap-2 rounded-xl border border-[var(--ky-border)] px-3 focus-within:border-[var(--ky-brand-solid)]">
            <Search className="size-4 text-[var(--ky-text-secondary)]" aria-hidden />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search templates" aria-label="Search templates" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[var(--ky-text-secondary)]" />
          </label>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5">
          <div className="rounded-xl border border-[var(--ky-border)]">
            <p className="border-b border-[var(--ky-border)] px-4 py-3 text-sm font-semibold">Approved templates</p>
            {loading ? (
              <div className="flex justify-center py-10 text-[var(--ky-text-secondary)]">
                <Loader2 className="size-5 animate-spin" aria-label="Loading templates" />
              </div>
            ) : failed ? (
              <p className="px-4 py-8 text-center text-sm text-[var(--ky-text-secondary)]">Couldn't load templates. Close and try again.</p>
            ) : !templates.length ? (
              <p className="px-4 py-8 text-center text-sm text-[var(--ky-text-secondary)]">{search ? `No approved template matches “${search}”.` : "No approved templates yet. Create one under WhatsApp Marketing → Templates."}</p>
            ) : (
              <ul role="radiogroup" aria-label="Approved templates" className="divide-y divide-[var(--ky-border)]">
                {templates.map((t) => {
                  const active = String(t.id) === picked;
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setPicked(String(t.id))}
                        onDoubleClick={() => onUse(t)}
                        className={cn("flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition-colors", active ? "bg-[var(--ky-primary-subtle)]" : "hover:bg-[var(--ky-bg-surface-sunken)]")}
                      >
                        <FileText className="size-4 shrink-0 text-[var(--ky-text-secondary)]" aria-hidden />
                        <span className="min-w-0 flex-1 truncate">
                          {t.name.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase())}
                          <span className="text-[var(--ky-text-secondary)]"> · {LANGUAGE(t.language)}</span>
                        </span>
                        {active && <Check className="size-4 text-[var(--ky-primary-text)]" aria-hidden />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          {chosen && body && (
            <div className="mt-3 rounded-xl bg-[var(--ky-chat-bg)] p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--ky-text-secondary)]">Preview</p>
              <p className="whitespace-pre-wrap rounded-lg rounded-tr-none border border-[var(--ky-chat-border)] bg-[var(--ky-chat-out)] p-3 text-sm text-[var(--ky-chat-text)] shadow-[var(--ky-chat-shadow)]">{body}</p>
            </div>
          )}
        </div>

        <div className="flex gap-2 border-t border-[var(--ky-border)] px-5 py-4">
          <button
            type="button"
            disabled={!chosen}
            onClick={() => chosen && onUse(chosen)}
            className="h-10 rounded-xl bg-[var(--ky-brand-solid)] px-5 text-sm font-semibold text-[var(--ky-brand-on-solid)] transition-opacity disabled:opacity-50"
          >
            Use template
          </button>
          <button type="button" onClick={() => onOpenChange(false)} className="h-10 rounded-xl px-4 text-sm font-medium text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]">
            Cancel
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
