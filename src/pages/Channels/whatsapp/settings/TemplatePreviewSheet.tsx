import { ArrowRight, ChevronLeft, CircleAlert, Copy, ExternalLink, FileText, Image as ImageIcon, MapPin, Phone, Reply, Video, Wrench, X, type LucideIcon } from "lucide-react";

import type { ReactNode } from "react";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useIntegrationStore } from "@/stores/integration.store";
import type { TTemplate } from "../types/templates";
import type { TWhatsAppAccount } from "../types/whatsapp.type";
import { WA_PRIMARY } from "./WhatsAppPageHeader";
import { languageLabel, TemplateStatusBadge, templateTypeLabel, titleCase } from "./template-display";

type Component = { type?: string; format?: string; text?: string; buttons?: { type?: string; text?: string }[]; example?: { header_handle?: string[] } };

const BUTTON_ICON: Record<string, LucideIcon> = { URL: ExternalLink, PHONE_NUMBER: Phone, QUICK_REPLY: Reply, COPY_CODE: Copy, OTP: Copy };
const MEDIA_ICON: Record<string, LucideIcon> = { IMAGE: ImageIcon, VIDEO: Video, DOCUMENT: FileText, LOCATION: MapPin };

/**
 * Template preview (Figma N7 "Template preview"): side sheet with status, category / type / language,
 * WhatsApp's rejection reason, and the message in a WhatsApp phone. Variables stay as {{1}}.
 */
