import { useEffect, useMemo, useState } from "react";
import { Check, CircleCheck, Clock3, CircleSlash, UserRound } from "lucide-react";
import type { IconType } from "react-icons";
import { SiGoogleads, SiInstagram, SiMeta, SiWhatsapp } from "react-icons/si";

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useConfigurationStore, type ConfigurationItem } from "@/pages/Settings/configuration/store/configuration.store";
import { hasPermission, PERMISSIONS } from "@/rbac";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { useTeamsStore } from "@/stores/team.store";

import { avatarTone, initials, sourceMeta, statusLabel, type TLeadRow } from "./lead-list.model";

// ---------- lookups ----------

export type TOwnerOption = { id: string; name: string };

/** Stages (Settings → Configuration → Lead status) and the team, loaded once per screen. */
export function useLeadLookups() {
  const getConfigurationByType = useConfigurationStore((state) => state.getConfigurationByType);
  const getTeams = useTeamsStore((state) => state.getTeams);
  const [stages, setStages] = useState<ConfigurationItem[]>([]);
  const [owners, setOwners] = useState<TOwnerOption[]>([]);

  useEffect(() => {
    let alive = true;
    getConfigurationByType("lead-status")
      .then((items) => alive && setStages([...(items ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))))
      .catch(() => undefined);
    getTeams()
      .then((members) => {
        if (!alive) return;
        const seen = new Set<string>();
        const list: TOwnerOption[] = [];
        for (const member of members ?? []) {
          const id = String(member.userId ?? "");
          if (!id || seen.has(id)) continue;
          seen.add(id);
          const name = [member.userProfile?.firstName, member.userProfile?.lastName].filter(Boolean).join(" ").trim();
          list.push({ id, name: name || member.email || "Team member" });
        }
        setOwners(list.sort((a, b) => a.name.localeCompare(b.name)));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [getConfigurationByType, getTeams]);

  const stageByKey = useMemo(() => new Map(stages.map((stage) => [stage.key, stage])), [stages]);
  return { stages, stageByKey, owners };
}

export function useLeadPermissions() {
  const permissions = useAccountAccessStore((state) => state.permissions) ?? [];
  return {
    canCreate: hasPermission(permissions, PERMISSIONS.LEADS.CREATE),
    canEdit: hasPermission(permissions, PERMISSIONS.LEADS.UPDATE),
    canExport: hasPermission(permissions, PERMISSIONS.LEADS.EXPORT),
  };
}

// ---------- cells ----------

/** Initials when there is a name; a person icon when there isn't. */
export function LeadAvatar({ name, className }: { name?: string; className?: string }) {
  if (!name?.trim())
    return (
      <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-gray-100 text-gray-400", className)}>
        <UserRound className="size-[55%]" />
      </span>
    );
  return (
    <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold", avatarTone(name), className)}>
      {initials(name)}
    </span>
  );
}

const Pill = ({ className, style, children }: { className?: string; style?: React.CSSProperties; children: React.ReactNode }) => (
  <span className={cn("inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", className)} style={style}>
    {children}
  </span>
);

/** Brand marks for sources that have one; the rest are shown by name. */
export const SOURCE_BRANDS: Record<string, { icon: IconType; color: string }> = {
  whatsapp: { icon: SiWhatsapp, color: "#25D366" },
  instagram: { icon: SiInstagram, color: "#E4405F" },
  facebook: { icon: SiMeta, color: "#0081FB" },
  meta: { icon: SiMeta, color: "#0081FB" },
  google_ads: { icon: SiGoogleads, color: "#4285F4" },
};

export function SourceIcon({ value, className }: { value?: string; className?: string }) {
  const brand = value ? SOURCE_BRANDS[value.toLowerCase()] : undefined;
  if (!brand) return null;
  const Icon = brand.icon;
  return <Icon aria-hidden className={cn("size-4 shrink-0", className)} style={{ color: brand.color }} />;
}

export function SourcePill({ value }: { value?: string }) {
  const meta = sourceMeta(value);
  const brand = value ? SOURCE_BRANDS[value.toLowerCase()] : undefined;
  if (brand)
    return (
      <span title={meta.label} className="inline-grid size-6 place-items-center rounded-md border border-gray-200 bg-white">
        <SourceIcon value={value} />
        <span className="sr-only">{meta.label}</span>
      </span>
    );
  return (
    <Pill className="bg-gray-100 text-gray-700">
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: meta.dot }} />
      <span className="truncate capitalize">{meta.label}</span>
    </Pill>
  );
}

const stageLabel = (key: string, stage?: ConfigurationItem) => stage?.label || (key ? key.replace(/[-_]/g, " ") : "—");

function StageBadge({ value, stage }: { value: string; stage?: ConfigurationItem }) {
  const color = stage?.color || "#64748b";
  return (
    <Pill className="capitalize" style={{ background: `color-mix(in srgb, ${color} 13%, transparent)`, color }}>
      <span className="size-1.5 shrink-0 rounded-full" style={{ background: color }} />
      <span className="truncate">{stageLabel(value, stage)}</span>
    </Pill>
  );
}

/** Stage badge; with edit rights it opens a menu to move the lead to another stage. */
export function StageCell({
  lead,
  stages,
  stageByKey,
  canEdit,
  onChange,
}: {
  lead: TLeadRow;
  stages: ConfigurationItem[];
  stageByKey: Map<string, ConfigurationItem>;
  canEdit: boolean;
  onChange: (lead: TLeadRow, stage: string) => void;
}) {
  const badge = <StageBadge value={lead.stage} stage={stageByKey.get(lead.stage)} />;
  if (!canEdit || stages.length === 0) return badge;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          onClick={(event) => event.stopPropagation()}
          aria-label={`Stage: ${stageLabel(lead.stage, stageByKey.get(lead.stage))}. Change stage`}
          title="Change stage"
          className="inline-flex cursor-pointer items-center rounded-full outline-none ring-gray-300 transition-shadow hover:ring-1 focus-visible:ring-2 focus-visible:ring-[var(--ky-brand-400)]"
        >
          {badge}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52" onClick={(event) => event.stopPropagation()}>
        <DropdownMenuLabel className="text-xs text-gray-500">Move to stage</DropdownMenuLabel>
        {stages.map((stage) => (
          <DropdownMenuItem key={stage._id} onSelect={() => stage.key !== lead.stage && onChange(lead, stage.key)} className="gap-2">
            <span className="size-2 rounded-full" style={{ background: stage.color || "#64748b" }} />
            <span className="flex-1 truncate">{stage.label}</span>
            {stage.key === lead.stage && <Check className="size-4 text-[var(--ky-brand-600)]" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function StatusPill({ value }: { value: string }) {
  if (value === "pending")
    return (
      <Pill className="bg-amber-50 text-amber-700">
        <Clock3 className="size-3.5" /> {statusLabel(value)}
      </Pill>
    );
  if (value === "inactive")
    return (
      <Pill className="bg-gray-100 text-gray-600">
        <CircleSlash className="size-3.5" /> {statusLabel(value)}
      </Pill>
    );
  return (
    <Pill className="bg-emerald-50 text-emerald-700">
      <CircleCheck className="size-3.5" /> {statusLabel(value)}
    </Pill>
  );
}

export function OwnerCell({ owner }: { owner?: TLeadRow["owner"] }) {
  if (!owner) return <span className="text-gray-400">Unassigned</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <LeadAvatar name={owner.name} className="size-6 text-[10px]" />
      <span className="truncate text-gray-800">{owner.name}</span>
    </span>
  );
}

export function ScoreCell({ score }: { score?: number }) {
  const value = Math.max(0, Math.min(100, Math.round(score ?? 0)));
  return (
    <span className="flex w-10 flex-col gap-1" title={`Score ${value} of 100`}>
      <span className="font-medium tabular-nums text-gray-900">{value}</span>
      <span className="h-1 w-10 overflow-hidden rounded-full bg-gray-100">
        <span className="block h-full rounded-full bg-[var(--ky-brand-600)]" style={{ width: `${value}%` }} />
      </span>
    </span>
  );
}
