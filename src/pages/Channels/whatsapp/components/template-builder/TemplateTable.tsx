import { cn } from "@/lib/utils";
import { timeAgo } from "@/utils/date.utils";
import { Eye, Layers, Star } from "lucide-react";
import { useState } from "react";
import { useTemplateListStore } from "../../store/template-list.store";
import type { TTemplate } from "../../types/templates";
import type { TemplateJourney } from "../../types/templates/template.type";
import { getTemplateType } from "../../utils/template/template.utils";
import GlobalTemplatePreview from "../GlobalTemplatePreview";

const STATUS: Record<string, { label: string; className: string }> = {
  APPROVED: { label: "Approved", className: "bg-[color-mix(in_oklab,var(--ky-success)_14%,var(--ky-bg-surface))] text-[var(--ky-success)]" },
  PENDING: { label: "In review", className: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]" },
  REJECTED: { label: "Rejected", className: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]" },
  PAUSED: { label: "Paused", className: "bg-[var(--ky-warning-bg)] text-[var(--ky-warning)]" },
  DISABLED: { label: "Disabled", className: "bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]" },
  DRAFT: { label: "Draft", className: "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" },
};

const title = (value: string) => value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, " ");

export const StatusBadge = ({ status }: { status: string }) => {
  const s = STATUS[status] ?? { label: title(status || "Unknown"), className: STATUS.DRAFT.className };
  return <span className={cn("inline-flex rounded-md px-2 py-0.5 text-xs font-medium", s.className)}>{s.label}</span>;
};

const TemplateTable = ({
  setSelectedTemplate,
  type,
}: {
  selectedTemplate: TemplateJourney | null;
  setSelectedTemplate: (template: TemplateJourney | null) => void;
  type: string;
}) => {
  const templates = useTemplateListStore((state) => state.templates);
  const [previewTemplate, setPreviewTemplate] = useState<TTemplate | null>(null);
  const rows = (templates ?? []).filter((item) => type === "all" || type === item.status.toLowerCase());

  if (!rows.length) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[var(--ky-border)] px-6 py-14 text-center">
        <Layers className="size-6 text-[var(--ky-text-secondary)]" aria-hidden />
        <p className="text-sm font-medium text-[var(--ky-text)]">No templates here</p>
        <p className="max-w-sm text-sm text-[var(--ky-text-secondary)]">Templates are the only messages you can send to start a chat. Create one and WhatsApp reviews it, usually within a day.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]">
      <table className="w-full min-w-[760px] text-sm">
        <thead>
          <tr className="border-b border-[var(--ky-border)] text-left text-xs text-[var(--ky-text-secondary)]">
            <th className="px-5 py-3 font-medium">Name</th>
            <th className="px-4 py-3 font-medium">Category</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium">Type</th>
            <th className="px-4 py-3 font-medium">Language</th>
            <th className="px-4 py-3 font-medium">Created</th>
            <th className="px-4 py-3 font-medium">Last used</th>
            <th className="px-5 py-3 text-right font-medium">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--ky-border)]">
          {rows.map((item) => (
            <tr key={item.id} onClick={() => setSelectedTemplate(item)} className="cursor-pointer text-[var(--ky-text)] transition-colors hover:bg-[var(--ky-bg-surface-sunken)]">
              <td className="max-w-[240px] px-5 py-3.5">
                <span className="flex items-center gap-1.5 truncate font-medium">
                  {item.isFavourite && <Star className="size-3.5 shrink-0 fill-[var(--ky-warning)] text-[var(--ky-warning)]" aria-label="Favourite" />}
                  <span className="truncate">{item.name}</span>
                </span>
              </td>
              <td className="px-4 py-3.5 text-[var(--ky-text-secondary)]">{title(item.category)}</td>
              <td className="px-4 py-3.5">
                <StatusBadge status={item.status} />
              </td>
              <td className="px-4 py-3.5 text-[var(--ky-text-secondary)]">{title(getTemplateType(item.components) || "Text")}</td>
              <td className="px-4 py-3.5 text-[var(--ky-text-secondary)]">{item.language}</td>
              <td className="whitespace-nowrap px-4 py-3.5 text-[var(--ky-text-secondary)]">{timeAgo(item.createdAt)}</td>
              <td className="whitespace-nowrap px-4 py-3.5 text-[var(--ky-text-secondary)]">{(item.lastUsedAt && timeAgo(item.lastUsedAt)) || "Never"}</td>
              <td className="px-5 py-3.5 text-right">
                <button
                  type="button"
                  aria-label={`Preview ${item.name}`}
                  title="Preview"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewTemplate(item);
                  }}
                  className="inline-grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                >
                  <Eye className="size-4" aria-hidden />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <GlobalTemplatePreview open={!!previewTemplate} onClose={() => setPreviewTemplate(null)} template={previewTemplate} />
    </div>
  );
};

export default TemplateTable;
