import {
  ArrowLeft,
  BarChart3,
  Bot,
  Check,
  Code2,
  Copy,
  ExternalLink,
  MessageSquareText,
  MousePointerClick,
  Palette,
  Settings2,
  Sparkles,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { enqueueSnackbar } from "notistack";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";

import { KyraButton, KyraFieldLabel, KyraSelectField, KyraSlidingTabs } from "@/components/kyra";
import { FeatureGate } from "@/components/subscription/FeatureGate";
import { Switch } from "@/components/ui/switch";
import { ROUTES } from "@/constants/routes";
import { CHATBOT_PATHS } from "@/constants/routes/chatbot.path";
import { FEATURE } from "@/constants/subscription.constant";
import { useScrollSpy } from "@/hooks/useScrollSpy";
import { cn } from "@/lib/utils";
import { PERMISSIONS, hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useChatFlowStore } from "@/pages/ChatFlows/store/chatflow.store";
import type { ApiError } from "@/types";
import { CARD, Card, ErrorBanner, INPUT, MUTED, PageHeader, Pill, Skeleton } from "@/pages/EmailMarketing/ui/email-ui";

import {
  ANIMATION_OPTIONS,
  AUTO_OPEN_OPTIONS,
  CHATBOT_DEFAULTS,
  COLOR_SWATCHES,
  DELAY_OPTIONS,
  FONT_OPTIONS,
  HEX,
  LANGUAGE_OPTIONS,
  LAUNCHER_SIZES,
  POSITION_OPTIONS,
  SIZE_OPTIONS,
  START_OPTIONS,
  fromApi,
  installCode,
  readableOn,
  toPayload,
  validate,
  type TChatbotConfig,
  type TChatbotConversation,
  type TChatbotErrors,
  type TChatbotForm,
  type TChatbotTheme,
} from "./chatbot-form";
import { chatbotApi } from "./chatbot.service";
import { ChatbotPreview } from "./ChatbotPreview";

const SECTIONS: { id: string; label: string; icon: LucideIcon; saved?: boolean }[] = [
  { id: "basics", label: "Basics", icon: Bot },
  { id: "look", label: "Look", icon: Palette },
  { id: "launcher", label: "Launcher", icon: MousePointerClick },
  { id: "messages", label: "Messages", icon: MessageSquareText },
  { id: "behaviour", label: "Behaviour", icon: Settings2 },
  { id: "branding", label: "Branding", icon: Sparkles },
  { id: "tracking", label: "Tracking", icon: BarChart3 },
  { id: "install", label: "Install", icon: Code2, saved: true },
];

const TEXTAREA = cn(INPUT, "h-auto min-h-[84px] resize-y py-2.5 leading-relaxed");

/** Chatbot settings: create (/chatbot/create) and edit (/chatbot/:id/builder), one page with a live preview. */
export function ChatbotBuilderPage() {
  const { chatBotId } = useParams();
  const accountId = useAuthStore((s) => s.accountId) ?? "";
  const navigate = useNavigate();
  const { hash } = useLocation();
  const permissions = useAccountAccessStore((s) => s.permissions);
  const { flows, fetchFlows } = useChatFlowStore();
  const isNew = !chatBotId;
  const canSave = hasPermission(permissions, isNew ? PERMISSIONS.CHATBOTS.CREATE : PERMISSIONS.CHATBOTS.UPDATE);

  const [form, setForm] = useState<TChatbotForm>(CHATBOT_DEFAULTS);
  const [saved, setSaved] = useState<TChatbotForm>(CHATBOT_DEFAULTS);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<TChatbotErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const load = useCallback(async () => {
    if (!accountId || !chatBotId) return;
    setLoading(true);
    setLoadError("");
    try {
      const res = await chatbotApi.getOne(accountId, chatBotId);
      const next = fromApi(res.data?.docs);
      setForm(next);
      setSaved(next);
    } catch (e) {
      if ((e as ApiError)?.status === 404) setNotFound(true);
      else setLoadError((e as ApiError)?.message || "Couldn't load this chatbot.");
    } finally {
      setLoading(false);
    }
  }, [accountId, chatBotId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (accountId) void fetchFlows(accountId);
  }, [accountId, fetchFlows]);

  // "Copy install code" fallback and other links can point at a section: #cb-section-install.
  useEffect(() => {
    if (!loading && hash.startsWith("#cb-section-")) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [loading, hash]);

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved]);

  // Warn before leaving with unsaved changes (tab close / reload).
  useEffect(() => {
    if (!dirty || !canSave) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, canSave]);

  const set = <K extends keyof TChatbotForm>(key: K, value: TChatbotForm[K]) => setForm((f) => ({ ...f, [key]: value }));
  const setTheme = (patch: Partial<TChatbotTheme>) => setForm((f) => ({ ...f, theme: { ...f.theme, ...patch } }));
  const setConfig = (patch: Partial<TChatbotConfig>) => setForm((f) => ({ ...f, config: { ...f.config, ...patch } }));
  const setConversation = (patch: Partial<TChatbotConversation>) => setForm((f) => ({ ...f, conversation: { ...f.conversation, ...patch } }));

  // Re-check as they type once a save was tried.
  useEffect(() => {
    if (submitted) setErrors(validate(form));
  }, [form, submitted]);

  const save = async () => {
    setSubmitted(true);
    const found = validate(form);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      document.getElementById(`cb-${first}`)?.focus();
      enqueueSnackbar("Check the highlighted fields.", { variant: "warning" });
      return;
    }
    setSaving(true);
    try {
      if (isNew) {
        const res = await chatbotApi.create(accountId, toPayload(form));
        const id = res.data?.docs?.id ?? res.data?.docs?._id;
        enqueueSnackbar("Chatbot created. Add it to your website from Install.", { variant: "success" });
        setSaved(form);
        if (id) navigate(CHATBOT_PATHS.getBuilder(accountId, String(id)), { replace: true });
      } else {
        const res = await chatbotApi.update(accountId, chatBotId!, toPayload(form));
        const next = res.data?.docs ? fromApi(res.data.docs) : form;
        setForm(next);
        setSaved(next);
        enqueueSnackbar("Chatbot saved.", { variant: "success" });
      }
      setSubmitted(false);
    } catch (e) {
      enqueueSnackbar((e as ApiError)?.message || "Couldn't save the chatbot.", { variant: "error" });
    } finally {
      setSaving(false);
    }
  };

  const listPath = CHATBOT_PATHS.getList(accountId);
  const flow = flows.find((f) => f.id === form.flowId);
  const visibleSections = SECTIONS.filter((s) => !s.saved || !isNew);
  const sectionIds = useMemo(() => SECTIONS.filter((s) => !s.saved || !isNew).map((s) => `cb-section-${s.id}`), [isNew]);
  const spy = useScrollSpy(sectionIds, { enabled: !loading && !notFound });

  if (notFound) {
    return (
      <Shell>
        <div className={cn(CARD, "mx-auto mt-10 max-w-md p-8 text-center")}>
          <Bot className="mx-auto size-8 text-[var(--ky-text-secondary)]" aria-hidden />
          <h1 className="mt-3 text-base font-semibold text-[var(--ky-text)]">Chatbot not found</h1>
          <p className={cn("mt-1 text-sm", MUTED)}>It may have been deleted, or it belongs to another workspace.</p>
          <KyraButton asChild variant="secondary" className="mt-5">
            <Link to={listPath}>Back to chatbots</Link>
          </KyraButton>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <PageHeader
        eyebrow="Automation"
        icon={Bot}
        title={isNew ? "New chatbot" : saved.name || "Chatbot"}
        description={isNew ? "Set it up, watch the preview change as you go, then add it to your website." : "Change how your website chatbot looks and behaves. The preview updates as you go."}
        back={
          <Link to={listPath} className={cn("mb-2 inline-flex items-center gap-1.5 text-xs font-medium hover:text-[var(--ky-text)]", MUTED)}>
            <ArrowLeft className="size-3.5" aria-hidden /> Chatbots
          </Link>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isNew && !loading && (form.status ? <Pill tone="success">Active</Pill> : <Pill tone="neutral">Off</Pill>)}
            {canSave && (
              <KyraButton onClick={save} loading={saving} loadingText="Saving…" disabled={loading || (!isNew && !dirty)}>
                <Check aria-hidden /> {isNew ? "Create chatbot" : "Save changes"}
              </KyraButton>
            )}
          </div>
        }
      />

      {!canSave && (
        <p className={cn(CARD, "mt-5 flex items-center gap-2 px-4 py-3 text-sm", MUTED)}>
          <TriangleAlert className="size-4 shrink-0 text-[var(--ky-warning,#D97706)]" aria-hidden /> You can view this chatbot. Ask an admin for edit access to change it.
        </p>
      )}

      <nav aria-label="Chatbot sections" className={cn(CARD, "sticky top-0 z-20 mt-5 p-1.5 shadow-sm")}>
        <KyraSlidingTabs
          mode="nav"
          label="Chatbot sections"
          value={spy.active}
          onChange={spy.jump}
          className="mx-0 px-0"
          items={visibleSections.map((s) => ({ value: `cb-section-${s.id}`, label: s.label, icon: <s.icon className="size-4" aria-hidden /> }))}
        />
      </nav>

      {loadError && (
        <div className="mt-5">
          <ErrorBanner text={loadError} onRetry={load} />
        </div>
      )}

      <div className="@container mt-5">
        <div className="grid items-start gap-5 @5xl:grid-cols-[minmax(0,1fr)_380px]">
          <fieldset disabled={!canSave || loading} className="min-w-0 space-y-5">
            {loading ? (
              <>
                <Skeleton className="h-56 rounded-2xl" />
                <Skeleton className="h-72 rounded-2xl" />
              </>
            ) : (
              <>
                {/* Basics */}
                <Card id="cb-section-basics" title="Basics" icon={Bot} className="scroll-mt-20">
                  <div className="grid gap-4 @3xl:grid-cols-2">
                    <TextField id="cb-name" label="Name" requirement="required" value={form.name} onChange={(v) => set("name", v)} placeholder="e.g. Website help" maxLength={80} error={errors.name} hint="Shown at the top of the chat window." />
                    <ToggleRow
                      id="cb-status"
                      label="Chatbot is on"
                      hint={form.status ? "Answering visitors on your website." : "Hidden on your website until you turn it on."}
                      checked={form.status}
                      onChange={(v) => set("status", v)}
                      boxed
                    />
                    <div className="@3xl:col-span-2">
                      <TextArea id="cb-description" label="Description" requirement="optional" value={form.description} onChange={(v) => set("description", v)} placeholder="What does this chatbot help with? Only your team sees this." maxLength={500} />
                    </div>
                    <div className="@3xl:col-span-2">
                      <KyraSelectField
                        id="cb-flow"
                        label="Conversation flow"
                        requirement="optional"
                        value={form.flowId || "none"}
                        onValueChange={(v) => set("flowId", v === "none" ? "" : v)}
                        options={[{ value: "none", label: "No flow: welcome message only" }, ...flows.map((f) => ({ value: f.id, label: `${f.name}${f.status === "published" ? "" : ` (${f.status})`}` }))]}
                        hint={
                          <span className="flex flex-wrap items-center gap-x-1">
                            The questions and answers the bot walks visitors through.
                            <Link to={`${ROUTES.DASHBOARD}/settings/chatflows`} className="inline-flex items-center gap-1 font-medium text-[var(--ky-primary-text)] hover:underline">
                              Manage flows <ExternalLink className="size-3" aria-hidden />
                            </Link>
                          </span>
                        }
                      />
                      {flow && flow.status !== "published" && (
                        <p className="mt-2 flex items-start gap-1.5 text-xs text-[var(--ky-warning-text,#B45309)]">
                          <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden /> “{flow.name}” is a {flow.status}. Publish it in Chatflows, or the chatbot will only show the welcome message.
                        </p>
                      )}
                    </div>
                  </div>
                </Card>

                {/* Look */}
                <Card id="cb-section-look" title="Look" icon={Palette} className="scroll-mt-20">
                  <div className="grid gap-5 @3xl:grid-cols-2">
                    <ColorField
                      id="cb-backgroundColor"
                      label="Main colour"
                      hint="Header, your visitor's messages, buttons and the launcher."
                      value={form.theme.backgroundColor}
                      error={errors.backgroundColor}
                      onChange={(v) => setTheme({ backgroundColor: v, ...(HEX.test(v) ? { userMessageColor: readableOn(v) === "#111827" ? "#111827" : "#FFFFFF" } : {}) })}
                    />
                    <div className="space-y-5">
                      <ColorField id="cb-userMessageColor" label="Text on the main colour" hint="Picked for you to stay readable; change it if you like." value={form.theme.userMessageColor} error={errors.userMessageColor} onChange={(v) => setTheme({ userMessageColor: v })} swatches={["#FFFFFF", "#111827"]} />
                      <ColorField id="cb-messageColor" label="Bot message text" value={form.theme.messageColor} error={errors.messageColor} onChange={(v) => setTheme({ messageColor: v })} swatches={["#111827", "#1F2937", "#374151", "#3B5D50"]} />
                    </div>
                    <KyraSelectField id="cb-font" label="Font" value={form.theme.typeface} onValueChange={(v) => setTheme({ typeface: v })} options={FONT_OPTIONS} searchable={false} />
                    <KyraSelectField id="cb-size" label="Text size" value={String(form.theme.fontSize)} onValueChange={(v) => setTheme({ fontSize: Number(v) })} options={SIZE_OPTIONS} searchable={false} />
                    <ToggleRow id="cb-rounded" label="Rounded corners" hint="Soft, rounded chat bubbles and window." checked={form.theme.roundedCorners} onChange={(v) => setTheme({ roundedCorners: v })} />
                    <ToggleRow id="cb-timestamps" label="Show message times" checked={form.theme.showTimestamps} onChange={(v) => setTheme({ showTimestamps: v })} />
                    <ToggleRow id="cb-avatar-on" label="Show a picture" hint="Next to the bot's messages and in the header." checked={form.theme.showAvatar} onChange={(v) => setTheme({ showAvatar: v })} />
                    {form.theme.showAvatar && (
                      <TextField id="cb-avatarUrl" label="Picture link" requirement="optional" value={form.theme.avatarUrl} onChange={(v) => setTheme({ avatarUrl: v })} placeholder="https://yourwebsite.com/logo.png" type="url" inputMode="url" error={errors.avatarUrl} hint="Leave empty to use the bot icon. A square image works best." />
                    )}
                  </div>
                  <details className="group mt-5 rounded-xl border border-[var(--ky-border)] px-4 py-3">
                    <summary className="cursor-pointer text-sm font-medium text-[var(--ky-text)] marker:text-[var(--ky-text-secondary)]">Advanced: custom CSS</summary>
                    <div className="mt-3">
                      <TextArea id="cb-css" label="Custom CSS" requirement="optional" value={form.theme.customCSS} onChange={(v) => setTheme({ customCSS: v })} placeholder=".kyra-chat-header { letter-spacing: .2px; }" maxLength={5000} mono hint="Added to the widget on your website. For your developer: it isn't shown in the preview." />
                    </div>
                  </details>
                </Card>

                {/* Launcher */}
                <Card id="cb-section-launcher" title="Launcher and position" icon={MousePointerClick} className="scroll-mt-20">
                  <div className="grid gap-5 @3xl:grid-cols-2">
                    <KyraSelectField id="cb-position" label="Where it sits on the page" value={form.theme.widgetPosition} onValueChange={(v) => setTheme({ widgetPosition: v as TChatbotTheme["widgetPosition"] })} options={POSITION_OPTIONS} searchable={false} />
                    <KyraSelectField id="cb-animation" label="How the chat opens" value={form.theme.animationStyle} onValueChange={(v) => setTheme({ animationStyle: v as TChatbotTheme["animationStyle"] })} options={ANIMATION_OPTIONS} searchable={false} />
                    <ToggleRow id="cb-launcher" label="Show the chat button" hint="The round button visitors click to open the chat." checked={form.theme.showLauncher} onChange={(v) => setTheme({ showLauncher: v })} />
                    {form.theme.showLauncher && (
                      <KyraSelectField id="cb-launcher-size" label="Button size" value={String(form.theme.launcherSize)} onValueChange={(v) => setTheme({ launcherSize: Number(v) })} options={LAUNCHER_SIZES.some((o) => o.value === String(form.theme.launcherSize)) ? LAUNCHER_SIZES : [...LAUNCHER_SIZES, { value: String(form.theme.launcherSize), label: `${form.theme.launcherSize} px` }]} searchable={false} />
                    )}
                    {form.theme.showLauncher && (
                      <div className="@3xl:col-span-2">
                        <TextField id="cb-launcher-label" label="Label next to the button" requirement="optional" value={form.theme.launcherLabel} onChange={(v) => setTheme({ launcherLabel: v })} placeholder="Need help? Chat with us" maxLength={120} hint="Shown while the chat is closed. Close the preview chat to see it." />
                      </div>
                    )}
                  </div>
                </Card>

                {/* Messages */}
                <Card id="cb-section-messages" title="Messages" icon={MessageSquareText} className="scroll-mt-20">
                  <div className="grid gap-5 @3xl:grid-cols-2">
                    <div className="space-y-3 @3xl:col-span-2">
                      <ToggleRow id="cb-welcome-on" label="Greet visitors" hint="The first message when someone opens the chat." checked={form.conversation.showWelcomeMessage} onChange={(v) => setConversation({ showWelcomeMessage: v })} />
                      {form.conversation.showWelcomeMessage && <TextArea id="cb-welcome" label="Welcome message" value={form.conversation.welcomeMessage} onChange={(v) => setConversation({ welcomeMessage: v })} maxLength={500} />}
                    </div>
                    <TextArea id="cb-fallback" label="When the bot doesn't understand" value={form.conversation.fallbackMessage} onChange={(v) => setConversation({ fallbackMessage: v })} maxLength={500} />
                    <TextArea id="cb-waiting" label="While connecting to your team" value={form.conversation.waitingMessage} onChange={(v) => setConversation({ waitingMessage: v })} maxLength={500} />
                    <div className="@3xl:col-span-2">
                      <TextArea id="cb-thanks" label="At the end of the chat" value={form.conversation.thankyouMessage} onChange={(v) => setConversation({ thankyouMessage: v })} maxLength={500} />
                    </div>
                  </div>
                </Card>

                {/* Behaviour */}
                <Card id="cb-section-behaviour" title="Behaviour" icon={Settings2} className="scroll-mt-20">
                  <div className="grid gap-5 @3xl:grid-cols-2">
                    <KyraSelectField
                      id="cb-auto-open"
                      label="Open the chat by itself"
                      value={form.config.autoOpenAfterSeconds == null ? "never" : String(form.config.autoOpenAfterSeconds)}
                      onValueChange={(v) => setConfig({ autoOpenAfterSeconds: v === "never" ? null : Number(v) })}
                      options={AUTO_OPEN_OPTIONS.some((o) => o.value === String(form.config.autoOpenAfterSeconds ?? "never")) ? AUTO_OPEN_OPTIONS : [...AUTO_OPEN_OPTIONS, { value: String(form.config.autoOpenAfterSeconds), label: `After ${form.config.autoOpenAfterSeconds} seconds` }]}
                      searchable={false}
                    />
                    <KyraSelectField id="cb-start" label="Start the conversation" value={form.config.initiateChatbot} onValueChange={(v) => setConfig({ initiateChatbot: v as TChatbotConfig["initiateChatbot"] })} options={START_OPTIONS} searchable={false} />
                    <KyraSelectField id="cb-language" label="Language" value={form.config.language} onValueChange={(v) => setConfig({ language: v as TChatbotConfig["language"] })} options={LANGUAGE_OPTIONS} searchable={false} />
                    <KyraSelectField id="cb-delay" label="Reply speed" value={String(form.config.responseInterval)} onValueChange={(v) => setConfig({ responseInterval: Number(v) as 0 | 1 | 2 })} options={DELAY_OPTIONS} searchable={false} />
                    <ToggleRow id="cb-typing" label="Show “typing…” before replies" checked={form.config.showTypingIndicator} onChange={(v) => setConfig({ showTypingIndicator: v })} />
                    <ToggleRow id="cb-rating" label="Ask for a rating at the end" checked={form.config.enableRantingAndFeedback} onChange={(v) => setConfig({ enableRantingAndFeedback: v })} />
                    <ToggleRow id="cb-transcript" label="Offer a copy of the chat" hint="Visitors can get the conversation by email." checked={form.config.chat_transcript} onChange={(v) => setConfig({ chat_transcript: v })} />
                    <ToggleRow id="cb-voice" label="Allow voice notes" checked={form.config.enableVoiceNote} onChange={(v) => setConfig({ enableVoiceNote: v })} />
                  </div>
                </Card>

                {/* Branding */}
                <Card id="cb-section-branding" title="Branding" icon={Sparkles} className="scroll-mt-20">
                  <div className="space-y-4">
                    <ToggleRow id="cb-branding" label="Show a line under the chat" hint={form.config.showBranding ? "Shows “Powered by Kyra” unless you add your own text." : "Nothing is shown under the chat."} checked={form.config.showBranding} onChange={(v) => setConfig({ showBranding: v })} />
                    {form.config.showBranding && (
                      <div className="space-y-3 rounded-xl border border-[var(--ky-border)] p-4">
                        <ToggleRow id="cb-brand-own" label="Use your own text" checked={form.config.enableBrandLabel} onChange={(v) => setConfig({ enableBrandLabel: v })} />
                        <TextField
                          id="cb-brandLabelText"
                          label="Your text"
                          value={form.config.brandLabelText}
                          onChange={(v) => setConfig({ brandLabelText: v })}
                          placeholder="e.g. Chat by Aarohi Retail"
                          maxLength={80}
                          disabled={!form.config.enableBrandLabel}
                          error={errors.brandLabelText}
                        />
                      </div>
                    )}
                  </div>
                </Card>

                {/* Tracking */}
                <Card id="cb-section-tracking" title="Tracking" icon={BarChart3} className="scroll-mt-20">
                  <div className="space-y-4">
                    <ToggleRow
                      id="cb-track"
                      label="Send chat events to Google Analytics"
                      hint="Opens, conversations, messages, option clicks, leads and finished chats go to your website's Google Tag Manager or GA4. No names, emails or phone numbers are sent."
                      checked={form.config.trackEvents}
                      onChange={(v) => setConfig({ trackEvents: v })}
                    />
                    {form.config.trackEvents && (
                      <div className="grid gap-4 rounded-xl border border-[var(--ky-border)] p-4 @3xl:grid-cols-2">
                        <TextField
                          id="cb-gtmId"
                          label="Google Tag Manager container id"
                          requirement="optional"
                          value={form.config.gtmId}
                          onChange={(v) => setConfig({ gtmId: v })}
                          placeholder="GTM-ABC1234"
                          maxLength={16}
                          error={errors.gtmId}
                        />
                        <TextField
                          id="cb-ga4Id"
                          label="GA4 measurement id"
                          requirement="optional"
                          value={form.config.ga4MeasurementId}
                          onChange={(v) => setConfig({ ga4MeasurementId: v })}
                          placeholder="G-ABC123DEF4"
                          maxLength={20}
                          error={errors.ga4MeasurementId}
                        />
                        <p className={cn(MUTED, "text-xs @3xl:col-span-2")}>
                          Already have Google Tag Manager or GA4 on your website? Leave these empty: events go to it on their own.
                          Events are named <code>kyra_chat_open</code>, <code>kyra_chat_close</code>, <code>kyra_chat_start</code>,{" "}
                          <code>kyra_chat_message</code>, <code>kyra_chat_option</code>, <code>kyra_chat_lead</code> and <code>kyra_chat_end</code>.
                        </p>
                      </div>
                    )}
                  </div>
                </Card>

                {/* Install */}
                {!isNew && chatBotId && <InstallCard accountId={accountId} chatbotId={chatBotId} active={saved.status} />}
              </>
            )}
          </fieldset>

          <aside className="min-w-0 @5xl:sticky @5xl:top-20" aria-label="Live preview">
            <ChatbotPreview form={form} />
          </aside>
        </div>
      </div>

      {canSave && !isNew && dirty && !loading && (
        <div className="sticky bottom-4 z-30 mt-6 flex justify-center">
          <div className={cn(CARD, "flex flex-wrap items-center gap-3 px-4 py-2.5 shadow-[var(--ky-shadow-lg,0_10px_30px_rgba(0,0,0,0.12))]")} role="status">
            <span className="text-sm font-medium text-[var(--ky-text)]">Unsaved changes</span>
            <KyraButton variant="ghost" size="sm" onClick={() => { setForm(saved); setSubmitted(false); setErrors({}); }} disabled={saving}>
              Discard
            </KyraButton>
            <KyraButton size="sm" onClick={save} loading={saving} loadingText="Saving…">
              Save changes
            </KyraButton>
          </div>
        </div>
      )}
    </Shell>
  );
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <FeatureGate feature={FEATURE.CHATBOTS}>
      <div className="min-h-full bg-[var(--ky-bg-canvas)] px-4 py-6 sm:px-6 lg:px-8">{children}</div>
    </FeatureGate>
  );
}

