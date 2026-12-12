import { Check } from "lucide-react";

import { KyraLogo } from "@/components/kyra";
import { AuthHeading, AuthPrimaryButton } from "@/pages/Auth/components";

// Figma 06 · Workspace ready. "Take a quick tour" is left out: there is no product tour yet.

const CONFETTI = [
  { className: "left-[13px] top-[15px] -rotate-[28deg] bg-ky-primary" },
  { className: "left-[77px] top-3 rotate-[24deg] bg-ky-success" },
  { className: "left-[91px] top-[53px] -rotate-[25deg] bg-ky-info" },
  { className: "left-[13px] top-[65px] rotate-[28deg] bg-violet-600" },
  { className: "left-10 top-[7px] -rotate-[32deg] bg-ky-warning" },
  { className: "left-[68px] top-[68px] -rotate-[25deg] bg-ky-primary" },
];

export const WorkspaceReady = ({ workspaceName, onContinue, loading }: { workspaceName: string; onContinue: () => void; loading?: boolean }) => (
  <div className="flex min-h-dvh flex-col bg-ky-bg-canvas font-ky-body text-ky-text">
    <header className="flex h-16 shrink-0 items-center border-b border-ky-border bg-ky-bg-surface px-6 md:px-12">
      <KyraLogo tone="light" />
    </header>
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="flex w-full max-w-[466px] flex-col items-center gap-5 rounded-[20px] border border-ky-border bg-ky-bg-surface p-6 md:p-8">
        <div aria-hidden className="relative flex h-[88px] w-[108px] items-center justify-center rounded-[22px] bg-ky-primary-subtle">
          <Check className="size-[38px] text-ky-primary" strokeWidth={2.25} />
          {CONFETTI.map(({ className }, index) => (
            <span key={index} className={`absolute h-[9px] w-[5px] rounded-[2px] motion-safe:animate-pulse ${className}`} />
          ))}
        </div>
        <AuthHeading
          align="center"
          overline="Setup complete"
          title="Your workspace is ready 🎉"
          description={`You’re ready to get started with ${workspaceName || "Kyra"}.`}
        />
        <AuthPrimaryButton type="button" onClick={onContinue} loading={loading} loadingText="Opening dashboard…" autoFocus>
          Go to dashboard
        </AuthPrimaryButton>
      </div>
    </main>
  </div>
);
