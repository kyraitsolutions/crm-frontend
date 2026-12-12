import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import { KyraButton, KyraFieldLabel, kyraInputClass } from "@/components/kyra";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { DIALOG } from "@/pages/EmailMarketing/ui/email-ui";

type GenerateFlowModalProps = {
  open: boolean;
  loading: boolean;
  flowName?: string;
  onClose: () => void;
  onGenerate: (value: { name: string; prompt: string }) => void;
};

const IDEAS = [
  "Greet visitors, ask what they need (pricing, demo, support), collect their email for a demo and hand support questions to a person.",
  "Ask for the order number, check it's 6 digits, then tell them the team will reply within a day.",
  "Welcome WhatsApp leads, ask their city and budget, tag them hot or warm, and offer to book a call.",
];

/** Describe a conversation; AI drafts the steps (nothing is saved until you save). */
const GenerateFlowModal = ({ open, loading, flowName = "", onClose, onGenerate }: GenerateFlowModalProps) => {
  const [name, setName] = useState("");
  const [prompt, setPrompt] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(flowName);
    setPrompt("");
  }, [open, flowName]);

  const submit = () => {
    if (prompt.trim().length < 10 || loading) return;
    onGenerate({ name: name.trim(), prompt: prompt.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !loading && onClose()}>
      <DialogContent className={cn(DIALOG, "sm:max-w-lg")}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-4 text-[var(--ky-primary-text)]" aria-hidden /> Draft a flow with AI
          </DialogTitle>
          <DialogDescription>Describe the conversation in a sentence or two. You can change every step before it goes live.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div>
            <KyraFieldLabel htmlFor="ai-flow-name" requirement="optional" label="Flow name" />
            <input id="ai-flow-name" placeholder="e.g. Lead capture" className={cn(kyraInputClass, "mt-1.5")} value={name} maxLength={120} disabled={loading} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <KyraFieldLabel htmlFor="ai-flow-prompt" requirement="required" label="What should it do?" />
            <textarea
              id="ai-flow-prompt"
              placeholder="Welcome the customer, ask how many leads they get each month, save it, and thank them."
              className={cn(kyraInputClass, "mt-1.5 h-auto min-h-28 resize-y py-2.5 leading-relaxed")}
              value={prompt}
              maxLength={2000}
              disabled={loading}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {IDEAS.map((idea, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={loading}
                  onClick={() => setPrompt(idea)}
                  className="rounded-full border border-[var(--ky-border)] px-2.5 py-1 text-xs text-[var(--ky-text-secondary)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] hover:text-[var(--ky-text)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
                >
                  {["Lead capture", "Order status", "WhatsApp qualifier"][i]}
                </button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <KyraButton type="button" variant="secondary" disabled={loading} onClick={onClose}>
              Cancel
            </KyraButton>
            <KyraButton type="submit" loading={loading} loadingText="Drafting…" disabled={prompt.trim().length < 10}>
              <Sparkles aria-hidden /> Draft flow
            </KyraButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default GenerateFlowModal;