function InstallCard({ accountId, chatbotId, active }: { accountId: string; chatbotId: string; active: boolean }) {
  return (
    <Card id="cb-section-install" title="Add it to your website" icon={Code2} className="scroll-mt-20">
      <p className={cn("text-sm", MUTED)}>
        Paste this just before <code className="rounded bg-[var(--ky-bg-surface-sunken)] px-1.5 py-0.5 font-mono text-xs text-[var(--ky-text)]">&lt;/body&gt;</code> on every page where the chat should appear. Changes you save here reach your website on its next page load: no need to paste it again.
      </p>
      {!active && (
        <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-[var(--ky-warning-bg,#FEF3C7)] px-3 py-2 text-xs text-[var(--ky-warning-text,#92400E)]">
          <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden /> The chatbot is off, so it won't show on your website until you turn it on in Basics and save.
        </p>
      )}
      <div className="mt-4 space-y-4">
        <CodeBlock title="Website (HTML, WordPress, Shopify, Wix…)" code={installCode(accountId, chatbotId, "html")} />
        <CodeBlock title="Next.js" code={installCode(accountId, chatbotId, "next")} />
      </div>
    </Card>
  );
}

function CodeBlock({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      enqueueSnackbar("Couldn't copy. Select the code and copy it instead.", { variant: "error" });
    }
  };
  return (
    <div className="overflow-hidden rounded-xl border border-[var(--ky-border)]">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-3 py-1.5">
        <span className="text-xs font-medium text-[var(--ky-text)]">{title}</span>
        <KyraButton variant="ghost" size="sm" onClick={copy} className="h-8" aria-label={`Copy ${title} code`}>
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />} {copied ? "Copied" : "Copy"}
        </KyraButton>
      </div>
      <pre className="overflow-x-auto bg-[var(--ky-bg-surface)] p-3 font-mono text-xs leading-relaxed text-[var(--ky-text)] [scrollbar-width:thin]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  requirement,
  hint,
  error,
  ...rest
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  requirement?: "required" | "optional";
  hint?: ReactNode;
  error?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "id">) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <KyraFieldLabel htmlFor={id} label={label} requirement={requirement} />
      <input id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error || undefined} aria-required={requirement === "required" || undefined} aria-describedby={describedBy} className={INPUT} {...rest} />
      {error ? (
        <p id={`${id}-error`} className="text-xs text-[var(--ky-danger)]">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className={cn("text-xs", MUTED)}>{hint}</p>
      ) : null}
    </div>
  );
}

