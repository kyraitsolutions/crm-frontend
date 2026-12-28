import { KyraButton } from "@/components/kyra";
import { useMemo, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToastMessageService } from "@/services";
import { alertManager } from "@/stores/alert.store";
import { Eye, FileText, Globe, RefreshCw, Search, Trash2, Type, Upload } from "lucide-react";
import { aiAgentStudioService } from "../../services/ai-agent.service";
import { useAiAgentStudioStore } from "../../store/ai-agent.store";
import type { TAiKnowledgeMatch, TAiKnowledgeSource } from "../../types/ai-agent.type";
import KnowledgeReviewSheet from "../knowledge/KnowledgeReviewSheet";
import StudioSection, { fieldHint, fieldLabel } from "../layout/StudioSection";

const toast = new ToastMessageService();

const statusClass = (status: string) => {
  if (status === "ready") return "bg-[var(--ky-success-bg)] text-[var(--ky-success)]";
  if (status === "failed") return "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]";
  if (status === "processing" || status === "pending") return "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]";
  return "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]";
};

const statusLabel = (status: string) => {
  if (status === "ready") return "Ready";
  if (status === "failed") return "Failed";
  if (status === "processing") return "Processing";
  if (status === "pending") return "Pending";
  return status;
};

const sourceKind = (type: string) => {
  if (type === "url") return "Website";
  if (type === "file") return "Document";
  if (type === "text" || type === "faq") return "Text";
  if (type === "legacy_whatsapp") return "WhatsApp article";
  return "Knowledge";
};

const SourceIcon = ({ type }: { type: string }) => {
  const Icon = type === "url" ? Globe : type === "file" ? FileText : Type;
  return <Icon className="size-4" aria-hidden />;
};

const sourceStats = (source: TAiKnowledgeSource) => {
  const parts: string[] = [];
  if (source.type === "url" && source.documentCount) {
    parts.push(`${source.documentCount} page${source.documentCount === 1 ? "" : "s"} read`);
  }
  if (source.chunkCount != null && source.status === "ready") {
    parts.push(`${source.chunkCount} section${source.chunkCount === 1 ? "" : "s"} in use`);
  }
  const off = source.excludedPageKeys?.length || 0;
  if (off) parts.push(`${off} page${off === 1 ? "" : "s"} turned off`);
  return parts.join(" · ");
};

