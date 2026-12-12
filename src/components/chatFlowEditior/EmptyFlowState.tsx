import { ArrowLeft, Plus, Workflow } from "lucide-react";
import { Link } from "react-router-dom";

import { KyraButton } from "@/components/kyra";
import { CHATFLOW_PATHS } from "@/constants/routes/chat-flow.path";

/** The flow id doesn't exist in this workspace (deleted, or another company's). */
const EmptyFlowState = () => (
  <div className="grid h-[calc(100dvh_-_8rem_-_env(safe-area-inset-bottom))] sm:h-[calc(100dvh-4rem)] min-h-[420px] place-items-center bg-[var(--ky-bg-canvas)] px-6">
    <div className="w-full max-w-md rounded-2xl border border-[var(--ky-border)] bg-[var(--ky-bg-surface)] p-8 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-[var(--ky-bg-surface-sunken)] text-[var(--ky-text-secondary)]" aria-hidden>
        <Workflow className="size-6" />
      </span>
      <h1 className="mt-4 text-base font-semibold text-[var(--ky-text)]">Flow not found</h1>
      <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">It may have been deleted, or it belongs to another workspace.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <KyraButton asChild variant="secondary">
          <Link to={CHATFLOW_PATHS.list()}>
            <ArrowLeft aria-hidden /> Back to chatflows
          </Link>
        </KyraButton>
        <KyraButton asChild>
          <Link to={CHATFLOW_PATHS.create()}>
            <Plus aria-hidden /> New flow
          </Link>
        </KyraButton>
      </div>
    </div>
  </div>
);

export default EmptyFlowState;
