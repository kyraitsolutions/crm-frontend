import { useEffect, useMemo, useState } from "react";
import { MoreHorizontal, Pencil, Search, Trash2, UserPlus, Users } from "lucide-react";

import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ToastMessageService } from "@/services";
import { RBACService } from "@/services/rbac.service";
import { TeamService } from "@/services/team.service";
import { useAuthStore } from "@/stores";
import { useAccountsStore } from "@/stores/accounts.store";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { alertManager } from "@/stores/alert.store";
import { TeamsStoreManager, useTeamsStore } from "@/stores/team.store";
import { hasPermission, PERMISSIONS, ROLES } from "@/rbac";
import type { ApiError } from "@/types";
import type { ITeam } from "@/types/teams.type";

import AddTeamMemberDialog from "./components/AddTeamMemberDialog";
import TeamDetails from "./components/TeamDetails";
import type { TRole } from "./role.page";

const toast = new ToastMessageService();
const roleService = new RBACService();
const teamService = new TeamService();
const teamStore = new TeamsStoreManager();

const nameOf = (member: ITeam) =>
  `${member.userProfile?.firstName ?? ""} ${member.userProfile?.lastName ?? ""}`.trim() || member.email;

const initialsOf = (member: ITeam) =>
  nameOf(member)
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";

/** "ACCOUNT_MANAGER" → "Account manager". */
const roleLabel = (name?: string) => {
  const text = String(name || "").replace(/_/g, " ").toLowerCase();
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "No role";
};

const isActive = (member: ITeam) => member.status !== false;

function StatusBadge({ member }: { member: ITeam }) {
  const active = isActive(member);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 text-xs font-medium leading-6",
        active ? "bg-[var(--ky-success-bg)] text-[var(--ky-success)]" : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]",
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", active ? "bg-[var(--ky-success)]" : "bg-[var(--ky-text-disabled)]")} />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function Avatar({ member }: { member: ITeam }) {
  return member.userProfile?.profilePicture ? (
    <img src={member.userProfile.profilePicture} alt="" className="size-9 shrink-0 rounded-full object-cover" />
  ) : (
    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-xs font-semibold text-[var(--ky-primary-text)]">
      {initialsOf(member)}
    </span>
  );
}

