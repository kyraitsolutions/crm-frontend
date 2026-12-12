import { ACCOUNT_PATHS } from "./account.path";
import { withAccount } from "./helper";

export const WHATSAPP_MARKETING_ROUTES = {
  ROOT: "broadcast/whatsapp",
};

export const WHATSAPP_MARKETING_PATHS = {
  ROOT: withAccount(`/${WHATSAPP_MARKETING_ROUTES.ROOT}`),
  base: (accountId: string) =>
    `${ACCOUNT_PATHS.byId(accountId)}/${WHATSAPP_MARKETING_ROUTES.ROOT}`,
  campaigns: (accountId: string) =>
    `${ACCOUNT_PATHS.byId(accountId)}/${WHATSAPP_MARKETING_ROUTES.ROOT}/campaigns`,
  createCampaign: (accountId: string) =>
    `${ACCOUNT_PATHS.byId(accountId)}/${WHATSAPP_MARKETING_ROUTES.ROOT}/campaigns/create`,
  /** Edit a draft (also where a "Retarget" follow-up opens). */
  editCampaign: (accountId: string, campaignId: string) =>
    `${ACCOUNT_PATHS.byId(accountId)}/${WHATSAPP_MARKETING_ROUTES.ROOT}/campaigns/create?draft=${encodeURIComponent(campaignId)}`,
  /** New campaign that starts with this template. */
  campaignWithTemplate: (accountId: string, templateId: string) =>
    `${ACCOUNT_PATHS.byId(accountId)}/${WHATSAPP_MARKETING_ROUTES.ROOT}/campaigns/create?template=${encodeURIComponent(templateId)}`,
  /** WhatsApp templates (create / approve marketing templates). */
  templates: (accountId: string) => `${ACCOUNT_PATHS.byId(accountId)}/broadcast/templates`,
  campaign: (accountId: string, campaignId: string) =>
    `${ACCOUNT_PATHS.byId(accountId)}/${WHATSAPP_MARKETING_ROUTES.ROOT}/campaigns/${campaignId}`,
};
