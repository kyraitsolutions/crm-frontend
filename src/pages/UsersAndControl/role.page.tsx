import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Check, Lock, Plus, Save, ShieldCheck, Trash2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToastMessageService } from "@/services";
import { RBACService } from "@/services/rbac.service";
import { useAuthStore } from "@/stores";
import { alertManager } from "@/stores/alert.store";
import { RolesStoreManager, useRolesStore } from "@/stores/rbac.store";
import { ACTION_COLUMN_ORDER, PERMISSION_CONFIG, ROLES, type PermissionSectionConfig } from "@/rbac";
import type { ApiError } from "@/types";

export type TRole = {
  id: string;
  name: string;
  organizationId: string;
  permissions?: string[];
  isSystemRole?: boolean;
};

const toast = new ToastMessageService();
const roleService = new RBACService();
const rolesStore = new RolesStoreManager();

const ACTION_LABEL: Record<string, string> = {
  view: "View",
  create: "Create",
  edit: "Edit",
  delete: "Delete",
  export: "Export",
  import: "Import",
  send: "Send",
};

/** "ACCOUNT_MANAGER" → "Account manager"; custom names are shown as typed. */
const roleLabel = (name: string) => (/^[A-Z_]+$/.test(name) ? name.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()) : name);

const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

/** Figma N11 "Roles & permissions": pick a role, see and change what it may do per module. */
const Role = () => {
  const roles = useRolesStore((state) => state.roles) ?? [];
  const user = useAuthStore((state) => state.user);
  const isOwner = user?.role?.name === ROLES.OWNER;

  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<PermissionSectionConfig[]>(PERMISSION_CONFIG);
  const [roleId, setRoleId] = useState<string>("");
  const [saved, setSaved] = useState<string[]>([]);
  const [draft, setDraft] = useState<string[]>([]);
  const [loadingRole, setLoadingRole] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const request = useRef(0);

  const role = roles.find((item) => item.id === roleId);
  const editable = Boolean(role && isOwner && !role.isSystemRole);
  const dirty = !same(saved, draft);

  const columns = useMemo(() => {
    const set = new Set(catalog.flatMap((section) => section.modules.flatMap((module) => module.actions)));
    return [...ACTION_COLUMN_ORDER.filter((action) => set.has(action)), ...[...set].filter((action) => !ACTION_COLUMN_ORDER.includes(action as never))];
  }, [catalog]);

  const openRole = async (id: string) => {
    const ticket = ++request.current;
    setRoleId(id);
    setLoadingRole(true);
    try {
      const res = await roleService.getPermissionsByRole(id);
      if (ticket !== request.current) return;
      const list = Array.isArray(res?.data?.docs) ? (res.data.docs as string[]) : [];
      setSaved(list);
      setDraft(list);
    } catch {
      if (ticket === request.current) toast.error("Couldn't load this role's permissions.");
    } finally {
      if (ticket === request.current) setLoadingRole(false);
    }
  };

  useEffect(() => {
    (async () => {
      const [list, permissionCatalog] = await Promise.allSettled([roleService.getRoles(), roleService.getPermissionCatalog()]);
      const docs: TRole[] = list.status === "fulfilled" ? list.value?.data?.docs ?? [] : [];
      rolesStore.setRoles(docs);
      const sections = permissionCatalog.status === "fulfilled" ? permissionCatalog.value?.data?.sections : null;
      if (Array.isArray(sections) && sections.length) setCatalog(sections);
      setLoading(false);
      const first = docs.find((item) => !item.isSystemRole) ?? docs[0];
      if (first) void openRole(first.id);
    })();
  }, []);

  const toggle = (key: string) => setDraft((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]));

  const save = async () => {
    if (!role) return;
    setSaving(true);
    try {
      await roleService.updateRole(role.id, { permissions: draft });
      setSaved(draft);
      toast.success(`${roleLabel(role.name)} updated`);
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't save the permissions. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const create = async () => {
    const name = newName.trim();
    if (!name) return;
    setCreating(true);
    try {
      const res = await roleService.createRole({ roleName: name, permissions: [] });
      const created = res?.data?.doc as TRole | undefined;
      if (created) {
        rolesStore.setRoleTop(created);
        void openRole(created.id);
      }
      toast.success("Role created. Tick what it may do, then save.");
      setCreateOpen(false);
      setNewName("");
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't create the role.");
    } finally {
      setCreating(false);
    }
  };

  const remove = () => {
    if (!role) return;
    alertManager.show({
      type: "warning",
      title: `Delete the “${roleLabel(role.name)}” role?`,
      message: "People with this role lose its permissions. Give them another role first.",
      confirmText: "Delete role",
      onConfirm: async () => {
        const rollback = rolesStore.deleteRoleOptimistic(role.id);
        try {
          await roleService.deleteRole(role.id);
          toast.success("Role deleted");
          const next = useRolesStore.getState().roles[0];
          if (next) void openRole(next.id);
          else setRoleId("");
        } catch (error) {
          rollback();
          toast.error((error as ApiError)?.message || "Couldn't delete the role.");
        }
      },
    } as never);
  };

  const cell = (moduleKey: string, moduleLabel: string, action: string, actions: string[], compact = false) => {
    if (!actions.includes(action)) {
      return <span aria-hidden className="text-[var(--ky-text-disabled)]">–</span>;
    }
    const key = `${moduleKey}.${action}`;
    const on = draft.includes(key);
    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={on}
        aria-label={`${moduleLabel}: ${ACTION_LABEL[action] ?? action}`}
        disabled={!editable || loadingRole}
        onClick={() => toggle(key)}
        className={cn(
          "inline-grid place-items-center rounded-lg outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:cursor-default",
          compact ? "size-8" : "size-9",
          on
            ? "bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)] enabled:hover:bg-[var(--ky-primary-subtle-hover)]"
            : "bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-disabled)] ring-1 ring-inset ring-[var(--ky-border)] enabled:hover:text-[var(--ky-text-secondary)]",
        )}
      >
        {on ? <Check className="size-4" /> : <span className="size-3 rounded-[3px] border-[1.5px] border-current" />}
      </button>
    );
  };

  return (
    <div className="mx-auto w-full max-w-6xl pb-4">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ky-primary-text)]">Settings</p>
      <h1 className="mt-1 text-xl font-semibold text-[var(--ky-text)]">Roles &amp; permissions</h1>
      <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">Control module access for each role.</p>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-72">
          <label id="role-picker-label" className="mb-1.5 block text-xs font-medium text-[var(--ky-text-secondary)]">
            Role
          </label>
          <Select value={roleId || undefined} onValueChange={(value) => void openRole(value)} disabled={loading || !roles.length}>
            <SelectTrigger aria-labelledby="role-picker-label" className="h-10 w-full bg-[var(--ky-bg-surface)]">
              <SelectValue placeholder={loading ? "Loading roles…" : "No roles yet"} />
            </SelectTrigger>
            <SelectContent>
              {roles.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {roleLabel(item.name)}
                  {item.isSystemRole ? " · System" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {isOwner && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3.5 text-sm font-medium text-[var(--ky-text)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
          >
            <Plus className="size-4" /> New role
          </button>
        )}
        {editable && (
          <button
            type="button"
            onClick={remove}
            className="inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-[var(--ky-danger)] outline-none hover:bg-[var(--ky-danger-bg)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
          >
            <Trash2 className="size-4" /> Delete role
          </button>
        )}
      </div>

      {role && !editable && (
        <p className="mt-3 flex items-center gap-2 text-xs text-[var(--ky-text-secondary)]">
          {role.isSystemRole ? <ShieldCheck className="size-4 text-[var(--ky-success)]" /> : <Lock className="size-4" />}
          {role.isSystemRole ? "System role: its permissions are fixed." : "Only the workspace owner can change roles."}
        </p>
      )}

      <section aria-labelledby="module-permissions" className="mt-4 overflow-hidden rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)]">
        <h2 id="module-permissions" className="border-b border-[var(--ky-border)] px-5 py-4 text-[15px] font-semibold text-[var(--ky-text)]">
          Module permissions
        </h2>

        {loading || (loadingRole && !draft.length) ? (
          <div className="space-y-3 p-5" aria-label="Loading permissions">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="h-9 animate-pulse rounded-lg bg-[var(--ky-bg-surface-sunken)]" />
            ))}
          </div>
        ) : !role ? (
          <p className="px-5 py-10 text-center text-sm text-[var(--ky-text-secondary)]">Create a role to choose what it may do.</p>
        ) : (
          <>
            {/* Tablet and desktop: the Figma grid */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-[var(--ky-text-secondary)]">
                    <th scope="col" className="px-5 py-3 text-left font-medium">Module</th>
                    {columns.map((action) => (
                      <th key={action} scope="col" className="w-20 px-2 py-3 text-center font-medium">
                        {ACTION_LABEL[action] ?? action}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {catalog.map((section) => (
                    <Fragment key={section.title}>
                      <tr>
                        <th colSpan={columns.length + 1} scope="colgroup" className="bg-[var(--ky-bg-surface-sunken)] px-5 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wide text-[var(--ky-text-secondary)]">
                          {section.title}
                        </th>
                      </tr>
                      {section.modules.map((module) => (
                        <tr key={module.key} className="border-t border-[var(--ky-border)]">
                          <th scope="row" className="px-5 py-2.5 text-left font-normal">
                            <span className="block font-medium text-[var(--ky-text)]">{module.label}</span>
                            {module.description && <span className="block max-w-sm text-xs text-[var(--ky-text-secondary)]">{module.description}</span>}
                          </th>
                          {columns.map((action) => (
                            <td key={action} className="px-2 py-2.5 text-center">
                              {cell(module.key, module.label, action, module.actions)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phones: one card per module, only the actions it has */}
            <div className="space-y-4 p-4 md:hidden">
              {catalog.map((section) => (
                <div key={section.title}>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--ky-text-secondary)]">{section.title}</p>
                  <ul className="space-y-2">
                    {section.modules.map((module) => (
                      <li key={module.key} className="rounded-xl border border-[var(--ky-border)] p-3">
                        <p className="text-sm font-medium text-[var(--ky-text)]">{module.label}</p>
                        <div className="mt-2 flex flex-wrap gap-3">
                          {columns
                            .filter((action) => module.actions.includes(action))
                            .map((action) => (
                              <span key={action} className="flex flex-col items-center gap-1 text-[11px] text-[var(--ky-text-secondary)]">
                                {cell(module.key, module.label, action, module.actions, true)}
                                {ACTION_LABEL[action] ?? action}
                              </span>
                            ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {editable && (
        <div className={cn("sticky bottom-0 z-10 mt-4 flex items-center justify-end gap-2 rounded-xl border px-4 py-3", dirty ? "border-[var(--ky-border)] bg-[var(--ky-bg-surface)]" : "border-transparent")}>
          {dirty && <span className="mr-auto text-xs text-[var(--ky-text-secondary)]">You have unsaved changes.</span>}
          {dirty && (
            <button type="button" onClick={() => setDraft(saved)} className="h-9 rounded-lg px-3 text-sm font-medium text-[var(--ky-text-secondary)] hover:bg-[var(--ky-bg-surface-sunken)]">
              Discard
            </button>
          )}
          <button
            type="button"
            onClick={() => void save()}
            disabled={!dirty || saving}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--ky-brand-solid)] px-4 text-sm font-semibold text-[var(--ky-brand-on-solid)] outline-none hover:bg-[var(--ky-primary-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Save className="size-4" /> {saving ? "Saving…" : "Save permissions"}
          </button>
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New role</DialogTitle>
            <DialogDescription>Name it after the job, e.g. “Sales agent”. You choose its permissions next.</DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void create();
            }}
          >
            <label htmlFor="new-role-name" className="text-xs font-medium text-[var(--ky-text-secondary)]">
              Role name
            </label>
            <input
              id="new-role-name"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              maxLength={60}
              autoFocus
              className="mt-1.5 h-10 w-full rounded-lg border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] px-3 text-sm text-[var(--ky-text)] outline-none focus:border-[var(--ky-brand-solid)] focus:ring-2 focus:ring-[var(--ky-ring)]"
            />
            <DialogFooter className="mt-5">
              <button type="button" onClick={() => setCreateOpen(false)} className="h-9 rounded-lg border border-[var(--ky-border)] px-3.5 text-sm font-medium text-[var(--ky-text)] hover:bg-[var(--ky-bg-surface-sunken)]">
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newName.trim() || creating}
                className="h-9 rounded-lg bg-[var(--ky-brand-solid)] px-4 text-sm font-semibold text-[var(--ky-brand-on-solid)] hover:bg-[var(--ky-primary-hover)] disabled:opacity-50"
              >
                {creating ? "Creating…" : "Create role"}
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Role;
