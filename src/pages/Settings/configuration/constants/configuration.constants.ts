// Settings › Configuration: three pages in the Settings menu's "Configuration" group
// (/settings/configuration/lead-statuses, …). The old ?tab= addresses still open them.
export type TConfigTab = "lead-status" | "conversation-status" | "automation-pipeline";
export type TStatusTab = Exclude<TConfigTab, "automation-pipeline">;

export const CONFIGURATION_TABS: { key: TConfigTab; label: string; path: string }[] = [
  { key: "lead-status", label: "Lead statuses", path: "lead-statuses" },
  { key: "conversation-status", label: "Conversation statuses", path: "conversation-statuses" },
  { key: "automation-pipeline", label: "Automations", path: "automations" },
];

export const isConfigTab = (value: string | null | undefined): value is TConfigTab => CONFIGURATION_TABS.some((tab) => tab.key === value);

/** The section for an address segment (`automations`), if it is one. */
export const configTabFromPath = (path?: string) => CONFIGURATION_TABS.find((tab) => tab.path === path)?.key;

/** The address segment for a section (`lead-status` → `lead-statuses`). */
export const configPathOf = (tab: TConfigTab) => CONFIGURATION_TABS.find((t) => t.key === tab)!.path;

export const CONFIGURATION_MAP: Record<TStatusTab, { module: string; configType: string; noun: string; title: string; description: string }> = {
  "lead-status": {
    module: "lead",
    configType: "status",
    noun: "lead",
    title: "Lead statuses",
    description: "The stages a lead moves through. They appear in the leads list, filters and automations.",
  },
  "conversation-status": {
    module: "conversation",
    configType: "status",
    noun: "conversation",
    title: "Conversation statuses",
    description: "How your team marks chats in the inbox, such as open, pending or resolved.",
  },
};

/** Swatches for a status colour (any #RRGGBB can be typed as well). */
export const STATUS_COLORS = [
  "#22C55E",
  "#10B981",
  "#14B8A6",
  "#0EA5E9",
  "#3B82F6",
  "#6366F1",
  "#8B5CF6",
  "#D946EF",
  "#EC4899",
  "#F43F5E",
  "#F97316",
  "#F59E0B",
  "#EAB308",
  "#84CC16",
  "#64748B",
];

/** "Follow up!" → "follow_up" (the server makes the same key). */
export const statusKeyFrom = (label: string) =>
  label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, "_");
