import { Bot, MessageCircle, Mic, Send, Star, X } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

import { readableOn, type TChatbotForm } from "./chatbot-form";

// The widget's own colours, as inline styles: Kyra's legacy dark-mode CSS rewrites classes like
// bg-white / text-slate-400, and the widget must look the same whatever theme Kyra is in.
const W = { page: "#F8FAFC", card: "#FFFFFF", meta: "#94A3B8", muted: "#64748B", text: "#334155", line: "#E2E8F0" };

/**
 * How the widget looks on a customer's website, from the unsaved settings. The widget keeps its own
 * colours (it lives on their site), so only the frame around it follows Kyra's light / dark theme.
 */
export function ChatbotPreview({ form, className }: { form: TChatbotForm; className?: string }) {
  const [open, setOpen] = useState(true);
  const { theme, config, conversation } = form;
  const main = theme.backgroundColor;
  const onMain = theme.userMessageColor;
  const radius = theme.roundedCorners ? 16 : 6;
  const left = theme.widgetPosition.endsWith("left");
  const top = theme.widgetPosition.startsWith("top");
  const footer = config.showBranding ? (config.enableBrandLabel && config.brandLabelText.trim() ? config.brandLabelText.trim() : "Powered by Kyra") : "";
  const time = theme.showTimestamps;

  const bubble = (from: "bot" | "user", text: string, at: string) => (
    <div className={cn("flex flex-col gap-0.5", from === "user" ? "items-end" : "items-start")}>
      <div className={cn("flex items-end gap-1.5", from === "user" && "flex-row-reverse")}>
        {from === "bot" && theme.showAvatar && <Avatar url={theme.avatarUrl} color={main} onColor={onMain} size={22} />}
        <p
          className="max-w-[220px] whitespace-pre-wrap break-words px-3 py-2 leading-snug shadow-[0_1px_1px_rgba(0,0,0,0.06)]"
          style={{
            borderRadius: radius,
            backgroundColor: from === "user" ? main : W.card,
            color: from === "user" ? onMain : theme.messageColor,
          }}
        >
          {text}
        </p>
      </div>
      {time && <span className={cn("text-[10px]", from === "bot" && theme.showAvatar && "pl-7")} style={{ color: W.meta }}>{at}</span>}
    </div>
  );

  return (
    <figure className={cn("overflow-hidden rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)]", className)} aria-label="Chatbot preview">
      <div className="flex items-center gap-1.5 border-b border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 py-2">
        <span aria-hidden className="size-2.5 rounded-full bg-[#FF5F57]" />
        <span aria-hidden className="size-2.5 rounded-full bg-[#FEBC2E]" />
        <span aria-hidden className="size-2.5 rounded-full bg-[#28C840]" />
        <span className="ml-2 truncate rounded-md bg-[var(--ky-bg-surface-sunken)] px-2 py-0.5 text-[11px] text-[var(--ky-text-secondary)]">yourwebsite.com</span>
      </div>

      <div className={cn("relative flex min-h-[540px] flex-col gap-3 p-4", left ? "items-start" : "items-end", top ? "justify-start" : "justify-end")}>
        {/* Page skeleton behind the widget */}
        <div aria-hidden className="pointer-events-none absolute inset-x-4 top-4 space-y-2 opacity-60">
          <div className="h-3 w-1/3 rounded bg-[var(--ky-border)]" />
          <div className="h-2 w-2/3 rounded bg-[var(--ky-border)]" />
          <div className="h-2 w-1/2 rounded bg-[var(--ky-border)]" />
        </div>

        {open && (
          <div
            className={cn("relative z-10 flex w-full max-w-[340px] flex-col overflow-hidden shadow-xl", top && "order-2")}
            style={{ backgroundColor: W.page, borderRadius: radius + 4, fontFamily: `${theme.typeface}, system-ui, sans-serif`, fontSize: theme.fontSize }}
          >
            <div className="flex items-center gap-2.5 px-3.5 py-3" style={{ backgroundColor: main, color: onMain }}>
              {theme.showAvatar && <Avatar url={theme.avatarUrl} color={readableOn(main) === "#FFFFFF" ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.08)"} onColor={onMain} size={32} />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-semibold leading-tight">{form.name.trim() || "Your chatbot"}</p>
                <p className="flex items-center gap-1 text-[11px] opacity-85">
                  <span aria-hidden className="size-1.5 rounded-full bg-[#4ADE80]" />
                  Online · replies {config.responseInterval ? "in a moment" : "instantly"}
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close preview chat" className="grid size-7 place-items-center rounded-full hover:bg-black/10">
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="flex max-h-[320px] min-h-[240px] flex-col gap-2.5 overflow-y-auto px-3 py-3">
              {conversation.showWelcomeMessage && conversation.welcomeMessage.trim() && bubble("bot", conversation.welcomeMessage.trim(), "10:30")}
              {bubble("user", "Do you deliver to Pune?", "10:31")}
              {bubble("bot", "Yes! Delivery to Pune takes 2–3 days. Can I take your number so our team can help with your order?", "10:31")}
              {config.showTypingIndicator && (
                <div className={cn("flex items-end gap-1.5")}>
                  {theme.showAvatar && <Avatar url={theme.avatarUrl} color={main} onColor={onMain} size={22} />}
                  <span className="flex items-center gap-1 px-3 py-2.5" style={{ borderRadius: radius, backgroundColor: W.card }} aria-label="Typing">
                    {[0, 150, 300].map((d) => (
                      <span key={d} className="size-1.5 animate-bounce rounded-full motion-reduce:animate-none" style={{ animationDelay: `${d}ms`, backgroundColor: W.meta }} />
                    ))}
                  </span>
                </div>
              )}
              {config.enableRantingAndFeedback && (
                <div className="mx-auto mt-1 flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-center text-[11px]" style={{ backgroundColor: W.card, color: W.muted }}>
                  <span>Rate this chat</span>
                  <span className="flex gap-0.5" aria-hidden>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} className="size-3.5" style={{ color: main, fill: n <= 4 ? main : "transparent" }} />
                    ))}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 border-t px-3 py-2" style={{ backgroundColor: W.card, borderColor: W.line }}>
              <span className="flex-1 truncate text-[13px]" style={{ color: W.meta }}>Type a message…</span>
              {config.enableVoiceNote && <Mic className="size-4" style={{ color: W.meta }} aria-hidden />}
              <span className="grid size-8 place-items-center rounded-full" style={{ backgroundColor: main, color: onMain }} aria-hidden>
                <Send className="size-3.5" />
              </span>
            </div>
            {footer && <p className="pb-1.5 text-center text-[10px]" style={{ backgroundColor: W.card, color: W.meta }}>{footer}</p>}
          </div>
        )}

        {theme.showLauncher && (
          <div className={cn("relative z-10 flex items-center gap-2", left && "flex-row-reverse", top && "order-1")}>
            {!open && theme.launcherLabel.trim() && (
              <span className="max-w-[200px] truncate rounded-full px-3 py-1.5 text-xs font-medium shadow-md" style={{ backgroundColor: W.card, color: W.text, fontFamily: `${theme.typeface}, system-ui, sans-serif` }}>
                {theme.launcherLabel.trim()}
              </span>
            )}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? "Close preview chat" : "Open preview chat"}
              aria-expanded={open}
              className="grid place-items-center rounded-full shadow-lg transition-transform hover:scale-105"
              style={{ backgroundColor: main, color: onMain, width: theme.launcherSize, height: theme.launcherSize }}
            >
              {open ? <X className="size-5" aria-hidden /> : <MessageCircle className="size-6" aria-hidden />}
            </button>
          </div>
        )}
        {!theme.showLauncher && !open && (
          <button type="button" onClick={() => setOpen(true)} className="relative z-10 text-xs font-medium text-[var(--ky-primary-text)] underline-offset-4 hover:underline">
            Launcher hidden · show the chat again
          </button>
        )}
      </div>
      <figcaption className="border-t border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 py-2 text-xs text-[var(--ky-text-secondary)]">
        Preview with sample messages. Updates as you change settings.
      </figcaption>
    </figure>
  );
}

function Avatar({ url, color, onColor, size }: { url: string; color: string; onColor: string; size: number }) {
  const [broken, setBroken] = useState<string | null>(null);
  const valid = /^https?:\/\/\S+\.\S+/i.test(url.trim()) && broken !== url;
  return (
    <span className="grid shrink-0 place-items-center overflow-hidden rounded-full" style={{ width: size, height: size, backgroundColor: color, color: onColor }} aria-hidden>
      {valid ? <img src={url.trim()} alt="" className="size-full object-cover" onError={() => setBroken(url)} /> : <Bot style={{ width: size * 0.58, height: size * 0.58 }} />}
    </span>
  );
}
