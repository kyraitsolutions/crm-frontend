// import Loader from "@/components/Loader";
import { Button } from "@/components/ui/button";
import useOutsideClick from "@/hooks/useOutsideClick";
import GlobalTemplatePreview from "@/pages/Channels/whatsapp/components/GlobalTemplatePreview";
import { useTemplateListStore } from "@/pages/Channels/whatsapp/store/template-list.store";
import type { TTemplate } from "@/pages/Channels/whatsapp/types/templates";
import { getComponentText } from "@/pages/Channels/whatsapp/utils/template/template.utils";
import { useAuthStore } from "@/stores";
import { useEffect, useMemo, useRef, useState } from "react";
import { MdClose, MdOutlineRemoveRedEye, MdSearch } from "react-icons/md";

interface TemplatePopupProps {
  open: boolean;
  onClose: () => void;
  onSelect: (template: TTemplate) => void;
}

const STATUS_STYLES: Record<string, string> = {
  APPROVED: "bg-ky-success-bg text-ky-success",
  PENDING: "bg-ky-warning-bg text-ky-warning",
  REJECTED: "bg-ky-danger-bg text-ky-danger",
};

const CATEGORY_STYLES: Record<string, string> = {
  UTILITY: "bg-ky-info-bg text-ky-info",
  MARKETING: "bg-ky-primary-subtle text-ky-primary-text",
  AUTHENTICATION: "bg-ky-bg-surface-sunken text-ky-text",
};

const TemplatePopup = ({ open, onClose, onSelect }: TemplatePopupProps) => {
  const { fetchTemplates, loading, templates, resetFilters } =
    useTemplateListStore((state) => state);
  const [previewTemplate, setPreviewTemplate] = useState<TTemplate | null>(
    null,
  );
  const popupRef = useRef<HTMLDivElement>(null);
  const accountId = useAuthStore((state) => state.accountId);
  const [search, setSearch] = useState("");

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) =>
      (t.name ?? "").toLowerCase().includes(search.toLowerCase()),
    );
  }, [search, templates]);

  // The preview opens in its own layer: clicks there must not close the list.
  useOutsideClick(popupRef, onClose, open && !previewTemplate);

  useEffect(() => {
    if (!accountId) return;

    resetFilters();
    fetchTemplates(String(accountId));
  }, [accountId]);

  if (!open) return null;

  return (
    <div
      ref={popupRef}
      role="dialog"
      aria-label="Message templates"
      className="absolute bottom-24 left-14 z-50 flex w-100 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-ky-border bg-ky-bg-surface-raised text-ky-text shadow-[var(--ky-shadow-xl)]"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-ky-border px-4 py-3.5">
        <div>
          <h2 className="text-sm font-semibold text-ky-text">
            Message templates
          </h2>
          <p className="text-xs text-ky-text-secondary">
            {templates.length} template{templates.length !== 1 ? "s" : ""}{" "}
            available
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="grid size-8 place-items-center rounded-lg text-ky-text-secondary outline-none transition-colors hover:bg-ky-bg-surface-sunken hover:text-ky-text focus-visible:ring-[3px] focus-visible:ring-ky-ring"
        >
          <MdClose size={18} />
        </button>
      </div>

      {/* Search */}
      <div className="border-b border-ky-border p-3">
        <div className="flex items-center gap-2 rounded-lg border border-ky-border bg-ky-bg-surface-sunken px-3 py-2 transition focus-within:border-ky-primary focus-within:ring-[3px] focus-within:ring-ky-ring">
          <MdSearch className="shrink-0 text-ky-text-secondary" size={18} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates..."
            className="w-full bg-transparent text-sm outline-none placeholder:text-ky-text-secondary"
          />
        </div>
      </div>

      {/* List */}
      <div className="max-h-80 divide-y divide-ky-border overflow-y-auto">
        {loading ? (
          <div className="space-y-3 p-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse space-y-2">
                <div className="h-3.5 w-1/3 rounded bg-ky-border" />
                <div className="h-3 w-full rounded bg-ky-bg-surface-sunken" />
                <div className="h-3 w-2/3 rounded bg-ky-bg-surface-sunken" />
              </div>
            ))}
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            {/* <HiOutlineDocumentText className="text-ky-text-secondary" size={32} /> */}
            <p className="text-sm font-medium text-ky-text-secondary">
              No templates found
            </p>
            <p className="text-xs text-ky-text-secondary">Try a different search term</p>
          </div>
        ) : (
          filteredTemplates.map((template) => {
            const bodyText = getComponentText(template.components, "BODY");
            const footerText = getComponentText(template.components, "FOOTER");

            return (
              <div
                key={template.id}
                onClick={() => {
                  onSelect(template);
                  onClose();
                }}
                className="group relative cursor-pointer p-4 transition hover:bg-ky-bg-surface-sunken"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="truncate text-sm font-semibold text-ky-text">
                    {template.name}
                  </h3>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewTemplate(template);
                        // onPreview?.(template);
                      }}
                      className="actions-btn"
                      title="Preview template"
                    >
                      <MdOutlineRemoveRedEye size={16} />
                    </Button>
                  </div>
                </div>

                <p className="mt-1.5 line-clamp-2 text-sm text-ky-text-secondary">
                  {bodyText || "No preview available"}
                </p>

                {footerText && (
                  <p className="mt-1 truncate text-xs text-ky-text-secondary">
                    {footerText}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      CATEGORY_STYLES[template.category] ??
                      "bg-ky-bg-surface-sunken text-ky-text-secondary"
                    }`}
                  >
                    {template.category}
                  </span>

                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      STATUS_STYLES[template.status] ??
                      "bg-ky-bg-surface-sunken text-ky-text-secondary"
                    }`}
                  >
                    {template.status}
                  </span>

                  <span className="rounded-full bg-ky-bg-surface-sunken px-2 py-0.5 text-[11px] font-medium uppercase text-ky-text-secondary">
                    {template.language}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      <GlobalTemplatePreview
        open={!!previewTemplate}
        onClose={() => setPreviewTemplate(null)}
        template={previewTemplate}
        
      />
    </div>
  );
};

export default TemplatePopup;

