import { useMemo, useState } from "react";
import { kyraInputClass } from "@/components/kyra";
import { cn } from "@/lib/utils";
import {
  Clock,
  Flag,
  GitBranch,
  Globe,
  Images,
  LayoutTemplate,
  List,
  MessageSquare,
  MousePointerClick,
  Phone,
  Tag,
  UserRound,
  Variable,
  Search,
  X,
} from "lucide-react";
import { NODE_LIBRARY } from "../config";
import type { TNodeType } from "../types/types";

type NodeSidebarProps = {
  onAddNode: (type: TNodeType, label: string, preset?: string) => void;
  onClose: () => void;
};

const NODE_ICON_MAP: Record<string, any> = {
  send_message: MessageSquare,
  button: MousePointerClick,
  list: List,
  carousel: Images,
  template: LayoutTemplate,
  phone: Phone,
  keyword: MessageSquare,
  condition: GitBranch,
  set_attribute: Variable,
  add_tag: Tag,
  remove_tag: Tag,
  delay: Clock,
  goto: GitBranch,
  end: Flag,
  api_request: Globe,
  handoff: UserRound,
  connect_flow: GitBranch,
  question: MessageSquare,
};

type NodeSwatch = { bg: string; iconBg: string; iconColor: string };

const NODE_COLOR_BY_LABEL: Record<string, NodeSwatch> = {
  "Send Message": {
    bg: "bg-emerald-500/10",
    iconBg: "bg-emerald-500/20",
    iconColor: "text-emerald-600 dark:text-emerald-300",
  },
  "Ask Question": {
    bg: "bg-violet-500/10",
    iconBg: "bg-violet-500/20",
    iconColor: "text-violet-600 dark:text-violet-300",
  },
  "Text Buttons": {
    bg: "bg-orange-500/10",
    iconBg: "bg-orange-500/20",
    iconColor: "text-orange-600 dark:text-orange-300",
  },
  "Media Buttons": {
    bg: "bg-fuchsia-500/10",
    iconBg: "bg-fuchsia-500/20",
    iconColor: "text-fuchsia-600 dark:text-fuchsia-300",
  },
  List: {
    bg: "bg-amber-500/10",
    iconBg: "bg-amber-500/20",
    iconColor: "text-amber-600 dark:text-amber-300",
  },
  Template: {
    bg: "bg-teal-500/10",
    iconBg: "bg-teal-500/20",
    iconColor: "text-teal-600 dark:text-teal-300",
  },
  Carousel: {
    bg: "bg-blue-500/10",
    iconBg: "bg-blue-500/20",
    iconColor: "text-blue-600 dark:text-blue-300",
  },
  "Request Intervention": {
    bg: "bg-rose-500/10",
    iconBg: "bg-rose-500/20",
    iconColor: "text-rose-600 dark:text-rose-300",
  },
  Condition: {
    bg: "bg-purple-500/10",
    iconBg: "bg-purple-500/20",
    iconColor: "text-purple-600 dark:text-purple-300",
  },
  Keyword: {
    bg: "bg-sky-500/10",
    iconBg: "bg-sky-500/20",
    iconColor: "text-sky-600 dark:text-sky-300",
  },
  Delay: {
    bg: "bg-slate-500/10",
    iconBg: "bg-slate-500/20",
    iconColor: "text-[var(--ky-text-secondary)]",
  },
  "Go To": {
    bg: "bg-indigo-500/10",
    iconBg: "bg-indigo-500/20",
    iconColor: "text-indigo-600 dark:text-indigo-300",
  },
  "Connect Flow": {
    bg: "bg-pink-500/10",
    iconBg: "bg-pink-500/20",
    iconColor: "text-pink-600 dark:text-pink-300",
  },
  "End Flow": {
    bg: "bg-red-500/10",
    iconBg: "bg-red-500/20",
    iconColor: "text-red-600 dark:text-red-300",
  },
  "Set Attribute": {
    bg: "bg-yellow-500/10",
    iconBg: "bg-yellow-500/20",
    iconColor: "text-yellow-600 dark:text-yellow-300",
  },
  "Add Tag": {
    bg: "bg-lime-500/10",
    iconBg: "bg-lime-500/20",
    iconColor: "text-lime-600 dark:text-lime-300",
  },
  "Remove Tag": {
    bg: "bg-orange-600/10",
    iconBg: "bg-orange-600/20",
    iconColor: "text-orange-600 dark:text-orange-300",
  },
  "API Request": {
    bg: "bg-cyan-500/10",
    iconBg: "bg-cyan-500/20",
    iconColor: "text-cyan-600 dark:text-cyan-300",
  },
};

const FALLBACK_SWATCH: NodeSwatch = {
  bg: "bg-[var(--ky-bg-surface-sunken)]",
  iconBg: "bg-[var(--ky-bg-surface-sunken)]",
  iconColor: "text-[var(--ky-text-secondary)]",
};

const NodeSidebar = ({ onAddNode, onClose }: NodeSidebarProps) => {
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();

  const groups = useMemo(
    () =>
      NODE_LIBRARY.map((group) => ({
        ...group,
        nodes: group.nodes.filter((node) => {
          if (!term) return true;
          return `${node.label} ${node.keywords} ${group.category}`
            .toLowerCase()
            .includes(term);
        }),
      })).filter((group) => group.nodes.length),
    [term],
  );

  return (
    <aside
      aria-label="Add a step"
      className="absolute inset-y-0 right-0 z-30 flex w-full max-w-[380px] flex-col border-l border-[var(--ky-border)] bg-[var(--ky-bg-surface)] text-[var(--ky-text)] shadow-[var(--ky-shadow-xl)] animate-in slide-in-from-right-4 duration-200"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--ky-border)] px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold">Add a step</h2>
          <p className="mt-0.5 text-xs text-[var(--ky-text-secondary)]">Click a step to drop it in the middle of the canvas.</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close step library"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div className="border-b border-[var(--ky-border)] p-4">
        <label className="relative block">
          <span className="sr-only">Search steps</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
          <input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} className={cn(kyraInputClass, "pl-9")} placeholder="Search steps" type="search" />
        </label>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {groups.length ? (
          groups.map((group) => (
            <section key={group.category} aria-label={group.category}>
              <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-[var(--ky-text-secondary)]">{group.category}</p>
              <div className="grid grid-cols-2 gap-2.5">
                {group.nodes.map((item) => {
                  const Icon = NODE_ICON_MAP[item.type] || MessageSquare;
                  const color = NODE_COLOR_BY_LABEL[item.label] || FALLBACK_SWATCH;
                  return (
                    <button
                      type="button"
                      key={item.label}
                      onClick={() => onAddNode(item.type as TNodeType, item.label, "preset" in item ? item.preset : undefined)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-xl border border-transparent p-3 text-left outline-none transition-colors duration-150 hover:border-[var(--ky-border)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]",
                        color.bg,
                      )}
                    >
                      <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", color.iconBg)} aria-hidden>
                        <Icon size={15} className={color.iconColor} />
                      </span>
                      <span className="text-xs font-medium leading-tight text-[var(--ky-text)]">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))
        ) : (
          <p className="px-2 text-sm text-[var(--ky-text-secondary)]">No steps match that search.</p>
        )}
      </div>
    </aside>
  );
};

export default NodeSidebar;
