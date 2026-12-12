import { Loader2, Workflow } from "lucide-react";

/** Shown while a flow loads. */
const FlowEditorLoading = () => (
  <div className="grid h-[calc(100dvh_-_8rem_-_env(safe-area-inset-bottom))] sm:h-[calc(100dvh-4rem)] min-h-[420px] place-items-center bg-[var(--ky-bg-canvas)] px-6" role="status" aria-live="polite">
    <div className="text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]" aria-hidden>
        <Workflow className="size-6" />
      </span>
      <p className="mt-4 flex items-center justify-center gap-2 text-sm font-medium text-[var(--ky-text)]">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Opening the flow…
      </p>
    </div>
  </div>
);

export default FlowEditorLoading;
