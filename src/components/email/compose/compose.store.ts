import { create } from "zustand";

import type { TComposeAttachment } from "./compose.api";

// One compose window for the whole app (like Gmail): it floats bottom-right over any page,
// can be minimised to a bar or made full size, and keeps the draft while you move around.

export type TRecipient = { email: string; name?: string };
export type TUpload = TComposeAttachment & { id: string; progress: number; error?: string };

export type TComposeDraft = {
  to: TRecipient[];
  cc: TRecipient[];
  bcc: TRecipient[];
  subject: string;
  html: string;
  attachments: TUpload[];
  /** Signature added when sending: an id, null for none, or undefined for your default. */
  signatureId?: string | null;
};

export type TComposeContext = {
  /** Shown in the title bar, e.g. "Email to Ananya Rao". */
  title?: string;
  leadId?: string | null;
  contactId?: string | null;
  to?: TRecipient[];
  subject?: string;
};

type TState = {
  open: boolean;
  mode: "normal" | "minimized" | "maximized";
  context: TComposeContext;
  draft: TComposeDraft;
  /** Bumps on every open so the window re-reads the saved draft. */
  session: number;
  openCompose: (context?: TComposeContext) => void;
  close: () => void;
  setMode: (mode: TState["mode"]) => void;
  setDraft: (patch: Partial<TComposeDraft>) => void;
  restore: (draft: TComposeDraft, context: TComposeContext) => void;
};

export const emptyDraft = (): TComposeDraft => ({ to: [], cc: [], bcc: [], subject: "", html: "", attachments: [] });

export const useEmailCompose = create<TState>((set) => ({
  open: false,
  mode: "normal",
  context: {},
  draft: emptyDraft(),
  session: 0,
  openCompose: (context = {}) =>
    set((s) => ({
      open: true,
      mode: "normal",
      context,
      draft: { ...emptyDraft(), to: context.to ?? [], subject: context.subject ?? "" },
      session: s.session + 1,
    })),
  close: () => set({ open: false, mode: "normal" }),
  setMode: (mode) => set({ mode }),
  setDraft: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
  restore: (draft, context) => set((s) => ({ open: true, mode: "normal", draft, context, session: s.session + 1 })),
}));

/** Draft saved on this device per workspace + lead/contact (attachments that finished uploading too). */
export const draftKey = (accountId: string | null | undefined, context: TComposeContext) =>
  `kyra-email-draft:${accountId ?? "none"}:${context.leadId ?? context.contactId ?? "new"}`;

export const isDraftEmpty = (d: TComposeDraft) =>
  !d.subject.trim() && !d.html.replace(/<[^>]*>/g, "").trim() && d.attachments.length === 0 && d.cc.length === 0 && d.bcc.length === 0;