function TextArea({ id, label, value, onChange, requirement, hint, maxLength, placeholder, mono }: { id: string; label: string; value: string; onChange: (v: string) => void; requirement?: "required" | "optional"; hint?: ReactNode; maxLength?: number; placeholder?: string; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <KyraFieldLabel htmlFor={id} label={label} requirement={requirement} />
        {maxLength && value.length > maxLength * 0.8 && <span className={cn("text-xs tabular-nums", MUTED)}>{value.length}/{maxLength}</span>}
      </div>
      <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} maxLength={maxLength} placeholder={placeholder} aria-describedby={hint ? `${id}-hint` : undefined} className={cn(TEXTAREA, mono && "font-mono text-xs")} />
      {hint && <p id={`${id}-hint`} className={cn("text-xs", MUTED)}>{hint}</p>}
    </div>
  );
}

function ToggleRow({ id, label, hint, checked, onChange, boxed }: { id: string; label: string; hint?: ReactNode; checked: boolean; onChange: (v: boolean) => void; boxed?: boolean }) {
  return (
    <div className={cn("flex items-start justify-between gap-4", boxed && "rounded-xl border border-[var(--ky-border)] px-4 py-3")}>
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium text-[var(--ky-text)]">{label}</label>
        {hint && <p id={`${id}-hint`} className={cn("mt-0.5 text-xs", MUTED)}>{hint}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} aria-describedby={hint ? `${id}-hint` : undefined} className="mt-0.5 shrink-0" />
    </div>
  );
}

