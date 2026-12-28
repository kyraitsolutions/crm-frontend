import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ExternalLink, FileText, Globe, Info, Search, Type } from "lucide-react";
import { KyraButton, KyraSlidingTabs } from "@/components/kyra";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { ToastMessageService } from "@/services";
import { aiAgentStudioService } from "../../services/ai-agent.service";
import { useAiAgentStudioStore } from "../../store/ai-agent.store";
import type { TAiKnowledgePage, TAiKnowledgePageDetail, TAiKnowledgeSource } from "../../types/ai-agent.type";

const toast = new ToastMessageService();

/** The crawler reads at most this many pages of one website (backend AI_KNOWLEDGE_CRAWL.MAX_PAGES). */
export const MAX_CRAWL_PAGES = 20;

type TFilter = "all" | "on" | "off";

const sizeLabel = (characters: number) =>
  characters >= 1000 ? `${(characters / 1000).toFixed(1)}k characters` : `${characters} characters`;

const sectionsLabel = (count: number) => `${count} section${count === 1 ? "" : "s"}`;

const pageLabel = (source: TAiKnowledgeSource, page: TAiKnowledgePage) => {
  if (source.type === "file") return `Page ${page.pageNumber}`;
  return page.title || page.sourceUrl || "Page";
};

const SourceIcon = ({ type }: { type: string }) => {
  const Icon = type === "url" ? Globe : type === "file" ? FileText : Type;
  return <Icon className="size-4" aria-hidden />;
};

const Stat = ({ label, value }: { label: string; value: number }) => (
  <div className="rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-4 py-3">
    <p className="text-xs text-[var(--ky-text-secondary)]">{label}</p>
    <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--ky-text)]">{value}</p>
  </div>
);

/**
 * Review what Kyra learned from one source: every page that was read, its exact text sections,
 * and an on/off switch per page ("Use in answers"). Off pages stay saved so they can be
 * turned back on without crawling again.
 */
