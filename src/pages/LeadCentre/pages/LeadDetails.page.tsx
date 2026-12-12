import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";

import { leadService } from "@/pages/LeadCentre/services/lead.service";
import { useAuthStore } from "@/stores";
import { useTeamsStore } from "@/stores/team.store";
import {
  useConfigurationStore,
  type ConfigurationItem,
} from "@/pages/Settings/configuration/store/configuration.store";

import DataLoader from "@/components/Loader/data-loader";

import { useLeadsStore } from "../store/lead.store";
import type { ITeam } from "@/types/teams.type";
import type { ILead } from "../types/lead.type";

import LeadDetailView from "../components/detail/LeadDetailView";
import LeadNotFound from "../components/errors/LeadNotFound";

type LoadState = "loading" | "ready" | "missing" | "error";

const LeadDetailPage = () => {
  const { leadId } = useParams();

  const { accountId } = useAuthStore();
  const { getTeams } = useTeamsStore();
  const { getConfigurationByType } = useConfigurationStore();

  const { selectedLead, setSelectedLead } = useLeadsStore();

  const [state, setState] = useState<LoadState>("loading");
  const [leadStages, setLeadStages] = useState<ConfigurationItem[]>([]);
  const [users, setUsers] = useState<ITeam[]>([]);
  const request = useRef(0);

  const loadPageData = async () => {
    if (!leadId || !accountId) return;
    const id = ++request.current;

    // Never show the previous lead while the next one loads.
    setSelectedLead(null);
    setState("loading");

    try {
      const response = await leadService.getLead(String(accountId), leadId);
      if (id !== request.current) return;
      const lead = (response.data as { doc?: unknown } | undefined)?.doc ?? null;
      if (!lead) {
        setState("missing");
        return;
      }
      setSelectedLead(lead as ILead);
      setState("ready");
    } catch (error) {
      if (id !== request.current) return;
      const status = (error as { status?: number; statusCode?: number })?.status ?? (error as { statusCode?: number })?.statusCode;
      setState(status === 404 || status === 400 ? "missing" : "error");
      return;
    }

    // Stages and teammates only decorate the page: a failure here must not hide the lead.
    const [stages, teamUsers] = await Promise.allSettled([getConfigurationByType("lead-status"), getTeams()]);
    if (id !== request.current) return;
    setLeadStages(stages.status === "fulfilled" ? stages.value ?? [] : []);
    setUsers(teamUsers.status === "fulfilled" ? teamUsers.value ?? [] : []);
  };

  useEffect(() => {
    void loadPageData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadId, accountId]);

  if (state === "loading") return <DataLoader />;
  if (state === "missing" || state === "error" || !selectedLead) {
    return <LeadNotFound reason={state === "error" ? "error" : "missing"} onRetry={loadPageData} />;
  }

  return <LeadDetailView lead={selectedLead} leadStages={leadStages} users={users} />;
};

export default LeadDetailPage;
