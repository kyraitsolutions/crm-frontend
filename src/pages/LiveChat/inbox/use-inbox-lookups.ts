import { useEffect, useState } from "react";

import { useConfigurationStore } from "@/pages/Settings/configuration/store/configuration.store";
import { useTeamsStore } from "@/stores/team.store";

/** Conversation statuses (Settings → Configuration) and the team, loaded once per screen. */

export type TStatusOption = { key: string; label: string; color?: string };
export type TAgentOption = { id: string; name: string; email?: string };

export const DEFAULT_STATUSES: TStatusOption[] = [
  { key: "open", label: "Open", color: "#16a34a" },
  { key: "pending", label: "Pending", color: "#d97706" },
  { key: "closed", label: "Closed", color: "#6b7280" },
];

/** The status "Send & close" moves a chat to: closed, resolved or done, whichever exists. */
export const closedStatusKey = (statuses: TStatusOption[]) =>
  statuses.find((s) => /^(closed?|resolved?|done|completed?)$/i.test(s.key))?.key ?? "closed";

export function useInboxLookups() {
  const getConfigurationByType = useConfigurationStore((s) => s.getConfigurationByType);
  const getTeams = useTeamsStore((s) => s.getTeams);
  const [statuses, setStatuses] = useState<TStatusOption[]>(DEFAULT_STATUSES);
  const [agents, setAgents] = useState<TAgentOption[]>([]);

  useEffect(() => {
    let alive = true;
    getConfigurationByType("conversation-status")
      .then((values) => {
        if (!alive) return;
        const items = ((values ?? []) as { key?: string; label?: string; color?: string }[])
          .map((item) => ({ key: String(item.key || "").toLowerCase(), label: String(item.label || item.key || ""), color: item.color }))
          .filter((item) => item.key);
        if (items.length) setStatuses(items);
      })
      .catch(() => undefined);
    getTeams()
      .then((members) => {
        if (!alive) return;
        const seen = new Set<string>();
        const list: TAgentOption[] = [];
        for (const member of members ?? []) {
          const id = String(member.userId ?? "");
          if (!id || seen.has(id)) continue;
          seen.add(id);
          const name = [member.userProfile?.firstName, member.userProfile?.lastName].filter(Boolean).join(" ").trim();
          list.push({ id, name: name || member.email || "Team member", email: member.email });
        }
        setAgents(list.sort((a, b) => a.name.localeCompare(b.name)));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [getConfigurationByType, getTeams]);

  return { statuses, agents };
}
