import { ChevronLeft, ChevronRight, ExternalLink, ImageIcon, Reply } from "lucide-react";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils";
import type { TMessage } from "../../types/message.type";
import { ChatImage } from "./media/ChatImage";
import { ChatVideoThumb } from "./media/ChatVideoThumb";

/**
 * A carousel, like WhatsApp: the message text, then a row of cards (photo or video, text, a
 * button) that scrolls sideways with snap; arrows on hover and dots show where you are.
 * Display only: the customer taps the buttons on their phone.
 */

const CARD_WIDTH = 236;
const GAP = 8;

type TCard = {
  header?: { type?: string; image?: { link?: string }; video?: { link?: string } };
  body?: { text?: string };
  action?: { buttons?: { type?: string; quick_reply?: { id?: string; title?: string } }[]; parameters?: { display_text?: string; url?: string } };
};

const InteractiveCarouselMessage = ({ message }: { message: TMessage }) => {
  const msg = message?.type === "interactive" && message?.interactive?.type === "carousel" ? message.interactive : null;
  const cards = ((msg?.action as { cards?: TCard[] } | undefined)?.cards ?? []) as TCard[];
  const rowRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  const scrollTo = (i: number) => {
    const next = Math.max(0, Math.min(cards.length - 1, i));
    rowRef.current?.scrollTo({ left: next * (CARD_WIDTH + GAP), behavior: "smooth" });
  };

  const arrow = "absolute top-[38%] z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full border border-[var(--ky-chat-border)] bg-[var(--ky-chat-pill)] text-[var(--ky-chat-text)] shadow-[var(--ky-chat-shadow)] opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 disabled:hidden";

  return (
    <div className="w-[min(480px,72vw)] max-w-full">
      {msg?.body?.text && <p className="mb-2 whitespace-pre-wrap">{msg.body.text}</p>}

      <div className="group relative">
        {cards.length > 1 && (
          <button type="button" className={cn(arrow, "left-1")} onClick={() => scrollTo(index - 1)} disabled={index === 0} aria-label="Previous card">
            <ChevronLeft className="size-4" aria-hidden />
          </button>
        )}
        <div
          ref={rowRef}
          onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / (CARD_WIDTH + GAP)))}
          className="flex snap-x snap-mandatory overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ gap: GAP }}
          aria-label={`Carousel, ${cards.length} cards`}
        >
          {cards.map((card, i) => {
            const image = card.header?.type === "image" ? card.header.image?.link : undefined;
            const video = card.header?.type === "video" ? card.header.video?.link : undefined;
            const url = card.action?.parameters;
            const replies = card.action?.buttons ?? [];
            return (
              <article
                key={i}
                className="flex shrink-0 snap-start flex-col overflow-hidden rounded-lg border border-[var(--ky-chat-border)] bg-[var(--ky-chat-card)]"
                style={{ width: CARD_WIDTH }}
                aria-label={`Card ${i + 1} of ${cards.length}`}
              >
                {image ? (
                  <ChatImage src={image} ratio={1.91} className="w-full rounded-none" />
                ) : video ? (
                  <ChatVideoThumb src={video} ratio={1.91} className="w-full rounded-none" />
                ) : (
                  <div className="grid aspect-[1.91] place-items-center text-[var(--ky-chat-meta)]">
                    <ImageIcon className="size-8" strokeWidth={1.5} aria-hidden />
                  </div>
                )}
                {card.body?.text && <p className="flex-1 px-2.5 pt-2 pb-1 text-[13px] whitespace-pre-wrap">{card.body.text}</p>}
                <div className="mt-auto divide-y divide-[var(--ky-chat-border)] border-t border-[var(--ky-chat-border)]">
                  {url?.display_text && (
                    <a
                      href={url.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1.5 px-2 py-2 text-sm font-medium text-[var(--ky-chat-link)]"
                    >
                      <ExternalLink className="size-4" aria-hidden />
                      <span className="truncate">{url.display_text}</span>
                    </a>
                  )}
                  {!url &&
                    replies.map((btn, j) => {
                      const reply = btn.type === "quick_reply" ? btn.quick_reply : null;
                      if (!reply?.title) return null;
                      return (
                        <span key={reply.id || j} className="flex items-center justify-center gap-1.5 px-2 py-2 text-sm font-medium text-[var(--ky-chat-link)]">
                          <Reply className="size-4" aria-hidden />
                          <span className="truncate">{reply.title}</span>
                        </span>
                      );
                    })}
                </div>
              </article>
            );
          })}
        </div>
        {cards.length > 1 && (
          <button type="button" className={cn(arrow, "right-1")} onClick={() => scrollTo(index + 1)} disabled={index >= cards.length - 1} aria-label="Next card">
            <ChevronRight className="size-4" aria-hidden />
          </button>
        )}
      </div>

      {cards.length > 1 && (
        <div className="mt-1.5 flex items-center justify-center gap-1" aria-hidden>
          {cards.map((_, i) => (
            <span key={i} className={cn("h-1.5 rounded-full transition-all", index === i ? "w-4 bg-[var(--ky-chat-quote)]" : "w-1.5 bg-[var(--ky-chat-border)]")} />
          ))}
        </div>
      )}
    </div>
  );
};

export default InteractiveCarouselMessage;
