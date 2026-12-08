import { Country } from "country-state-city";
import { LogOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useDetectedCountry } from "@/hooks/use-detected-country";

import type { TSelectOption } from "@/components/kyra";
import { verifyPostalCode } from "@/components/kyra/kyra-address-fields";
import { KyraLoader } from "@/components/Loader/kyra-loader";
import { AuthAlertSlot, AuthLinkButton, AuthOutlineButton, AuthPrimaryButton } from "@/pages/Auth/components";
import { COOKIES_STORAGE } from "@/constants";
import { CookieUtils } from "@/utils/cookie-storage.utils";
import { clearSession } from "@/pages/Auth/utils/auth-session";
import { networkOrServerAlert, type TAuthAlert } from "@/pages/Auth/utils/auth-errors";
import { AuthService, UserService } from "@/services";
import { AccountService } from "@/services/account.service";
import { RBACService } from "@/services/rbac.service";
import { teamService } from "@/services/team.service";
import { AuthStoreManager, useAuthStore } from "@/stores";
import { AccountsStoreManager } from "@/stores/accounts.store";
import type { ApiError, IUser } from "@/types";
import type { IAccount } from "@/types/accounts.type";
import { EMAIL_PATTERN } from "@/pages/Auth/utils/auth-validation";
import { OnboardingLayout } from "./components/onboarding-layout";
import { OnboardingPreview } from "./components/onboarding-preview";
import { ChannelsStep, type TChannel } from "./components/steps/channels-step";
import { CompanyStep } from "./components/steps/company-step";
import { GoalsStep } from "./components/steps/goals-step";
import { PersonalStep } from "./components/steps/personal-step";
import type { TFieldErrors } from "./components/steps/step-types";
import { TeamStep, type TInviteRow } from "./components/steps/team-step";
import { WorkspaceReady } from "./components/workspace-ready";
import { normalizeDraft, useOnboardingDraft } from "./hooks/use-onboarding-draft";
import { emptyDraft, toOnboardingPayload, type TCompanyDraft, type TOnboardingDraft, type TPersonalDraft } from "./utils/onboarding-draft";
import { CURRENCIES } from "./utils/onboarding-options";
import { hasErrors, validateCompany, validatePersonal } from "./utils/onboarding-validation";

// Figma "N1 · Onboarding". Steps 0–2 only live in the browser (sessionStorage draft);
// "Continue" on goals creates the workspace in ONE request. Steps 3–5 (channels, team,
// ready) run against the new workspace, so Back is hidden once it exists.

const STEP = { personal: 0, company: 1, goals: 2, channels: 3, team: 4, ready: 5 } as const;
type TStep = (typeof STEP)[keyof typeof STEP];

const authService = new AuthService();
const userService = new UserService();
const accountService = new AccountService();
const rbacService = new RBACService();

const initialDraft = (user: IUser | null) => (): TOnboardingDraft => {
  const draft = emptyDraft();
  draft.personal.firstName = user?.userProfile?.firstName ?? user?.firstName ?? "";
  draft.personal.lastName = user?.userProfile?.lastName ?? user?.lastName ?? "";
  draft.personal.profilePicture = user?.userProfile?.profilePicture ?? user?.profilePicture ?? "";
  return draft;
};

/** "ACCOUNT_MANAGER" → "Account manager". */
const roleLabel = (name: string) => name.charAt(0) + name.slice(1).toLowerCase().replace(/_/g, " ");
/** "neha.k@aarohi.in" → "Neha.k" (the API needs a first name; they can change it later). */
const nameFromEmail = (email: string) => {
  const local = email.split("@")[0] || "Teammate";
  return (local.charAt(0).toUpperCase() + local.slice(1)).slice(0, 60);
};

const focusFirstError = (errors: object) => {
  const first = Object.keys(errors).find((key) => (errors as Record<string, unknown>)[key]);
  if (first) requestAnimationFrame(() => document.getElementById(first)?.focus());
};

const createErrorAlert = (error: ApiError): TAuthAlert =>
  // Server not set up (no trial plan): not something a retry fixes.
  (error.code === "TRIAL_PLAN_MISSING"
    ? { tone: "danger", title: "Workspace setup is unavailable", message: "We couldn't start your free trial. Please contact support; your answers are saved." }
    : null) ??
  networkOrServerAlert(error) ?? {
    tone: "danger",
    title: error.code === "ORGANIZATION_EMAIL_TAKEN" ? "Email already used" : "Couldn't create your workspace",
    message: error.message,
  };

