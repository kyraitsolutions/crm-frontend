import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { Plus, X } from "lucide-react";
import { WA_BUTTON, WA_CARD } from "../../settings/WhatsAppPageHeader";

interface OptCardProps {
  title: string;
  description: string;
  responseTitle: string;
  responseDescription: string;
  keywords: string[];
  message: string;
  autoResponseEnabled: boolean;
  onToggle: (value: boolean) => void;
  onKeywordsChange: (keywords: string[]) => void;
  onMessageChange: (message: string) => void;
}

const MAX_KEYWORDS = 10;
const MAX_MESSAGE = 1024;

/** One opt-in or opt-out rule: the words that trigger it and the reply WhatsApp sends back. */
const OptCard = ({ title, description, responseTitle, responseDescription, keywords, message, autoResponseEnabled, onToggle, onKeywordsChange, onMessageChange }: OptCardProps) => {
  const id = title.toLowerCase().replace(/\W+/g, "-");
  return (
    <section aria-labelledby={`${id}-title`} className={cn(WA_CARD, "grid gap-6 p-5 sm:p-6 lg:grid-cols-2 lg:gap-10")}>
      <div className="min-w-0">
        <h2 id={`${id}-title`} className="text-[15px] font-semibold text-[var(--ky-text)]">
          {title}
        </h2>
        <p className="mt-1 max-w-md text-sm text-[var(--ky-text-secondary)]">{description}</p>

        <ul className="mt-5 space-y-2">
          {keywords.map((keyword, index) => (
            <li key={index} className="flex items-center gap-2">
              <input
                value={keyword}
                aria-label={`${title} ${index + 1}`}
                maxLength={40}
                placeholder="Keyword"
                onChange={(event) => onKeywordsChange(keywords.map((item, i) => (i === index ? event.target.value : item)))}
                className="h-10 w-full max-w-64 rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3.5 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-secondary)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
              />
              {keywords.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove ${keyword || "keyword"}`}
                  onClick={() => onKeywordsChange(keywords.filter((_, i) => i !== index))}
                  className="grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>

        {keywords.length < MAX_KEYWORDS && (
          <button type="button" onClick={() => onKeywordsChange([...keywords, ""])} className={cn(WA_BUTTON, "mt-3")}>
            <Plus className="size-4" aria-hidden /> Add keyword
          </button>
        )}
        <p className="mt-3 text-xs text-[var(--ky-text-secondary)]">The customer's whole message must match one keyword. Capital letters don't matter.</p>
      </div>

      <div className="rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[var(--ky-text)]">{responseTitle}</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ky-text-secondary)]">{responseDescription}</p>
          </div>
          <Switch checked={autoResponseEnabled} onCheckedChange={onToggle} aria-label={`Send ${responseTitle.toLowerCase()}`} />
        </div>
        <label className="mt-4 block">
          <span className="sr-only">{responseTitle} message</span>
          <textarea
            value={message}
            maxLength={MAX_MESSAGE}
            rows={4}
            disabled={!autoResponseEnabled}
            onChange={(event) => onMessageChange(event.target.value)}
            className="w-full resize-y rounded-xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3.5 py-3 text-sm text-[var(--ky-text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:opacity-60"
          />
        </label>
        <p className="mt-1 flex justify-between text-xs text-[var(--ky-text-secondary)]">
          <span>{autoResponseEnabled ? "Sent automatically when a keyword matches" : "Turn on to send a reply"}</span>
          <span className="tabular-nums">
            {message.length}/{MAX_MESSAGE}
          </span>
        </p>
      </div>
    </section>
  );
};

export default OptCard;
