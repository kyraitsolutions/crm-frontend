import { useCallback, useEffect, useRef, useState } from "react";

import { dashboardHomeService, type DashboardHome, type DashboardPeriod } from "./dashboard-home.service";

type State =
  | { status: "loading"; data: DashboardHome | null }
  | { status: "ready"; data: DashboardHome }
  | { status: "error"; data: DashboardHome | null };

/**
 * Loads the dashboard for one account and range. A newer request always wins, and the
 * previous numbers stay on screen (dimmed) while a new range loads.
 */
export function useDashboardHome(accountId: string | null | undefined, period: DashboardPeriod) {
  const { range, from, to } = period;
  const [state, setState] = useState<State>({ status: "loading", data: null });
  const request = useRef(0);

  const load = useCallback(async () => {
    if (!accountId) return;
    const id = ++request.current;
    setState((prev) => ({ status: "loading", data: prev.data }));
    try {
      const data = await dashboardHomeService.load(accountId, { range, from, to });
      if (id === request.current) setState({ status: "ready", data });
    } catch {
      if (id === request.current) setState((prev) => ({ status: "error", data: prev.data }));
    }
  }, [accountId, range, from, to]);

  useEffect(() => {
    void load();
  }, [load]);

  // Data from another account must never show under this one.
  useEffect(() => {
    setState({ status: "loading", data: null });
  }, [accountId]);

  return { ...state, reload: load };
}
