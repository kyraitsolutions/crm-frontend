import { Phone, Reply, SquareArrowOutUpRight } from "lucide-react";
import type { TMessage } from "../../types/message.type";

// A template message as WhatsApp shows it: header, body, footer in the bubble, buttons below a
// divider. Display only (the customer taps the buttons on their phone).

type TemplateComponent = {
  type: string;
  text?: string;
  format?: string;
  buttons?: Array<{ type: string; text: string; url?: string; phone_number?: string }>;
};

const TemplateMessage = ({ message }: { message: TMessage }) => {
  if (message.type !== "template") return null;

  const components = (message.template?.components as TemplateComponent[]) ?? [];
  const find = (type: string) => components.find((c) => c.type?.toUpperCase() === type);
  const header = find("HEADER");
  const body = find("BODY");
  const footer = find("FOOTER");
  const buttons = find("BUTTONS")?.buttons ?? [];
  const fallbackText = body?.text || (message as { body?: { text?: string } })?.body?.text || message.template?.name || "Template message";
  const structured = Boolean(header?.text || body?.text || footer?.text || buttons.length);

  return (
    <div className="min-w-[200px]">
      {structured ? (
        <>
          {header?.text && <p className="font-semibold">{header.text}</p>}
          {body?.text && <p className="whitespace-pre-wrap">{body.text}</p>}
          {footer?.text && <p className="mt-1 text-xs text-[var(--ky-chat-meta)]">{footer.text}</p>}
        </>
      ) : (
        <>
          <p className="text-[11px] font-semibold tracking-wide text-[var(--ky-chat-meta)] uppercase">Template</p>
          <p className="whitespace-pre-wrap">{fallbackText}</p>
        </>
      )}
      {buttons.length > 0 && (
        <ul className="-mx-2.5 mt-1.5 border-t border-[var(--ky-chat-border)]" aria-label="Template buttons">
          {buttons.map((button, index) => {
            const kind = button.type?.toUpperCase();
            const Icon = kind === "URL" ? SquareArrowOutUpRight : kind === "PHONE_NUMBER" ? Phone : Reply;
            return (
              <li
                key={`${button.text}-${index}`}
                className="flex items-center justify-center gap-1.5 border-[var(--ky-chat-border)] px-3 py-2 text-sm font-medium text-[var(--ky-chat-link)] not-first:border-t"
              >
                <Icon className="size-4" aria-hidden />
                {button.text}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default TemplateMessage;