/** Ask a question the way a customer would and see which sections Kyra would answer from. */
const KnowledgeSearch = ({ sources }: { sources: TAiKnowledgeSource[] }) => {
  const accountId = useAiAgentStudioStore((state) => state.accountId);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [matches, setMatches] = useState<TAiKnowledgeMatch[] | null>(null);
  const titles = useMemo(() => new Map(sources.map((source) => [source.id, source.title])), [sources]);

  const run = async () => {
    const text = query.trim();
    if (!text || !accountId) return;
    setBusy(true);
    try {
      const response = await aiAgentStudioService.searchKnowledge(accountId, text);
      const doc = response.data?.doc;
      setMatches(Array.isArray(doc) ? doc : []);
    } catch (error: any) {
      toast.error(error?.message || "Couldn't search the knowledge. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <StudioSection
      title="Check what Kyra finds"
      description="Type a question the way a customer would. You'll see the sections Kyra would answer from, best match first."
    >
      <form
        className="flex flex-col gap-3 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <Input
          className="input-field min-w-0 flex-1"
          placeholder="e.g. What services do you offer?"
          aria-label="Test question"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <KyraButton type="submit" variant="secondary" disabled={!query.trim()} loading={busy} loadingText="Searching…">
          <Search aria-hidden />
          Search
        </KyraButton>
      </form>

      {matches ? (
        matches.length ? (
          <ol className="mt-5 space-y-3" aria-label="Sections Kyra found">
            {matches.map((match, index) => (
              <li key={match.id || index} className="rounded-xl border border-[var(--ky-border)] px-4 py-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="min-w-0 truncate text-sm font-medium text-[var(--ky-text)]">
                    {match.title || titles.get(match.sourceId) || "Knowledge"}
                  </p>
                  <span className="rounded-full bg-[var(--ky-bg-surface-sunken)] px-2 py-0.5 text-[11px] tabular-nums text-[var(--ky-text-secondary)]">
                    {Math.round((match.similarity || 0) * 100)}% match
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-[var(--ky-text-secondary)]">
                  {match.metadata?.sourceUrl || titles.get(match.sourceId) || ""}
                </p>
                <p className="mt-2 line-clamp-5 text-[13px] leading-6 break-words whitespace-pre-wrap text-[var(--ky-text)]">
                  {match.content}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-4 text-xs text-[var(--ky-text-secondary)]">
            Nothing matched. Kyra would say it doesn't know, or hand over to your team. Add a page or text that
            answers this question.
          </p>
        )
      ) : null}
    </StudioSection>
  );
};

const KnowledgeSection = () => {
  const knowledge = useAiAgentStudioStore((state) => state.knowledge);
  const createKnowledge = useAiAgentStudioStore((state) => state.createKnowledge);
  const uploadKnowledge = useAiAgentStudioStore((state) => state.uploadKnowledge);
  const removeKnowledge = useAiAgentStudioStore((state) => state.removeKnowledge);
  const reindexKnowledge = useAiAgentStudioStore((state) => state.reindexKnowledge);
  const composer = useAiAgentStudioStore((state) => state.knowledgeComposer);
  const setComposer = useAiAgentStudioStore((state) => state.setKnowledgeComposer);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteContent, setPasteContent] = useState("");
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState<string | null>(null);
  const reviewing = knowledge.find((source) => source.id === reviewId) || null;

  const refresh = async (id: string) => {
    setRefreshing(id);
    try {
      await reindexKnowledge(id);
    } catch (error: any) {
      toast.error(error?.message || "Couldn't refresh this source");
    } finally {
      setRefreshing(null);
    }
  };

  const confirmRemove = (source: TAiKnowledgeSource) =>
    alertManager.show({
      type: "warning",
      title: "Remove this knowledge?",
      message: `Kyra will stop using “${source.title}” and everything read from it is deleted. To stop using only some pages, open Review content and turn those pages off instead.`,
      confirmText: "Remove",
      cancelText: "Cancel",
      onConfirm: () => {
        void removeKnowledge(source.id).catch((error) => toast.error(error?.message || "Couldn't remove it"));
      },
    });

  const addSource = async (payload: {
    type: string;
    title: string;
    content?: string;
    uri?: string;
  }) => {
    setBusy(true);
    try {
      await createKnowledge(payload);
      setUrl("");
      setPasteTitle("");
      setPasteContent("");
      setComposer("idle");
    } catch (error: any) {
      toast.error(error?.message || "Could not add knowledge");
    } finally {
      setBusy(false);
    }
  };

  const crawlPage = async () => {
    let uri = url.trim();
    if (!uri) {
      toast.error("URL is required");
      return;
    }
    if (!/^https?:\/\//i.test(uri)) uri = `https://${uri}`;
    let title = uri;
    try {
      title = new URL(uri).hostname;
    } catch {
      toast.error("Enter a valid URL");
      return;
    }
    await addSource({ type: "url", title, uri, content: "" });
  };

  const pasteText = async () => {
    if (!pasteTitle.trim() || !pasteContent.trim()) {
      toast.error("Title and text are required");
      return;
    }
    await addSource({
      type: "text",
      title: pasteTitle.trim(),
      content: pasteContent.trim(),
    });
  };

  const uploadFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        await uploadKnowledge(file);
      }
    } catch (error: any) {
      toast.error(error?.message || "Could not upload file");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="space-y-5">
      <StudioSection
        title="Knowledge"
        description="The shared corpus your agent answers from."
      >
        <div className="flex flex-wrap gap-2">
          <KyraButton
            variant={composer === "crawl" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setComposer(composer === "crawl" ? "idle" : "crawl")}
          >
            <Globe className="size-3.5" />
            Crawl page
          </KyraButton>
          <KyraButton
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="size-3.5" />
            Upload file
          </KyraButton>
          <KyraButton
            variant={composer === "paste" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setComposer(composer === "paste" ? "idle" : "paste")}
          >
            <FileText className="size-3.5" />
            Paste text
          </KyraButton>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            multiple
            onChange={(e) => void uploadFiles(e.target.files)}
          />
        </div>

        <p className={`mt-3 ${fieldHint}`}>
          Add a website, a document, or the text you want Kyra to learn from.
        </p>

        {composer === "crawl" ? (
          <div className="mt-5 space-y-4 rounded-xl border border-[var(--ky-border)] p-4">
            <div>
              <p className={fieldLabel}>URL</p>
              <Input
                className="input-field mt-1.5"
                placeholder="https://example.com"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </div>
            <p className={fieldHint}>
              Kyra reads the public pages on this site and uses them to answer customers.
            </p>
            <div className="flex justify-end gap-2">
              <KyraButton variant="secondary" size="sm" onClick={() => setComposer("idle")}>
                Cancel
              </KyraButton>
              <KyraButton size="sm" disabled={busy} onClick={() => void crawlPage()}>
                {busy ? "Starting..." : "Crawl page"}
              </KyraButton>
            </div>
          </div>
        ) : null}

        {composer === "paste" ? (
          <div className="mt-5 space-y-4 rounded-xl border border-[var(--ky-border)] p-4">
            <div>
              <p className={fieldLabel}>Title</p>
              <Input
                className="input-field mt-1.5"
                value={pasteTitle}
                onChange={(e) => setPasteTitle(e.target.value)}
              />
            </div>
            <div>
              <p className={fieldLabel}>Text</p>
              <Textarea
                className="input-field mt-1.5 resize-none"
                rows={8}
                value={pasteContent}
                onChange={(e) => setPasteContent(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <KyraButton variant="secondary" size="sm" onClick={() => setComposer("idle")}>
                Cancel
              </KyraButton>
              <KyraButton size="sm" disabled={busy} onClick={() => void pasteText()}>
                {busy ? "Saving..." : "Save"}
              </KyraButton>
            </div>
          </div>
        ) : null}
      </StudioSection>

      <div className="@container space-y-3">
        {knowledge.map((source) => {
          const working = source.status === "pending" || source.status === "processing";
          const stats = sourceStats(source);
          return (
            <div
              key={source.id}
              className="rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-5 py-4 shadow-[var(--ky-shadow-xs)]"
            >
              <div className="flex flex-col gap-4 @3xl:flex-row @3xl:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <span
                    className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
                    aria-hidden
                  >
                    <SourceIcon type={source.type} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <p className="truncate text-sm font-medium text-[var(--ky-text)]">{source.title}</p>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${statusClass(source.status)}`}>
                        {statusLabel(source.status)}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-[var(--ky-text-secondary)]" title={source.uri || undefined}>
                      {sourceKind(source.type)}
                      {source.uri ? ` · ${source.uri}` : ""}
                    </p>
                    {stats ? <p className="mt-1 text-xs text-[var(--ky-text-secondary)]">{stats}</p> : null}
                    {working ? (
                      <p className="mt-1 text-xs text-[var(--ky-warning)]">
                        {source.progressMessage || "Preparing your knowledge..."}
                      </p>
                    ) : null}
                    {source.errorMessage ? (
                      <p className="mt-1 text-xs text-[var(--ky-danger)]">{source.errorMessage}</p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pl-[3.375rem] @3xl:pl-0">
                  {source.type !== "legacy_whatsapp" ? (
                    <KyraButton
                      variant="secondary"
                      size="sm"
                      disabled={working}
                      title={working ? "Wait until this source is ready" : undefined}
                      onClick={() => setReviewId(source.id)}
                    >
                      <Eye aria-hidden />
                      Review content
                    </KyraButton>
                  ) : null}
                  <KyraButton
                    variant="ghost"
                    size="sm"
                    loading={refreshing === source.id}
                    loadingText="Refreshing…"
                    disabled={working}
                    onClick={() => void refresh(source.id)}
                  >
                    <RefreshCw aria-hidden />
                    Refresh
                  </KyraButton>
                  {source.type !== "legacy_whatsapp" ? (
                    <KyraButton
                      variant="ghost"
                      size="sm"
                      className="text-[var(--ky-danger)]"
                      onClick={() => confirmRemove(source)}
                    >
                      <Trash2 aria-hidden />
                      Remove
                    </KyraButton>
                  ) : (
                    <p className="text-xs text-[var(--ky-text-secondary)]">
                      Managed from the existing WhatsApp knowledge editor
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {!knowledge.length && composer === "idle" ? (
          <p className="px-1 text-xs text-[var(--ky-text-secondary)]">
            No knowledge sources yet. Crawl a page or paste text to get started.
          </p>
        ) : null}
      </div>

      {knowledge.some((source) => source.status === "ready") ? <KnowledgeSearch sources={knowledge} /> : null}

      <KnowledgeReviewSheet source={reviewing} onClose={() => setReviewId(null)} />
    </div>
  );
};

export default KnowledgeSection;
