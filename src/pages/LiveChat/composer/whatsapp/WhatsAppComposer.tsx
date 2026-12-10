import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { ChevronDown, FileText, Mic, Paperclip, SendHorizontal, Slash, Smile } from "lucide-react";
import ComposerActions from "./components/ComposerActions";
import ComposerContent from "./components/ComposerContent";
import ComposerPreview from "./components/ComposerPreview";
import CannedMessagePopup from "./components/composerActions/CannedMessagePopup";
import EmojiPopover from "./components/composerActions/EmojiPopup";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { TTemplate } from "@/pages/Channels/whatsapp/types/templates";
import { TemplatePickerSheet } from "../../inbox/TemplatePickerSheet";

import { useAuthStore } from "@/stores";
import { useConversationStore } from "../../store/conversation.store";
import { useChatSender } from "./hooks/useChatSender";
import { useWhatsappComposer } from "./hooks/useWhatsappComposer";
import { buildFormData } from "./utils/buildFormData";
import { buildOutgoingMessage } from "./utils/buildOutgoingMessage";
import { buildWhatsappPayload } from "./utils/buildWhatsappPayload";
import { buildTemplatePayload } from "./utils/buildTemplatePayload";
import { buildTemplateOutgoingMessage } from "./utils/buildTemplateOutgoingMessage";
import { getTemplateParams, unsupportedReason, validateTemplateValues } from "./utils/templateParams";
import { useCannedMessageStore } from "@/pages/Channels/whatsapp/store/canned-message.store";
import type { TCannedMessage } from "@/pages/Channels/whatsapp/types/canned-message.type";
import {
  filterCannedMessages,
  getActiveSlashToken,
  replaceSlashToken,
  resolveCannedVariables,
} from "@/pages/Channels/whatsapp/utils/canned-message.utils";
import { ToastMessageService } from "@/services";
import type { AttachmentType } from "./hooks/useWhatsappComposer";

/**
 * WhatsApp reply box (Figma "N6"): message, then emoji · attach · voice · template ·
 * canned replies, and Send (or Send & close). Once the 24-hour window has closed only an
 * approved template can go out: "Choose template" opens the picker.
 */