export function OnboardingPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const { draft, setDraft, replaceDraft, clear, editedAt } = useOnboardingDraft(user?.id, initialDraft(user));
  /** False until the saved draft (database) has been checked. */
  const [ready, setReady] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutBlocked, setLogoutBlocked] = useState(false);

  const [step, setStep] = useState<TStep>(draft.step as TStep);
  const [personalErrors, setPersonalErrors] = useState<TFieldErrors<TPersonalDraft>>({});
  const [companyErrors, setCompanyErrors] = useState<TFieldErrors<TCompanyDraft>>({});
  const [alert, setAlert] = useState<TAuthAlert | null>(null);
  const [busy, setBusy] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [accountId, setAccountId] = useState<string>();

  const [skipped, setSkipped] = useState<TChannel["id"][]>([]);
  const [connecting, setConnecting] = useState<TChannel["id"] | null>(null);
  const [roles, setRoles] = useState<TSelectOption[]>([]);
  const [rolesError, setRolesError] = useState<string>();
  const [invites, setInvites] = useState<TInviteRow[]>([{ key: 1, email: "", roleId: "" }]);

  const mainRef = useRef<HTMLFormElement>(null);
  const detected = useDetectedCountry();

  // Coming back (after log out / on another device): continue from the saved draft
  // when it is newer than anything typed in this tab.
  useEffect(() => {
    let cancelled = false;
    userService
      .getOnboardingDraft()
      .then((response) => {
        const saved = response.data?.doc;
        if (cancelled || !saved) return;
        const savedAt = Date.parse(saved.updatedAt) || 0;
        if (savedAt <= editedAt.current) return;
        const restored = normalizeDraft(saved, initialDraft(user)());
        replaceDraft(restored, savedAt);
        setStep(restored.step as TStep);
      })
      .catch(() => undefined) // offline / old backend: keep what this tab has
      .finally(() => !cancelled && setReady(true));
    return () => {
      cancelled = true;
    };
    // Once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Detected country → company country + currency, until the user picks one themselves.
  useEffect(() => {
    if (!detected.detected || !ready) return;
    const match = Country.getCountryByCode(detected.country);
    if (!match) return;
    setDraft((d) => {
      if (d.company.countryChosen || d.company.country === match.name || d.company.state || d.company.city) return d;
      const currency = CURRENCIES.some((c) => c.value === match.currency) ? match.currency : d.company.currency;
      return { ...d, company: { ...d.company, country: match.name, currency } };
    });
  }, [detected, ready, setDraft]);

  // New screen: back to the top, focus the heading for screen readers.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    mainRef.current?.querySelector("h1")?.focus({ preventScroll: true });
    if (step <= STEP.goals) setDraft((d) => (d.step === step ? d : { ...d, step }));
  }, [step, setDraft]);

  // Roles for the invite step (needs the new workspace).
  useEffect(() => {
    if (step !== STEP.team || roles.length) return;
    let cancelled = false;
    rbacService
      .getRoles()
      .then((response: { data?: { docs?: { id: string; name: string }[] } }) => {
        if (cancelled) return;
        const options = (response.data?.docs ?? [])
          .filter((role) => role.name !== "OWNER")
          .map((role) => ({ value: role.id, label: roleLabel(role.name) }));
        const fallback = options.find((o) => o.label === "Account manager")?.value ?? options[0]?.value ?? "";
        setRoles(options);
        setInvites((rows) => rows.map((row) => (row.roleId ? row : { ...row, roleId: fallback })));
      })
      .catch(() => !cancelled && setRolesError("Couldn't load roles. You can invite teammates later from Settings."));
    return () => {
      cancelled = true;
    };
  }, [step, roles.length]);

  const patchPersonal = (patch: Partial<TPersonalDraft>) => {
    setDraft((d) => ({ ...d, personal: { ...d.personal, ...patch } }));
    setPersonalErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) }));
  };
  const patchCompany = (patch: Partial<TCompanyDraft>) => {
    setDraft((d) => ({ ...d, company: { ...d.company, ...patch } }));
    setCompanyErrors((e) => ({ ...e, ...Object.fromEntries(Object.keys(patch).map((k) => [k, undefined])) }));
  };

  /** Loads the new workspace's account so the rest of the app (and /team) can use it. */
  const loadAccount = async () => {
    try {
      const response = await accountService.getAccounts();
      const accounts = (response.data as unknown as { docs?: IAccount[] } | undefined)?.docs ?? [];
      new AccountsStoreManager().setAccounts(accounts);
      const first = accounts[0]?.id ? String(accounts[0].id) : undefined;
      if (first) {
        new AuthStoreManager().setAccountId(first);
        setAccountId(first);
      }
    } catch {
      // The dashboard loads accounts again; the invite step then reports it can't invite.
    }
  };

  /** Saves steps 1–3 to the database. Returns false (and warns) when it couldn't. */
  const saveProgress = async (nextStep: number) => {
    try {
      await userService.saveOnboardingDraft({ ...draft, step: nextStep });
      return true;
    } catch (error) {
      if ((error as ApiError).code === "ORGANIZATION_EXISTS") return true; // nothing left to save
      setAlert({ tone: "warning", title: "Progress not saved", message: "Check your connection. Your answers are kept in this tab for now." });
      return false;
    }
  };

  /** Continue on steps 1–2: save to the database, then move on (even if saving failed). */
  const goTo = async (next: TStep) => {
    setBusy(true);
    setAlert(null);
    setLogoutBlocked(false);
    await saveProgress(next); // on failure it shows a warning; the answers stay in this tab
    setBusy(false);
    setStep(next);
  };

  /** Saves the unfinished form first, so signing in again continues from here. */
  const logout = async (force = false) => {
    setLoggingOut(true);
    setLogoutBlocked(false);
    setAlert(null);
    if (!force && step <= STEP.goals && !(await saveProgress(step))) {
      setLoggingOut(false);
      setLogoutBlocked(true);
      setAlert({ tone: "warning", title: "Your progress isn't saved", message: "Log out anyway and you'll start this form again." });
      return;
    }
    clear(); // shared computers: the database has it now
    CookieUtils.removeItem(COOKIES_STORAGE.auth_token);
    clearSession();
    navigate("/login", { replace: true });
  };

  const createWorkspace = async () => {
    setBusy(true);
    setAlert(null);
    try {
      await userService.createOnboarding(toOnboardingPayload(draft));
    } catch (error) {
      const apiError = error as ApiError;
      // Created on an earlier try (lost response, double tab): carry on with it.
      if (apiError.code !== "ORGANIZATION_EXISTS") {
        setAlert(createErrorAlert(apiError));
        setBusy(false);
        return;
      }
    }
    setWorkspaceName(draft.company.name.trim());
    await loadAccount();
    clear();
    setBusy(false);
    setStep(STEP.channels);
  };

  const sendInvites = async () => {
    const pending = invites.filter((row) => !row.sent && row.email.trim());
    if (!pending.length) return setStep(STEP.ready);

    const seen = new Set<string>();
    let invalid = false;
    const checked = invites.map((row) => {
      if (row.sent || !row.email.trim()) return row;
      const email = row.email.trim().toLowerCase();
      let error: string | undefined;
      if (!EMAIL_PATTERN.test(email)) error = "Enter a valid email, like name@company.com.";
      else if (email === user?.email?.toLowerCase()) error = "That's your own email.";
      else if (seen.has(email)) error = "This email is already in the list.";
      else if (!row.roleId) error = "Choose a role.";
      seen.add(email);
      if (error) invalid = true;
      return { ...row, error };
    });
    setInvites(checked);
    if (invalid) return;
    if (!accountId) {
      setAlert({ tone: "danger", title: "Couldn't invite yet", message: "Skip for now and invite teammates from Settings." });
      return;
    }

    setBusy(true);
    setAlert(null);
    const results = [...checked];
    // One at a time: each invite checks the plan's seat limit.
    for (const [index, row] of results.entries()) {
      if (row.sent || !row.email.trim()) continue;
      const email = row.email.trim().toLowerCase();
      try {
        await teamService.createTeamMember({ firstName: nameFromEmail(email), email, accounts: [{ accountId, roleId: row.roleId }] });
        results[index] = { ...row, sent: true, error: undefined };
      } catch (error) {
        const apiError = error as ApiError;
        results[index] = { ...row, error: networkOrServerAlert(apiError)?.title ?? apiError.message };
      }
      setInvites([...results]);
    }
    setBusy(false);
    if (results.every((row) => row.sent || !row.email.trim())) setStep(STEP.ready);
  };

  /** Leaves onboarding: refresh the user (onboarding: true) so the route guard lets them through. */
  const leave = async (to: string) => {
    let fresh: IUser | null = null;
    try {
      fresh = (await authService.getMe()).data?.doc as IUser;
    } catch {
      // Fall through with the local flag; the guard re-fetches on the next load anyway.
    }
    navigate(to, { replace: true });
    new AuthStoreManager().setUser(fresh ?? (user ? { ...user, onboarding: true } : null));
  };

  /** A PIN / ZIP that belongs to another state blocks; a lookup that can't run never does. */
  const continueFromCompany = async () => {
    setBusy(true);
    const pincode = await verifyPostalCode(draft.company);
    setBusy(false);
    if (pincode) {
      setCompanyErrors({ pincode });
      return focusFirstError({ pincode });
    }
    await goTo(STEP.goals);
  };

  const onContinue = () => {
    if (step === STEP.personal) {
      const errors = validatePersonal(draft.personal);
      setPersonalErrors(errors);
      if (hasErrors(errors)) return focusFirstError(errors);
      return void goTo(STEP.company);
    }
    if (step === STEP.company) {
      const errors = validateCompany(draft.company);
      setCompanyErrors(errors);
      if (hasErrors(errors)) return focusFirstError(errors);
      return void continueFromCompany();
    }
    if (step === STEP.goals) return void createWorkspace();
    if (step === STEP.channels) return setStep(STEP.team);
    if (step === STEP.team) return void sendInvites();
  };

  const onBack = () => {
    setAlert(null);
    if (step === STEP.team) setStep(STEP.channels);
    else if (step > STEP.personal && step <= STEP.goals) setStep((step - 1) as TStep);
  };

  if (step === STEP.ready) {
    return <WorkspaceReady workspaceName={workspaceName} loading={busy} onContinue={() => (setBusy(true), void leave("/dashboard"))} />;
  }

  const showBack = (step > STEP.personal && step <= STEP.goals) || step === STEP.team;
  const actions = (
    <>
      {showBack ? (
        <AuthOutlineButton className="w-[90px]" onClick={onBack} disabled={busy}>
          Back
        </AuthOutlineButton>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-2">
        {step === STEP.team && (
          <button
            type="button"
            onClick={() => setStep(STEP.ready)}
            disabled={busy}
            className="rounded-ky-sm px-2 text-xs leading-4 text-ky-primary-hover hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ky-ring disabled:opacity-60"
          >
            Skip for now
          </button>
        )}
        <AuthPrimaryButton
          type="submit"
          form="onboarding-step"
          className="w-auto min-w-[124px] px-4"
          loading={busy}
          loadingText={step === STEP.goals ? "Creating workspace…" : step === STEP.team ? "Sending…" : "Saving…"}
        >
          {step === STEP.team ? "Send invites" : "Continue"}
        </AuthPrimaryButton>
      </div>
    </>
  );

  return (
    <OnboardingLayout
      current={Math.min(step, STEP.channels)}
      actions={actions}
      account={{ name: [draft.personal.firstName, draft.personal.lastName].join(" ").trim(), email: user?.email }}
      preview={<OnboardingPreview draft={draft} step={step} email={user?.email} invites={invites.filter((row) => row.email.trim()).length} />}
      logout={
        <AuthOutlineButton className="h-9 w-full shrink-0 gap-2 whitespace-nowrap px-3 lg:justify-start" onClick={() => void logout()} disabled={loggingOut || busy} aria-busy={loggingOut || undefined}>
          <LogOut className="size-4" aria-hidden />
          {loggingOut ? "Saving…" : "Log out"}
        </AuthOutlineButton>
      }
    >
      <form
        id="onboarding-step"
        noValidate
        ref={mainRef}
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) onContinue();
        }}
        className="flex flex-col gap-[22px] [&_h1]:outline-none"
      >
        <AuthAlertSlot
          alert={alert}
          action={
            logoutBlocked ? (
              <AuthLinkButton className="w-fit text-left" onClick={() => void logout(true)}>
                Log out anyway
              </AuthLinkButton>
            ) : undefined
          }
        />
        {!ready && (
          <div role="status" className="flex flex-col items-center gap-3 py-24 text-sm text-ky-text-secondary">
            <KyraLoader />
            Loading your saved progress…
          </div>
        )}
        {ready && step === STEP.personal && <PersonalStep value={draft.personal} errors={personalErrors} onChange={patchPersonal} disabled={busy} defaultCountry={detected.country} />}
        {ready && step === STEP.company && <CompanyStep value={draft.company} errors={companyErrors} onChange={patchCompany} disabled={busy} />}
        {ready && step === STEP.goals && <GoalsStep value={draft.goals} onChange={(goals) => setDraft((d) => ({ ...d, goals }))} disabled={busy} />}
        {step === STEP.channels && (
          <ChannelsStep
            skipped={skipped}
            connecting={connecting}
            onToggleSkip={(id) => setSkipped((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))}
            onConnect={(channel) => {
              setConnecting(channel.id);
              void leave(channel.path);
            }}
          />
        )}
        {step === STEP.team && (
          <TeamStep workspaceName={workspaceName} rows={invites} roles={roles} rolesError={rolesError} onChange={setInvites} disabled={busy} />
        )}
      </form>
    </OnboardingLayout>
  );
}

export default OnboardingPage;