const KnowledgeReviewSheet = ({
  source,
  onClose,
}: {
  source: TAiKnowledgeSource | null;
  onClose: () => void;
}) => {
  const accountId = useAiAgentStudioStore((state) => state.accountId);
  const applyKnowledgeSource = useAiAgentStudioStore((state) => state.applyKnowledgeSource);
  const [pages, setPages] = useState<TAiKnowledgePage[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<TFilter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, TAiKnowledgePageDetail | "loading" | "failed">>({});
  const [saving, setSaving] = useState<string | null>(null);
  const sourceId = source?.id;

  useEffect(() => {
    if (!sourceId || !accountId) return;
    let cancelled = false;
    setPages(null);
    setFailed(false);
    setQuery("");
    setFilter("all");
    setOpenId(null);
    setDetails({});
    aiAgentStudioService
      .listKnowledgePages(accountId, sourceId)
      .then((response) => {
        if (cancelled) return;
        const doc = response.data?.doc;
        setPages(Array.isArray(doc?.documents) ? doc.documents : []);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [sourceId, accountId]);

  const counts = useMemo(() => {
    const list = pages || [];
    const on = list.filter((page) => page.included);
    return {
      pages: list.length,
      on: on.length,
      off: list.length - on.length,
      sections: on.reduce((sum, page) => sum + (page.chunkCount || 0), 0),
    };
  }, [pages]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (pages || []).filter((page) => {
      if (filter === "on" && !page.included) return false;
      if (filter === "off" && page.included) return false;
      if (!needle) return true;
      return `${page.title} ${page.sourceUrl}`.toLowerCase().includes(needle);
    });
  }, [pages, query, filter]);

  const toggleOpen = async (page: TAiKnowledgePage) => {
    if (openId === page.id) return setOpenId(null);
    setOpenId(page.id);
    if (!accountId || !sourceId) return;
    const known = details[page.id];
    if (known && known !== "failed") return;
    setDetails((prev) => ({ ...prev, [page.id]: "loading" }));
    try {
      const response = await aiAgentStudioService.getKnowledgePage(accountId, sourceId, page.id);
      const doc = response.data?.doc;
      setDetails((prev) => ({ ...prev, [page.id]: doc || "failed" }));
    } catch {
      setDetails((prev) => ({ ...prev, [page.id]: "failed" }));
    }
  };

  const setIncluded = async (page: TAiKnowledgePage, included: boolean) => {
    if (!accountId || !sourceId) return;
    setSaving(page.id);
    try {
      const response = await aiAgentStudioService.setKnowledgePageIncluded(accountId, sourceId, page.id, included);
      setPages((list) => list?.map((item) => (item.id === page.id ? { ...item, included } : item)) ?? list);
      const updated = response.data?.doc?.source;
      if (updated) applyKnowledgeSource(updated);
      toast.success(included ? "Kyra will use this page again" : "Kyra will no longer use this page");
    } catch (error: any) {
      toast.error(error?.message || "Couldn't update this page. Try again.");
    } finally {
      setSaving(null);
    }
  };

  const busySource = source?.status === "pending" || source?.status === "processing";
  const capped = source?.type === "url" && counts.pages >= MAX_CRAWL_PAGES;

  return (
    <Sheet open={Boolean(source)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="w-full gap-0 p-0 sm:max-w-[min(760px,94vw)] 2xl:max-w-[880px]"
      >
        {source ? (
          <>
            <div className="flex items-start gap-3 border-b border-[var(--ky-border)] px-6 py-5 pr-14">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
                <SourceIcon type={source.type} />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-[var(--ky-text-secondary)]">Review knowledge</p>
                <SheetTitle className="mt-0.5 truncate text-base font-semibold text-[var(--ky-text)]">
                  {source.title}
                </SheetTitle>
                <SheetDescription className="mt-0.5 truncate text-xs text-[var(--ky-text-secondary)]" title={source.uri}>
                  {source.uri || "Pasted text"}
                </SheetDescription>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-3 gap-3">
                <Stat label={source.type === "file" ? "Pages in file" : "Pages read"} value={counts.pages} />
                <Stat label="Sections in use" value={counts.sections} />
                <Stat label="Pages turned off" value={counts.off} />
              </div>

              <p className="mt-4 flex gap-2.5 rounded-xl bg-[var(--ky-info-bg)] px-4 py-3 text-xs leading-5 text-[var(--ky-info)]">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>
                  Open a page to read the exact text Kyra answers from. Turn a page off if it is wrong or not
                  useful: Kyra stops using it right away, for the draft and the live agent. It stays here, so you
                  can turn it back on, and stays off after Refresh.
                  {capped
                    ? ` Kyra reads up to ${MAX_CRAWL_PAGES} pages of a website, so some pages may be missing. Add a missing page by crawling its own URL.`
                    : ""}
                </span>
              </p>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative min-w-0 flex-1">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]"
                    aria-hidden
                  />
                  <Input
                    className="input-field pl-9"
                    placeholder="Find a page by title or URL"
                    aria-label="Find a page"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </div>
                <KyraSlidingTabs<TFilter>
                  label="Show pages"
                  value={filter}
                  onChange={setFilter}
                  items={[
                    { value: "all", label: "All", count: counts.pages },
                    { value: "on", label: "In use", count: counts.on },
                    { value: "off", label: "Off", count: counts.off },
                  ]}
                />
              </div>

              <div className="mt-4 space-y-2">
                {failed ? (
                  <p className="py-6 text-center text-sm text-[var(--ky-danger)]">
                    Couldn't load the pages of this source. Close and try again.
                  </p>
                ) : pages === null ? (
                  Array.from({ length: 4 }, (_, index) => (
                    <div key={index} className="h-[72px] animate-pulse rounded-xl bg-[var(--ky-bg-surface-sunken)]" />
                  ))
                ) : !visible.length ? (
                  <p className="py-6 text-center text-sm text-[var(--ky-text-secondary)]">
                    {pages.length ? "No pages match." : "Nothing has been read from this source yet."}
                  </p>
                ) : (
                  visible.map((page) => {
                    const open = openId === page.id;
                    const detail = details[page.id];
                    const label = pageLabel(source, page);
                    return (
                      <div
                        key={page.id}
                        className={cn(
                          "rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]",
                          !page.included && "bg-[var(--ky-bg-surface-sunken)]",
                        )}
                      >
                        <div className="flex items-center gap-4 px-4 py-4">
                          <Switch
                            checked={page.included}
                            disabled={saving === page.id || busySource}
                            onCheckedChange={(on) => void setIncluded(page, on)}
                            aria-label={`Use ${label} in answers`}
                            title={busySource ? "Wait until this source is ready" : undefined}
                            className="data-[state=checked]:bg-[var(--ky-brand-solid)]"
                          />
                          <button
                            type="button"
                            aria-expanded={open}
                            onClick={() => void toggleOpen(page)}
                            className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--ky-ring)]"
                          >
                            <span className="min-w-0 flex-1">
                              <span
                                className={cn(
                                  "block truncate text-sm font-medium",
                                  page.included ? "text-[var(--ky-text)]" : "text-[var(--ky-text-secondary)] line-through",
                                )}
                              >
                                {label}
                              </span>
                              <span className="mt-1 block truncate text-xs text-[var(--ky-text-secondary)]">
                                {source.type === "url" && page.sourceUrl ? `${page.sourceUrl} · ` : ""}
                                {sectionsLabel(page.chunkCount)} · {sizeLabel(page.characters)}
                                {page.included ? "" : " · Off"}
                              </span>
                            </span>
                            <ChevronDown
                              className={cn("size-4 shrink-0 text-[var(--ky-text-secondary)] transition-transform", open && "rotate-180")}
                              aria-hidden
                            />
                          </button>
                        </div>

                        {open ? (
                          <div className="border-t border-[var(--ky-border)] px-4 py-4">
                            {source.type === "url" && page.sourceUrl ? (
                              <KyraButton asChild variant="link" size="sm" className="mb-3 h-auto px-0">
                                <a href={page.sourceUrl} target="_blank" rel="noreferrer noopener">
                                  <ExternalLink aria-hidden />
                                  Open page on the website
                                </a>
                              </KyraButton>
                            ) : null}
                            {detail === "loading" || detail === undefined ? (
                              <div className="h-24 animate-pulse rounded-lg bg-[var(--ky-bg-surface-sunken)]" />
                            ) : detail === "failed" ? (
                              <p className="text-xs text-[var(--ky-danger)]">Couldn't load this page's text.</p>
                            ) : !detail.chunks.length ? (
                              <p className="text-xs text-[var(--ky-text-secondary)]">No readable text was found on this page.</p>
                            ) : (
                              <ol className="space-y-3" aria-label={`Sections of ${label}`}>
                                {detail.chunks.map((chunk) => (
                                  <li key={chunk.index} className="rounded-lg bg-[var(--ky-bg-surface-sunken)] px-4 py-3">
                                    <p className="text-[11px] font-medium text-[var(--ky-text-secondary)]">
                                      Section {chunk.index + 1}
                                    </p>
                                    <p className="mt-1.5 text-[13px] leading-6 break-words whitespace-pre-wrap text-[var(--ky-text)]">
                                      {chunk.content}
                                    </p>
                                  </li>
                                ))}
                              </ol>
                            )}
                          </div>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
};

export default KnowledgeReviewSheet;
