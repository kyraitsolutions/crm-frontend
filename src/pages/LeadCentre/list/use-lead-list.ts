import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { LIVE_CHAT_SOCKET_EVENTS } from "@/constants/socketEvent.constatn";
import type { ApiError } from "@/types";
import { useSocketEvent } from "@/websocket/socket.hook";

import { leadService, type TLeadSummary } from "../services/lead.service";
import { useLeadsStore } from "../store/lead.store";
import { paramsFromQuery, payloadFromQuery, queryFromParams, type TFollowUpFilter, type TLeadListQuery, type TLeadRow } from "./lead-list.model";

type TState = {
  rows: TLeadRow[];
  total: number;
  totalPages: number;
  statusCounts: Record<string, number>;
  /** Leads with a follow-up overdue / today / this week (every other filter applied). */
  followUpCounts: Partial<Record<TFollowUpFilter, number>>;
  /** Cards: totals with every filter except status and stage. */
  summary: TLeadSummary | null;
  loading: boolean;
  /** First load for this query (no rows to show yet). */
  initial: boolean;
  error: string | null;
};

/**
 * The Leads Centre list: the query lives in the URL, every change loads once, older answers
 * are ignored when a newer request is in flight, and a lead arriving live refreshes the page.
 */
export function useLeadList(accountId: string | null | undefined) {
  const [params, setParams] = useSearchParams();
  const query = useMemo(() => queryFromParams(params), [params]);
  const queryKey = params.toString();

  const [state, setState] = useState<TState>({ rows: [], total: 0, totalPages: 1, statusCounts: {}, followUpCounts: {}, summary: null, loading: true, initial: true, error: null });
  const requestId = useRef(0);
  const liveVersion = useLeadsStore((store) => store.liveVersion);

  /** Change the query. Any change other than the page goes back to page 1. */
  const setQuery = useCallback(
    (patch: Partial<TLeadListQuery>, options?: { replace?: boolean }) => {
      setParams(
        (current) => {
          const base = queryFromParams(current);
          const next = { ...base, ...patch };
          if (!("page" in patch)) next.page = 1;
          return paramsFromQuery(next);
        },
        { replace: options?.replace ?? false },
      );
    },
    [setParams],
  );

  const load = useCallback(
    async (silent = false) => {
      if (!accountId) return;
      const id = ++requestId.current;
      setState((previous) => ({ ...previous, loading: true, error: silent ? previous.error : null }));
      try {
        const response = await leadService.getLeads(String(accountId), { ...payloadFromQuery(query), withCounts: true });
        if (id !== requestId.current) return;
        const data = (response.data ?? {}) as unknown as {
          docs?: TLeadRow[];
          pagination?: { totalDocs?: number; totalPages?: number };
          counts?: { status?: Record<string, number>; followUp?: Partial<Record<TFollowUpFilter, number>> };
          summary?: TLeadSummary;
        };
        setState({
          rows: data.docs ?? [],
          total: data.pagination?.totalDocs ?? 0,
          totalPages: Math.max(1, data.pagination?.totalPages ?? 1),
          statusCounts: data.counts?.status ?? {},
          followUpCounts: data.counts?.followUp ?? {},
          summary: data.summary ?? null,
          loading: false,
          initial: false,
          error: null,
        });
      } catch (error) {
        if (id !== requestId.current) return;
        const message = (error as ApiError)?.message || "Could not load leads.";
        setState((previous) => ({ ...previous, loading: false, initial: false, error: message }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [accountId, queryKey],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // A lead arrived (socket or the Add lead page): refresh quietly.
  const seenLive = useRef(liveVersion);
  useEffect(() => {
    if (liveVersion === seenLive.current) return;
    seenLive.current = liveVersion;
    const timer = window.setTimeout(() => void load(true), 400);
    return () => window.clearTimeout(timer);
  }, [liveVersion, load]);

  // A follow-up was added, moved or done (here, in the inbox or by a teammate): refresh the
  // Next follow-up column and the Overdue / Today / This week counts, a little debounced.
  const followUpTimer = useRef<number | undefined>(undefined);
  useSocketEvent(
    LIVE_CHAT_SOCKET_EVENTS.FOLLOW_UPS.CHANGED,
    useCallback(() => {
      window.clearTimeout(followUpTimer.current);
      followUpTimer.current = window.setTimeout(() => void load(true), 600);
    }, [load]),
  );
  useEffect(() => () => window.clearTimeout(followUpTimer.current), []);

  // Past the last page (after filtering or deleting): go to the last one.
  useEffect(() => {
    if (!state.loading && !state.error && query.page > state.totalPages && state.total > 0) {
      setQuery({ page: state.totalPages }, { replace: true });
    }
  }, [state.loading, state.error, state.totalPages, state.total, query.page, setQuery]);

  /** Put changed rows in place without a reload (inline stage change, bulk update). */
  const patchRows = useCallback((ids: string[], patch: Partial<TLeadRow>) => {
    setState((previous) => ({ ...previous, rows: previous.rows.map((row) => (ids.includes(row.id) ? { ...row, ...patch } : row)) }));
  }, []);

  return { query, setQuery, ...state, reload: load, patchRows };
}