/** Figma N11 "Users": everyone with access to the workspace, invite, edit and remove. */
const Teams = () => {
  const storedTeams = useTeamsStore((state) => state.teams);
  const teams = useMemo(() => storedTeams ?? [], [storedTeams]);
  const accounts = useAccountsStore((state) => state.accounts) ?? [];
  const user = useAuthStore((state) => state.user);
  const permissions = useAccountAccessStore((state) => state.permissions);

  const canCreate = hasPermission(permissions, PERMISSIONS.TEAMS.CREATE);
  const canEdit = hasPermission(permissions, PERMISSIONS.TEAMS.UPDATE);
  const canDelete = hasPermission(permissions, PERMISSIONS.TEAMS.DELETE);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [roles, setRoles] = useState<TRole[]>([]);
  const [search, setSearch] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<ITeam | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setStatus("loading");
    try {
      const [team, roleList] = await Promise.allSettled([teamService.getTeamMembers(), roleService.getRoles()]);
      if (team.status === "rejected") throw team.reason;
      teamStore.setTeams(team.value?.data?.docs ?? []);
      if (roleList.status === "fulfilled") setRoles(roleList.value?.data?.docs ?? []);
      setStatus("ready");
    } catch {
      setStatus("error");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return teams;
    return teams.filter((member) => `${nameOf(member)} ${member.email}`.toLowerCase().includes(term));
  }, [teams, search]);

  const invite = async (data: unknown) => {
    setInviting(true);
    try {
      const res = await teamService.createTeamMember(data as never);
      teamStore.setTeamsTop(res.data.doc);
      toast.success(res.message || "Invite sent");
      setInviteOpen(false);
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't send the invite. Try again.");
    } finally {
      setInviting(false);
    }
  };

  const update = async (data: Record<string, unknown> & { userId: string; roleId?: string; accounts?: { accountId: string; roleId: string }[] }) => {
    setSaving(true);
    const role = data.roleId ? roles.find((item) => item.id === data.roleId) : null;
    const optimistic = {
      ...data,
      userProfile: { firstName: data.firstName, lastName: data.lastName, phone: data.phone },
      ...(role && { role: { id: role.id, name: role.name } }),
      ...(Array.isArray(data.accounts) && {
        accounts: data.accounts.map((item) => ({
          accountId: item.accountId,
          roleId: item.roleId,
          name: accounts.find((account) => account.id === item.accountId)?.accountName || item.accountId,
        })),
      }),
    };
    const rollback = teamStore.updateTeamOptimistic(optimistic as never);
    setEditing((current) => (current && current.userId === data.userId ? ({ ...current, ...optimistic } as ITeam) : current));
    try {
      const res = await teamService.updateTeamMember(data as never);
      toast.success(res.message || "User updated");
    } catch (error) {
      rollback();
      toast.error((error as ApiError)?.message || "Couldn't update the user. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const remove = (member: ITeam) => {
    alertManager.show({
      type: "warning",
      title: `Remove ${nameOf(member)}?`,
      message: "They lose access to this workspace straight away. Their leads and chats stay.",
      confirmText: "Remove user",
      onConfirm: async () => {
        const rollback = teamStore.deleteTeamOptimistic([member.userId]);
        try {
          const res = await teamService.deleteTeamMember([member.userId]);
          toast.success(res?.message || "User removed");
        } catch (error) {
          rollback();
          toast.error((error as ApiError)?.message || "Couldn't remove the user. Try again.");
        }
      },
    } as never);
  };

  const actions = (member: ITeam) => {
    const owner = member.role?.name === ROLES.OWNER;
    const self = user?.id != null && String(user.id) === String(member.userId);
    const mayEdit = canEdit && !owner;
    const mayRemove = canDelete && !owner && !self;
    if (!mayEdit && !mayRemove) return <span className="block size-8" aria-hidden />;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Actions for ${nameOf(member)}`}
            className="grid size-8 place-items-center rounded-lg text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
          >
            <MoreHorizontal className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          {mayEdit && (
            <DropdownMenuItem onSelect={() => setEditing(member)}>
              <Pencil className="size-4" /> Edit
            </DropdownMenuItem>
          )}
          {mayRemove && (
            <DropdownMenuItem onSelect={() => remove(member)} className="text-[var(--ky-danger)] focus:text-[var(--ky-danger)]">
              <Trash2 className="size-4" /> Remove
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const workspaces = (member: ITeam) => {
    const names = (member.accounts ?? []).map((item) => item.name).filter(Boolean);
    if (member.role?.name === ROLES.OWNER) return "All workspaces";
    if (!names.length) return "—";
    return names.length > 2 ? `${names.slice(0, 2).join(", ")} +${names.length - 2}` : names.join(", ");
  };

  return (
    <div className="mx-auto w-full max-w-6xl">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">Settings</p>
      <h1 className="mt-1 text-xl font-semibold text-[var(--ky-text)]">Users</h1>
      <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Manage who can access {user?.organization?.name || "this workspace"}.</p>

      <section aria-labelledby="users-title" className="mt-6 overflow-hidden rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]">
        <div className="flex flex-wrap items-center gap-3 border-b border-[var(--ky-border)] px-5 py-4">
          <span className="grid size-9 place-items-center rounded-lg bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
            <Users className="size-4" aria-hidden />
          </span>
          <div className="mr-auto">
            <h2 id="users-title" className="text-[15px] font-semibold text-[var(--ky-text)]">
              Workspace users
            </h2>
            {status === "ready" && (
              <p className="text-xs text-[var(--ky-text-secondary)]">
                {teams.length} {teams.length === 1 ? "person" : "people"}
              </p>
            )}
          </div>
          {teams.length > 5 && (
            <label className="relative w-full sm:w-64">
              <span className="sr-only">Search users</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ky-text-secondary)]" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search name or email"
                className="h-9 w-full rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] pl-9 pr-3 text-sm text-[var(--ky-text)] outline-none placeholder:text-[var(--ky-text-disabled)] focus:border-[var(--ky-brand-solid)] focus:ring-2 focus:ring-[var(--ky-ring)]"
              />
            </label>
          )}
          {canCreate && (
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--ky-brand-solid)] px-3.5 text-sm font-medium text-[var(--ky-brand-on-solid)] outline-none hover:bg-[var(--ky-primary-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
            >
              <UserPlus className="size-4" /> Invite user
            </button>
          )}
        </div>

        {status === "loading" ? (
          <ul aria-label="Loading users" className="divide-y divide-[var(--ky-border)]">
            {[0, 1, 2].map((row) => (
              <li key={row} className="flex items-center gap-3 px-5 py-4">
                <span className="size-9 animate-pulse rounded-full bg-[var(--ky-bg-surface-sunken)]" />
                <span className="h-3 w-40 animate-pulse rounded bg-[var(--ky-bg-surface-sunken)]" />
              </li>
            ))}
          </ul>
        ) : status === "error" ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[var(--ky-text)]">Couldn't load users</p>
            <button type="button" onClick={() => void load()} className="mt-3 h-9 rounded-lg border border-[var(--ky-border)] px-3 text-sm font-medium text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]">
              Try again
            </button>
          </div>
        ) : !teams.length ? (
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="grid size-11 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]">
              <UserPlus className="size-5" />
            </span>
            <p className="mt-3 text-sm font-medium text-[var(--ky-text)]">It's just you for now</p>
            <p className="mt-1 max-w-72 text-xs text-[var(--ky-text-secondary)]">
              {canCreate ? "Invite teammates to share leads and chats." : "Ask an admin to invite your teammates."}
            </p>
          </div>
        ) : (
          <>
            {/* Tablet and desktop: the Figma table */}
            <table className="hidden w-full text-left text-sm md:table">
              <thead>
                <tr className="border-b border-[var(--ky-border)] text-xs text-[var(--ky-text-secondary)]">
                  <th scope="col" className="px-5 py-3 font-medium">Name</th>
                  <th scope="col" className="px-3 py-3 font-medium">Email</th>
                  <th scope="col" className="px-3 py-3 font-medium">Role</th>
                  <th scope="col" className="hidden px-3 py-3 font-medium lg:table-cell">Workspaces</th>
                  <th scope="col" className="px-3 py-3 font-medium">Status</th>
                  <th scope="col" className="w-14 px-3 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ky-border)]">
                {filtered.map((member) => (
                  <tr key={member.userId} className="hover:bg-[var(--ky-bg-surface-sunken)]/60">
                    <td className="px-5 py-3">
                      <span className="flex items-center gap-3">
                        <Avatar member={member} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-[var(--ky-text)]">{nameOf(member)}</span>
                          {user?.id != null && String(user.id) === String(member.userId) && <span className="text-xs text-[var(--ky-text-secondary)]">You</span>}
                        </span>
                      </span>
                    </td>
                    <td className="max-w-64 truncate px-3 py-3 text-[var(--ky-text-secondary)]">{member.email}</td>
                    <td className="px-3 py-3 text-[var(--ky-text)]">{roleLabel(member.role?.name)}</td>
                    <td className="hidden max-w-56 truncate px-3 py-3 text-[var(--ky-text-secondary)] lg:table-cell">{workspaces(member)}</td>
                    <td className="px-3 py-3"><StatusBadge member={member} /></td>
                    <td className="px-3 py-3 text-right">{actions(member)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Phones: one row per person */}
            <ul className="divide-y divide-[var(--ky-border)] md:hidden">
              {filtered.map((member) => (
                <li key={member.userId} className="flex items-center gap-3 px-4 py-3.5">
                  <Avatar member={member} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[var(--ky-text)]">{nameOf(member)}</p>
                    <p className="truncate text-xs text-[var(--ky-text-secondary)]">{member.email}</p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[var(--ky-text-secondary)]">
                      {roleLabel(member.role?.name)} <StatusBadge member={member} />
                    </p>
                  </div>
                  {actions(member)}
                </li>
              ))}
            </ul>

            {!filtered.length && <p className="px-5 py-8 text-center text-sm text-[var(--ky-text-secondary)]">No one matches “{search}”.</p>}
          </>
        )}
      </section>

      {canCreate && (
        <AddTeamMemberDialog open={inviteOpen} setOpen={setInviteOpen} onSubmit={invite} accounts={accounts} loading={inviting} roles={roles} level={user?.role?.level} />
      )}

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? nameOf(editing) : "User"}</DialogTitle>
            <DialogDescription>Role, workspaces and contact details.</DialogDescription>
          </DialogHeader>
          {editing && (
            <TeamDetails key={editing.userId} user={editing} accounts={accounts} roles={roles} level={user?.role?.level || 0} onUpdate={update} editLoading={saving} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Teams;
