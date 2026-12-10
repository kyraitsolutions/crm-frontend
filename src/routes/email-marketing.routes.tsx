import { Navigate, type RouteObject } from "react-router-dom";

import { EMAIL_MARKETING_PATHS } from "@/constants/routes/email-marketing.path";
import { EmailMarketingLayout } from "@/layouts/emailMarketing.layout";
import EmailMarketing from "@/pages/EmailMarketing";
import AutomationBuilderPage from "@/pages/EmailMarketing/automation-builder.page";
import Automations from "@/pages/EmailMarketing/automations.page";
import Campaign from "@/pages/EmailMarketing/campaign.page";
import CampaignDetailPage from "@/pages/EmailMarketing/CampaignDetail.page";
import CreateCampaignPage from "@/pages/EmailMarketing/CreateCampaign.page";
import DeliverabilityPage from "@/pages/EmailMarketing/deliverability.page";
import EmailGroupPage from "@/pages/EmailMarketing/group-detail.page";
import EmailGroupsPage from "@/pages/EmailMarketing/groups.page";
import SignaturesPage from "@/pages/EmailMarketing/signatures.page";
import SuppressionPage from "@/pages/EmailMarketing/suppression.page";
import TemplatesPage from "@/pages/EmailMarketing/templates.page";
import { PERMISSIONS } from "@/rbac";

import { RequirePermission } from "./route-access/RequirePermission";

const create = (el: React.ReactNode) => <RequirePermission permission={PERMISSIONS.EMAIL_MARKETING.CREATE}>{el}</RequirePermission>;

export const emailMarketingRoutes: RouteObject[] = [
  {
    path: EMAIL_MARKETING_PATHS.ROOT,
    element: (
      <RequirePermission permission={PERMISSIONS.EMAIL_MARKETING.VIEW}>
        <EmailMarketingLayout />
      </RequirePermission>
    ),
    children: [
      { index: true, element: <EmailMarketing /> },
      { path: "campaigns", element: <Campaign /> },
      { path: "campaigns/create", element: create(<CreateCampaignPage />) },
      { path: "campaigns/:campaignId", element: <CampaignDetailPage /> },
      { path: "groups", element: <EmailGroupsPage /> },
      { path: "groups/:groupId", element: <EmailGroupPage /> },
      { path: "templates", element: <TemplatesPage /> },
      { path: "automations", element: <Automations /> },
      { path: "automations/new", element: create(<AutomationBuilderPage />) },
      { path: "automations/:automationId", element: <AutomationBuilderPage /> },
      { path: "deliverability", element: <DeliverabilityPage /> },
      { path: "suppression", element: <SuppressionPage /> },
      // Audiences became Groups.
      { path: "audiences", element: <Navigate to="../groups" replace /> },
    ],
  },
  {
    // Signatures belong to whoever writes emails (leads, contacts), not only email marketers.
    path: `${EMAIL_MARKETING_PATHS.ROOT}/signatures`,
    element: <EmailMarketingLayout />,
    children: [{ index: true, element: <SignaturesPage /> }],
  },
];
