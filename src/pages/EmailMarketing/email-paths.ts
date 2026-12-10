import { ACCOUNT_PATHS } from "@/constants/routes/account.path";

/** Every Email marketing screen, for links. */
export function emailPaths(accountId: string) {
  const base = `${ACCOUNT_PATHS.byId(accountId)}/email-marketing`;
  return {
    overview: base,
    campaigns: `${base}/campaigns`,
    createCampaign: `${base}/campaigns/create`,
    editCampaign: (id: string) => `${base}/campaigns/create?draft=${id}`,
    campaign: (id: string) => `${base}/campaigns/${id}`,
    groups: `${base}/groups`,
    group: (id: string) => `${base}/groups/${id}`,
    templates: `${base}/templates`,
    automations: `${base}/automations`,
    automation: (id: string) => `${base}/automations/${id}`,
    newAutomation: `${base}/automations/new`,
    deliverability: `${base}/deliverability`,
    suppression: `${base}/suppression`,
    signatures: `${base}/signatures`,
  };
}
