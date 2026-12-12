import { useCallback, useEffect, useRef, useState, type SetStateAction } from "react";

import { emptyDraft, type TOnboardingDraft } from "../utils/onboarding-draft";

// Steps 1–3 are kept in two places until the workspace exists:
// - sessionStorage (this tab), written on every change, so a refresh never loses typing;
// - the database (PUT /organization/onboarding/draft), on Continue and on log out, so setup
//   survives logging out or another device. On return the newer copy wins (`editedAt`).
const keyFor = (userId: string | number | undefined) => `kyra-onboarding:${userId ?? "anon"}`;

type TStored = { draft: TOnboardingDraft; editedAt: number };

/** A saved copy as it may arrive: older, partial, or from the server. */
type TLooseDraft = { step?: unknown; personal?: object; company?: object; goals?: unknown };

/** Any saved shape (tab or server, possibly older/partial) → a full draft. */
export const normalizeDraft = (saved: TLooseDraft | null | undefined, base = emptyDraft()): TOnboardingDraft => ({
  step: typeof saved?.step === "number" ? Math.min(Math.max(saved.step, 0), 2) : 0,
  personal: { ...base.personal, ...(stripUndefined(saved?.personal) as Partial<TOnboardingDraft["personal"]>) },
  company: { ...base.company, ...(stripUndefined(saved?.company) as Partial<TOnboardingDraft["company"]>) },
  goals: Array.isArray(saved?.goals) ? (saved.goals as TOnboardingDraft["goals"]) : [],
});

const stripUndefined = (value: object | undefined) =>
  Object.fromEntries(Object.entries(value ?? {}).filter(([, v]) => v !== undefined && v !== null));

const read = (key: string): TStored | null => {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<TStored> & TLooseDraft;
    // Older tabs stored the draft itself, without a timestamp.
    return saved.draft ? { draft: normalizeDraft(saved.draft), editedAt: saved.editedAt ?? 0 } : { draft: normalizeDraft(saved), editedAt: 0 };
  } catch {
    return null;
  }
};

export const useOnboardingDraft = (userId: string | number | undefined, initial: () => TOnboardingDraft) => {
  const key = keyFor(userId);
  const [stored] = useState(() => read(key));
  const [draft, setState] = useState<TOnboardingDraft>(() => stored?.draft ?? initial());
  /** Last change made in this tab (ms); 0 = nothing typed here yet. */
  const editedAt = useRef(stored?.editedAt ?? 0);

  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify({ draft, editedAt: editedAt.current } satisfies TStored));
    } catch {
      // Private mode / quota: the server copy still exists.
    }
  }, [key, draft]);

  /** A change made here (typing, step change). Unchanged objects don't count. */
  const setDraft = useCallback((next: SetStateAction<TOnboardingDraft>) => {
    setState((prev) => {
      const value = typeof next === "function" ? next(prev) : next;
      if (value !== prev) editedAt.current = Date.now();
      return value;
    });
  }, []);

  /** Replace with a copy saved elsewhere (server), keeping its timestamp. */
  const replaceDraft = useCallback((next: TOnboardingDraft, at: number) => {
    editedAt.current = at;
    setState(next);
  }, []);

  const clear = useCallback(() => sessionStorage.removeItem(key), [key]);

  return { draft, setDraft, replaceDraft, clear, editedAt };
};
