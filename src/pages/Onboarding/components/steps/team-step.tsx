import { Check, Plus, X, UsersRound } from "lucide-react";

import { KyraSelectField, type TSelectOption } from "@/components/kyra";
import { AuthField, AuthOutlineButton } from "@/pages/Auth/components";
import { StepHeading } from "../onboarding-layout";

// Figma 05 · Invite team (sub-step of 4).

export type TInviteRow = { key: number; email: string; roleId: string; error?: string; sent?: boolean };
export const MAX_INVITES = 10;

type TProps = {
  workspaceName: string;
  rows: TInviteRow[];
  roles: TSelectOption[];
  rolesError?: string;
  onChange: (rows: TInviteRow[]) => void;
  disabled?: boolean;
};

export const TeamStep = ({ workspaceName, rows, roles, rolesError, onChange, disabled }: TProps) => {
  const update = (key: number, patch: Partial<TInviteRow>) =>
    onChange(rows.map((row) => (row.key === key ? { ...row, ...patch, error: undefined } : row)));
  const add = () => onChange([...rows, { key: Date.now(), email: "", roleId: roles[0]?.value ?? "" }]);
  const remove = (key: number) => onChange(rows.filter((row) => row.key !== key));

  return (
    <div className="flex flex-col gap-[22px]">
      <StepHeading section="Team" overline="Step 4 of 4 · Team" title="Invite team" description={`Add teammates to collaborate in ${workspaceName || "your workspace"}.`} icon={UsersRound} />
      <div className="flex flex-col gap-3 rounded-[14px] border border-ky-border bg-ky-bg-surface p-4">
        {rows.map((row, index) => (
          <div key={row.key} className="grid items-start gap-3 @xl:grid-cols-[1fr_1fr_auto] @xl:gap-x-4">
            <AuthField
              id={`invite-email-${row.key}`}
              label="Email address"
              type="email"
              inputMode="email"
              autoComplete="off"
              placeholder="teammate@company.com"
              value={row.email}
              error={row.error}
              disabled={disabled || row.sent}
              onChange={(e) => update(row.key, { email: e.target.value })}
            />
            <KyraSelectField
              id={`invite-role-${row.key}`}
              label="Role"
              placeholder={roles.length ? undefined : "Loading roles…"}
              options={roles}
              value={row.roleId}
              disabled={disabled || row.sent || !roles.length}
              onValueChange={(roleId) => update(row.key, { roleId })}
            />
            <div className="flex h-11 items-center @xl:mt-[26px]">
              {row.sent ? (
                <span className="flex items-center gap-1 text-xs font-medium text-ky-success">
                  <Check className="size-4" aria-hidden /> Invited
                </span>
              ) : (
                rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(row.key)}
                    disabled={disabled}
                    aria-label={`Remove email ${index + 1}`}
                    className="flex size-8 items-center justify-center rounded-ky-sm text-ky-text-secondary hover:bg-ky-bg-surface-sunken hover:text-ky-text focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                )
              )}
            </div>
          </div>
        ))}
        {rows.length < MAX_INVITES && (
          <AuthOutlineButton className="w-fit gap-1.5 px-4" onClick={add} disabled={disabled}>
            <Plus className="size-4" aria-hidden /> Add another email
          </AuthOutlineButton>
        )}
        {rolesError && (
          <p role="alert" className="text-xs leading-4 text-ky-danger">
            {rolesError}
          </p>
        )}
      </div>
      <p className="text-xs leading-4 text-ky-text-secondary">You can also invite teammates after setup.</p>
    </div>
  );
};