const WhatsAppComposer = ({ onSendAndClose }: { onSendAndClose?: () => Promise<void> | void }) => {
  const accountId = useAuthStore((state) => state.accountId);
  const accountName = useAuthStore((state) => state.accountName);
  const user = useAuthStore((state) => state.user);
  const selectedConversationId = useConversationStore(
    (state) => state.selectedConversationId,
  );

  const conversation = useConversationStore((state) =>
    state.conversations.find(
      (item) => item.id === selectedConversationId,
    ),
  );

  const composer = useWhatsappComposer();
  const { sendMessage } = useChatSender();
  const toastService = useMemo(() => new ToastMessageService(), []);

  const { messages, loading, error, fetchMessages, markUsed } =
    useCannedMessageStore((state) => state);

  const [cursor, setCursor] = useState(0);
  const [slashOpen, setSlashOpen] = useState(false);
  const [popupSearch, setPopupSearch] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const dismissedRef = useRef(false);
  const lastQueryRef = useRef("");

  // Re-check every 30 s so the box switches to templates when the window closes.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const is24HourWindowOpen =
    !!conversation?.customerWindowExpiresAt &&
    new Date(conversation.customerWindowExpiresAt).getTime() > now;
  const [pickerOpen, setPickerOpen] = useState(false);

  const slashToken = useMemo(
    () => getActiveSlashToken(composer.message, cursor),
    [composer.message, cursor],
  );

  const publishedMessages = useMemo(
    () => messages.filter((item) => item.status === "PUBLISHED"),
    [messages],
  );

  const filteredCanned = useMemo(
    () =>
      filterCannedMessages(
        publishedMessages,
        popupSearch || slashToken?.query || "",
      ),
    [publishedMessages, popupSearch, slashToken?.query],
  );

  useEffect(() => {
    if (!slashToken) {
      dismissedRef.current = false;
      lastQueryRef.current = "";
      setSlashOpen(false);
      setPopupSearch("");
      setHighlightedIndex(0);
      return;
    }

    if (
      dismissedRef.current &&
      slashToken.query === lastQueryRef.current
    ) {
      return;
    }

    dismissedRef.current = false;
    lastQueryRef.current = slashToken.query;
    setSlashOpen((open) => {
      if (!open) {
        composer.setShowEmojiPicker(false);
        composer.setShowAttachmentMenu(false);
        composer.setShowTemplateMenu(false);
      }
      return true;
    });
    setPopupSearch(slashToken.query);
    setHighlightedIndex(0);
  }, [slashToken?.query, slashToken?.start]);

  useEffect(() => {
    if (!slashOpen || !accountId) return;
    void fetchMessages(String(accountId));
  }, [slashOpen, accountId, fetchMessages]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [popupSearch, filteredCanned.length]);

  useEffect(() => {
    if (!slashOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (wrapRef.current?.contains(event.target as Node)) return;
      dismissedRef.current = true;
      lastQueryRef.current = slashToken?.query || "";
      setSlashOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [slashOpen, slashToken?.query]);

  const closeSlashPopup = () => {
    dismissedRef.current = true;
    lastQueryRef.current = slashToken?.query || "";
    setSlashOpen(false);
  };

  const variableContext = {
    customerName: conversation?.contact?.name,
    customerPhone: conversation?.contact?.phoneNumber,
    customerEmail: conversation?.contact?.email,
    agentName: `${user?.userProfile?.firstName || user?.firstName || ""} ${
      user?.userProfile?.lastName || user?.lastName || ""
    }`.trim(),
    propertyName: accountName,
  };

  const applyCannedMessage = (canned: TCannedMessage) => {
    const resolved = resolveCannedVariables(canned.text || "", variableContext);
    const token = slashToken;
    const sourceText = composer.message;

    if (canned.type !== "text") {
      if (!canned.media?.url) {
        toastService.error("This canned message media is no longer available");
        if (token) {
          composer.setMessage(
            replaceSlashToken(sourceText, token.start, token.end, resolved),
          );
        }
        closeSlashPopup();
        return;
      }

      const leftover = (
        token
          ? replaceSlashToken(sourceText, token.start, token.end, "")
          : sourceText
      ).trim();
      const caption = [leftover, resolved].filter(Boolean).join("\n\n");

      // Audio can't carry text on WhatsApp: keep the text in the box to send on its own.
      const isAudio = canned.type === "audio";
      composer.setMessage(isAudio ? caption : "");
      composer.handleCannedMedia(
        {
          url: canned.media.url,
          fileName: canned.media.fileName,
          mimeType: canned.media.mimeType,
          size: canned.media.size,
          type: canned.type as AttachmentType,
        },
        isAudio ? "" : caption,
      );
    } else {
      const next = token
        ? replaceSlashToken(sourceText, token.start, token.end, resolved)
        : `${sourceText}${resolved}`;
      composer.setMessage(next);
      requestAnimationFrame(() => {
        const el = composer.inputRef.current;
        if (!el) return;
        const pos = (token?.start || 0) + resolved.length;
        el.focus();
        el.setSelectionRange(pos, pos);
        setCursor(pos);
      });
    }

    if (accountId) markUsed(String(accountId), canned.id);
    closeSlashPopup();
  };

  const handleComposerKeyDown = (
    event: KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (!slashOpen) return false;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlightedIndex((index) =>
        Math.min(index + 1, Math.max(filteredCanned.length - 1, 0)),
      );
      return true;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((index) => Math.max(index - 1, 0));
      return true;
    }

    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const selected = filteredCanned[highlightedIndex];
      if (selected) applyCannedMessage(selected);
      return true;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      closeSlashPopup();
      return true;
    }

    return false;
  };

  const handleSend = async () => {
    const outgoing = buildOutgoingMessage(composer as any);

    if (!outgoing) return false;

    const payload = buildWhatsappPayload(
      String(conversation?.contact?.phoneNumber),
      outgoing,
    );

    if (!payload) return false;

    const formData = buildFormData(payload);
    await sendMessage({
      accountId: accountId as string,
      formData,
      outgoing,
      conversationId: String(selectedConversationId),
    });
    return true;
  };

  /** Send (and optionally close the chat). The text is read before the box is cleared. */
  const submit = async (close = false) => {
    const sending = handleSend();
    composer.setMessage("");
    composer.removeAttachment();
    composer.setShowEmojiPicker(false);
    const sent = await sending;
    if (sent && close) await onSendAndClose?.();
  };

  /** Template, with its variable values, or straight away when it has none. */
  const handleSendTemplate = async (
    template: TTemplate | null = composer.selectedTemplate,
    values: Record<string, string> = composer.templateVariableValues,
  ) => {
    if (!template) return;

    // Never let a template out with a missing or invalid value: WhatsApp would reject it.
    const missing = validateTemplateValues(getTemplateParams(template), values);
    if (Object.keys(missing).length) {
      composer.handleTemplate(template, { customerName: conversation?.contact?.name ?? undefined });
      composer.setTemplateVariableValues(values);
      toastService.error("Fill in every template value before sending.");
      return;
    }

    const payload = buildTemplatePayload({
      phoneNumber: String(conversation?.contact?.phoneNumber),
      template,
      variables: values,
    });

    const formData = buildFormData(payload);

    const outgoing = buildTemplateOutgoingMessage(template, values);

    composer.setShowVariableMapping(false);
    await sendMessage({
      accountId: accountId as string,
      formData,
      outgoing,
      conversationId: String(selectedConversationId),
    });
  };

  const applyTemplate = (template: TTemplate) => {
    const reason = unsupportedReason(template);
    if (reason) {
      toastService.error(reason);
      return;
    }
    setPickerOpen(false);
    const params = composer.handleTemplate(template, { customerName: conversation?.contact?.name ?? undefined });
    // Nothing to fill in: it goes now. Otherwise the form opens and checks every value first.
    if (!params.length) void handleSendTemplate(template, {});
  };

  /** Emoji go where the caret is (not always at the end); the picker stays open for more. */
  const insertEmoji = (emoji: string) => {
    const el = composer.inputRef.current as HTMLTextAreaElement | null;
    const text = composer.message;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? start;
    const next = text.slice(0, start) + emoji + text.slice(end);
    const caret = start + emoji.length;
    composer.setMessage(next);
    setCursor(caret);
    requestAnimationFrame(() => el?.setSelectionRange(caret, caret));
  };

  const hasAttachment = Boolean(composer.selectedAttachmentType || composer.cannedMedia);
  const canSend = !composer.sending && (Boolean(composer.message.trim()) || hasAttachment);
  const busyAudio = composer.isRecording || (composer.recordedAudio && composer.recordedAudioUrl);

  const actions = (
    <ComposerActions
      showAttachmentMenu={composer.showAttachmentMenu}
      showTemplateMenu={false}
      isRecording={composer.isRecording}
      onTemplateSelected={applyTemplate}
      onCloseAttachment={() => composer.setShowAttachmentMenu(false)}
      onCloseTemplate={() => composer.setShowTemplateMenu(false)}
      onAttachmentSelected={composer.handleAttachment}
      showVariableMapping={composer.showVariableMapping}
      selectedTemplate={composer.selectedTemplate}
      templateVariables={composer.templateVariables}
      templateVariableValues={composer.templateVariableValues}
      onVariableChange={composer.handleVariableChange}
      onCloseVariableMapping={() => composer.setShowVariableMapping(false)}
      onSendTemplate={() => void handleSendTemplate()}
    />
  );

  const picker = (
    <TemplatePickerSheet open={pickerOpen} onOpenChange={setPickerOpen} accountId={String(accountId || "")} onUse={applyTemplate} />
  );

  // Window closed: templates only (Figma "Chat · Expired window").
  if (!is24HourWindowOpen) {
    return (
      <div className="relative space-y-3 p-3 sm:p-4">
        {actions}
        <p className="rounded-xl bg-[color-mix(in_oklab,#f59e0b_20%,var(--ky-bg-surface))] px-4 py-3 text-sm font-semibold text-[color-mix(in_oklab,#92400e_90%,var(--ky-text))]">
          Only approved templates can be sent
          <span className="mt-0.5 block text-xs font-normal opacity-90">The customer hasn't written in the last 24 hours. Send a template to restart the chat.</span>
        </p>
        <button type="button" onClick={() => setPickerOpen(true)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--ky-brand-solid)] px-4 text-sm font-semibold text-[var(--ky-brand-on-solid)]">
          <FileText className="size-4" /> Choose template
        </button>
        {picker}
      </div>
    );
  }

  const tool = (label: string, icon: React.ReactNode, onClick: () => void, active = false) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          onClick={onClick}
          aria-label={label}
          aria-pressed={active || undefined}
          className={cn("grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] transition-colors hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)]", active && "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text)]")}
        >
          {icon}
        </button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );

  return (
    <div className="relative space-y-2 overflow-visible p-3 sm:p-4">
      <ComposerPreview
        file={composer.selectedFile}
        previewUrl={composer.previewUrl}
        caption={composer.caption}
        attachmentType={composer.selectedAttachmentType}
        fileName={composer.cannedMedia?.fileName}
        mimeType={composer.cannedMedia?.mimeType}
        onCaptionChange={composer.setCaption}
        onRemove={composer.removeAttachment}
      />

      {actions}
      {picker}

      {busyAudio ? (
        <ComposerContent composer={composer} onSend={() => void handleSend()} onComposerKeyDown={handleComposerKeyDown} onCursorChange={setCursor} />
      ) : (
        <>
          <div ref={wrapRef} className="relative">
            <CannedMessagePopup
              open={slashOpen}
              search={popupSearch}
              items={filteredCanned}
              totalCount={publishedMessages.length}
              loading={loading}
              error={error}
              highlightedIndex={highlightedIndex}
              onSearchChange={(value) => {
                setPopupSearch(value);
                setHighlightedIndex(0);
              }}
              onHighlight={setHighlightedIndex}
              onSelect={applyCannedMessage}
            />
            <textarea
              ref={composer.inputRef}
              value={composer.message}
              rows={2}
              disabled={composer.sending || hasAttachment}
              aria-label="Message"
              placeholder={hasAttachment ? "Add a caption above" : "Write a reply…  (/ for saved replies)"}
              onChange={(e) => {
                composer.setMessage(e.target.value);
                setCursor(e.target.selectionStart ?? e.target.value.length);
              }}
              onKeyUp={(e) => setCursor(e.currentTarget.selectionStart ?? 0)}
              onClick={(e) => setCursor(e.currentTarget.selectionStart ?? 0)}
              onKeyDown={(e) => {
                if (handleComposerKeyDown(e)) return;
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  if (canSend) void submit(e.ctrlKey || e.metaKey);
                }
              }}
              className="max-h-40 min-h-[68px] w-full resize-none rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3.5 py-2.5 text-sm text-[var(--ky-text)] outline-none [field-sizing:content] placeholder:text-[var(--ky-text-secondary)] focus:border-[var(--ky-brand-solid)] focus:ring-2 focus:ring-[color-mix(in_oklab,var(--ky-brand-solid)_18%,transparent)] disabled:opacity-60"
            />
          </div>

          <div className="flex items-center gap-1">
            <EmojiPopover open={composer.showEmojiPicker} onOpenChange={composer.setShowEmojiPicker} onSelect={insertEmoji}>
              <button
                type="button"
                aria-label="Emoji"
                title="Emoji"
                aria-expanded={composer.showEmojiPicker}
                className={cn("grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] transition-colors hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)]", composer.showEmojiPicker && "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text)]")}
              >
                <Smile className="size-[18px]" />
              </button>
            </EmojiPopover>
            {tool("Attach a file", <Paperclip className="size-[18px]" />, () => composer.setShowAttachmentMenu((prev) => !prev), composer.showAttachmentMenu)}
            {tool("Record a voice message", <Mic className="size-[18px]" />, () => composer.setIsRecording(true))}
            {tool("Saved replies", <Slash className="size-[18px]" />, () => {
              composer.setMessage((prev) => (prev && !prev.endsWith(" ") ? `${prev} /` : `${prev}/`));
              requestAnimationFrame(() => {
                const el = composer.inputRef.current;
                if (!el) return;
                el.focus();
                const end = el.value.length;
                el.setSelectionRange(end, end);
                setCursor(end);
              });
            })}
            <button type="button" onClick={() => setPickerOpen(true)} className="ml-0.5 inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)]">
              <FileText className="size-4" /> <span className="hidden sm:inline">Template</span>
            </button>

            <div className="ml-auto flex">
              <button
                type="button"
                disabled={!canSend}
                onClick={() => void submit(false)}
                className={cn("inline-flex h-9 items-center gap-1.5 bg-[var(--ky-brand-solid)] px-4 text-sm font-semibold text-[var(--ky-brand-on-solid)] transition-opacity disabled:opacity-50", onSendAndClose ? "rounded-l-xl" : "rounded-xl")}
              >
                <SendHorizontal className="size-4" /> Send
              </button>
              {onSendAndClose && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" disabled={!canSend} aria-label="More send options" className="grid h-9 w-8 place-items-center rounded-r-xl border-l border-[color-mix(in_oklab,var(--ky-brand-on-solid)_30%,transparent)] bg-[var(--ky-brand-solid)] text-[var(--ky-brand-on-solid)] disabled:opacity-50">
                      <ChevronDown className="size-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" side="top">
                    <DropdownMenuItem onClick={() => void submit(true)}>
                      Send & close
                      <span className="ml-auto pl-4 text-xs text-[var(--ky-text-secondary)]">Ctrl ↵</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default WhatsAppComposer;