function ColorField({ id, label, hint, value, onChange, error, swatches = COLOR_SWATCHES }: { id: string; label: string; hint?: string; value: string; onChange: (v: string) => void; error?: string; swatches?: string[] }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-medium text-[var(--ky-text)]">{label}</legend>
      {hint && <p className={cn("mt-0.5 text-xs", MUTED)}>{hint}</p>}
      <div role="radiogroup" aria-label={label} className="mt-2.5 flex flex-wrap gap-2">
        {swatches.map((swatch) => {
          const selected = swatch.toUpperCase() === value.toUpperCase();
          return (
            <button
              key={swatch}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={swatch}
              onClick={() => onChange(swatch)}
              className={cn(
                "grid size-8 place-items-center rounded-full border border-[var(--ky-border-strong)] outline-none ring-offset-2 ring-offset-[var(--ky-bg-surface)] transition focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                selected && "ring-2 ring-[var(--ky-text)]",
              )}
              style={{ backgroundColor: swatch }}
            >
              {selected && <Check className="size-4" style={{ color: readableOn(swatch) }} aria-hidden />}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <span aria-hidden className="size-10 shrink-0 rounded-[10px] border border-[var(--ky-border)]" style={{ backgroundColor: HEX.test(text) ? text : "transparent" }} />
        <label htmlFor={id} className="sr-only">{label}: colour code</label>
        <input
          id={id}
          value={text}
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => {
            const raw = e.target.value.trim();
            const next = (raw.startsWith("#") ? raw : `#${raw}`).toUpperCase();
            setText(next);
            onChange(next);
          }}
          className={cn(INPUT, "w-32 font-mono uppercase")}
        />
      </div>
      {error && <p id={`${id}-error`} className="mt-1.5 text-xs text-[var(--ky-danger)]">{error}</p>}
    </fieldset>
  );
}

export default ChatbotBuilderPage;