export function TemplatePreviewSheet({
  template,
  onClose,
  onFix,
  children,
  actions,
}: {
  template: TTemplate | null;
  onClose: () => void;
  onFix?: (template: TTemplate) => void;
  /** Extra details under the phone (e.g. campaign results on the marketing Templates page). */
  children?: ReactNode;
  /** Footer buttons shown when the template doesn't need fixing (e.g. "Use in a campaign"). */
  actions?: ReactNode;
}) {
  const account = useIntegrationStore((state) => state.integration?.data) as TWhatsAppAccount | undefined;
  const business = account?.phoneNumberInfo?.verifiedName || account?.businessInfo?.name || "Your business";
  const needsFix = template && ["REJECTED", "PAUSED", "DISABLED"].includes(String(template.status).toUpperCase());

  return (
    <Sheet open={Boolean(template)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-0 text-[var(--ky-text)] sm:max-w-[440px] [&>button:last-child]:hidden">
        {template && (
          <>
            <div className="flex items-start justify-between gap-3 border-b border-[var(--ky-border)] px-6 py-5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wide text-[var(--ky-text-secondary)]">Template preview</p>
                <SheetTitle className="mt-1 truncate text-xl font-semibold text-[var(--ky-text)]">{template.name}</SheetTitle>
                <SheetDescription className="sr-only">How customers see this template in WhatsApp</SheetDescription>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                className="grid size-9 shrink-0 place-items-center rounded-lg border border-[var(--ky-border)] text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              <TemplateStatusBadge status={template.status} />
              <dl className="mt-4 grid grid-cols-3 gap-3">
                {[
                  ["Category", titleCase(template.category)],
                  ["Type", templateTypeLabel(template.components)],
                  ["Language", languageLabel(template.language)],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-[var(--ky-text-secondary)]">{label}</dt>
                    <dd className="mt-1 truncate text-sm font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>

              {String(template.status).toUpperCase() === "REJECTED" && (
                <div role="note" className="mt-5 flex gap-2.5 rounded-xl bg-[var(--ky-danger-bg)] p-4 text-[var(--ky-danger)]">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <div className="text-[13px] leading-5">
                    <p className="text-sm font-semibold">Rejection reason</p>
                    <p className="mt-1">{rejectionText(template.rejectedReason)}</p>
                  </div>
                </div>
              )}

              <h3 className="mt-6 text-[15px] font-semibold">WhatsApp preview</h3>
              <div className="mt-3 rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface-sunken)] px-4 py-6">
                <WhatsAppPhone business={business} components={template.components as Component[]} />
              </div>
              {children}
            </div>

            {needsFix && onFix && (
              <div className="flex justify-end border-t border-[var(--ky-border)] px-6 py-4">
                <button type="button" onClick={() => onFix(template)} className={`${WA_PRIMARY} h-10`}>
                  <Wrench className="size-4" aria-hidden /> Fix and resubmit
                </button>
              </div>
            )}
            {!(needsFix && onFix) && actions && <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--ky-border)] px-6 py-4">{actions}</div>}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Meta sends codes like INVALID_FORMAT; anything readable is shown as sent. */
function rejectionText(reason?: string | null) {
  const r = String(reason ?? "").trim();
  if (!r || r === "NONE") return "WhatsApp didn't give a reason. Check the wording, variables and sample values, then submit it again.";
  if (/^[A-Z_]+$/.test(r)) {
    const known: Record<string, string> = {
      INVALID_FORMAT: "The format isn't valid: check variables, line breaks and button text.",
      ABUSIVE_CONTENT: "WhatsApp found content that breaks its policies.",
      INCORRECT_CATEGORY: "The category doesn't match the content (for example, a promotion sent as Utility).",
      TAG_CONTENT_MISMATCH: "The content doesn't match the selected category or language.",
      PROMOTIONAL: "It reads as promotional; use the Marketing category.",
      SCAM: "WhatsApp flagged it as possibly misleading.",
    };
    return known[r] ?? titleCase(r);
  }
  return r;
}

/** A WhatsApp-style phone showing one template message. Stays WhatsApp-light in dark mode. */
export function WhatsAppPhone({ business, components }: { business: string; components: Component[] }) {
  const list = Array.isArray(components) ? components : [];
  const header = list.find((c) => c?.type === "HEADER");
  const body = list.find((c) => c?.type === "BODY");
  const footer = list.find((c) => c?.type === "FOOTER");
  const buttons = list.find((c) => c?.type === "BUTTONS")?.buttons ?? [];
  const format = String(header?.format ?? "TEXT").toUpperCase();
  const mediaUrl = header?.example?.header_handle?.[0];
  const MediaIcon = MEDIA_ICON[format];

  return (
    <div data-wa-phone className="mx-auto w-full max-w-[252px] overflow-hidden rounded-[28px] border-4 border-[#111b21] bg-[#efe7de] shadow-sm">
      <div className="bg-[#075e54] px-3 pb-2.5 pt-2 text-white">
        <div className="flex items-center justify-between text-[11px] font-semibold">
          <span>9:41</span>
          <span className="flex items-center gap-1 opacity-80" aria-hidden>
            <span className="h-1.5 w-3 rounded-sm bg-white/80" />
            <span className="h-2 w-4 rounded-sm border border-white/80" />
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2">
          <ChevronLeft className="size-4 opacity-90" aria-hidden />
          <span className="grid size-7 place-items-center rounded-full bg-[#128c7e] text-[11px] font-semibold" aria-hidden>
            {business.charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-xs font-medium">{business}</span>
            <span className="block text-[11px] opacity-80">Business account</span>
          </span>
        </div>
      </div>

      <div className="min-h-[300px] px-3 py-3">
        <p className="mx-auto w-fit rounded-md bg-white/90 px-2 py-0.5 text-[11px] text-[#54656f] shadow-sm">Today</p>
        <div className="mt-3 overflow-hidden rounded-lg rounded-tl-none bg-white text-[#111b21] shadow-sm">
          <div className="p-2">
            {format === "TEXT" && header?.text && <p className="mb-1 text-[13px] font-semibold">{header.text}</p>}
            {MediaIcon &&
              (format === "IMAGE" && mediaUrl && /^https:\/\//.test(mediaUrl) ? (
                <img src={mediaUrl} alt="" onError={(e) => (e.currentTarget.style.display = "none")} className="mb-2 aspect-[16/9] w-full rounded-md object-cover" />
              ) : (
                <div className="mb-2 grid aspect-[16/9] w-full place-items-center rounded-md bg-[#dfe5e7] text-[#54656f]">
                  <MediaIcon className="size-6" aria-label={`${titleCase(format)} header`} />
                </div>
              ))}
            {body?.text && <p className="whitespace-pre-wrap break-words text-[12px] leading-[18px]">{body.text}</p>}
            {footer?.text && <p className="mt-1 text-[11px] text-[#667781]">{footer.text}</p>}
            <p className="mt-1 text-right text-[10px] text-[#667781]">9:41 AM</p>
          </div>
          {buttons.map((button, i) => {
            const Icon = BUTTON_ICON[String(button?.type).toUpperCase()] ?? ArrowRight;
            return (
              <p key={i} className="flex items-center justify-center gap-1.5 border-t border-[#e9edef] px-2 py-2 text-[12px] font-medium text-[#027eb5]">
                <Icon className="size-3.5" aria-hidden /> {button?.text || "Button"}
              </p>
            );
          })}
        </div>
      </div>
    </div>
  );
}
