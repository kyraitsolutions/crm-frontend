import { ArrowLeft, RotateCw, SearchX, WifiOff } from "lucide-react";
import { Link } from "react-router-dom";

import { useAuthStore } from "@/stores";
import { LEADS_PATHS } from "@/constants/routes/leads.path";

interface LeadNotFoundProps {
  /** "missing": the lead doesn't exist (or was deleted); "error": it couldn't be loaded. */
  reason?: "missing" | "error";
  onRetry?: () => void;
}

const LeadNotFound = ({ reason = "missing", onRetry }: LeadNotFoundProps) => {
  const accountId = useAuthStore((state) => state.accountId);
  const failed = reason === "error";
  const Icon = failed ? WifiOff : SearchX;

  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center px-6">
      <div className="flex max-w-sm flex-col items-center text-center">
        <span
          className={
            failed
              ? "grid size-12 place-items-center rounded-full bg-[var(--ky-danger-bg)] text-[var(--ky-danger)]"
              : "grid size-12 place-items-center rounded-full bg-[var(--ky-primary-subtle)] text-[var(--ky-primary-text)]"
          }
        >
          <Icon className="size-5" />
        </span>
        <h1 className="mt-4 text-lg font-semibold text-[var(--ky-text)]">
          {failed ? "Couldn't load this lead" : "Lead not found"}
        </h1>
        <p className="mt-1 text-sm text-[var(--ky-text-secondary)]">
          {failed
            ? "Check your connection and try again."
            : "It may have been deleted, or it belongs to another workspace."}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {failed && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--ky-brand-solid)] px-3.5 text-sm font-medium text-[var(--ky-brand-on-solid)] outline-none hover:bg-[var(--ky-primary-hover)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
            >
              <RotateCw className="size-4" /> Try again
            </button>
          )}
          <Link
            to={LEADS_PATHS.getList(String(accountId))}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--ky-border)] px-3.5 text-sm font-medium text-[var(--ky-text)] outline-none hover:bg-[var(--ky-bg-surface-sunken)] focus-visible:ring-2 focus-visible:ring-[var(--ky-ring)]"
          >
            <ArrowLeft className="size-4" /> Back to leads
          </Link>
        </div>
      </div>
    </div>
  );
};

export default LeadNotFound;
