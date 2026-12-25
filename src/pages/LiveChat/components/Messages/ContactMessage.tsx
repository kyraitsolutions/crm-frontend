import { Copy, Mail, Phone } from "lucide-react";
import { useState } from "react";

import type { TMessage } from "../../types/message.type";

/** One shared contact card, as WhatsApp sends it (`contacts[]`). */
type TSharedContact = {
  name?: { formatted_name?: string; first_name?: string; last_name?: string };
  phones?: { phone?: string; wa_id?: string; type?: string }[];
  emails?: { email?: string; type?: string }[];
  org?: { company?: string; title?: string };
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

/** A shared contact, like WhatsApp: avatar, name, number, and Call / Copy / Email. */
const ContactMessage = ({ message }: { message: TMessage }) => {
  const contacts = ((message as TMessage & { contacts?: TSharedContact[] }).contacts ?? []).filter(Boolean);
  const [copied, setCopied] = useState<string | null>(null);
  if (!contacts.length) return <p className="text-[var(--ky-chat-meta)] italic">Contact card</p>;

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // Clipboard blocked: nothing to do, the number is visible.
    }
  };

  const action = "flex flex-1 items-center justify-center gap-1.5 px-2 py-2 text-sm font-medium text-[var(--ky-chat-link)] hover:bg-[var(--ky-chat-card)]";

  return (
    <ul className="w-[min(300px,64vw)] max-w-full space-y-1.5">
      {contacts.map((contact, index) => {
        const name = contact.name?.formatted_name || [contact.name?.first_name, contact.name?.last_name].filter(Boolean).join(" ") || "Contact";
        const phone = contact.phones?.find((p) => p.phone || p.wa_id);
        const number = phone?.phone || (phone?.wa_id ? `+${phone.wa_id}` : "");
        const email = contact.emails?.find((e) => e.email)?.email;
        return (
          <li key={`${name}-${index}`} className="overflow-hidden rounded-md bg-[var(--ky-chat-card)]">
            <div className="flex items-center gap-3 p-2.5">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--ky-chat-quote)] text-sm font-semibold text-white">
                {initials(name)}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{name}</span>
                {number && <span className="block truncate text-xs text-[var(--ky-chat-meta)] tabular-nums">{number}</span>}
                {contact.org?.company && <span className="block truncate text-xs text-[var(--ky-chat-meta)]">{contact.org.company}</span>}
              </span>
            </div>
            {(number || email) && (
              <div className="flex divide-x divide-[var(--ky-chat-border)] border-t border-[var(--ky-chat-border)]">
                {number && (
                  <a className={action} href={`tel:${number.replace(/[^\d+]/g, "")}`}>
                    <Phone className="size-4" aria-hidden /> Call
                  </a>
                )}
                {number && (
                  <button type="button" className={action} onClick={() => copy(number)}>
                    <Copy className="size-4" aria-hidden /> {copied === number ? "Copied" : "Copy"}
                  </button>
                )}
                {email && (
                  <a className={action} href={`mailto:${email}`}>
                    <Mail className="size-4" aria-hidden /> Email
                  </a>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export default ContactMessage;
