import { lazy } from "react";
import { Navigate, type RouteObject } from "react-router-dom";

import { EMAIL_MARKETING_PATHS } from "@/constants/routes/email-marketing.path";
import { PERMISSIONS } from "@/rbac";

import { RequirePermission } from "./route-access/RequirePermission";

const EmailMarketingLayout = lazy(() => import("@/layouts/emailMarketing.layout").then((m) => ({ default: m.EmailMarketingLayout })));
const EmailMarketing = lazy(() => import("@/pages/EmailMarketing"));
const AutomationBuilderPage = lazy(() => import("@/pages/EmailMarketing/automation-builder.page"));
const Automations = lazy(() => import("@/pages/EmailMarketing/automations.page"));
const Campaign = lazy(() => import("@/pages/EmailMarketing/campaign.page"));
const CampaignDetailPage = lazy(() => import("@/pages/EmailMarketing/CampaignDetail.page"));
const CreateCampaignPage = lazy(() => import("@/pages/EmailMarketing/CreateCampaign.page"));
const DeliverabilityPage = lazy(() => import("@/pages/EmailMarketing/deliverability.page"));
const EmailGroupPage = lazy(() => import("@/pages/EmailMarketing/group-detail.page"));
const EmailGroupsPage = lazy(() => import("@/pages/EmailMarketing/groups.page"));
const SignaturesPage = lazy(() => import("@/pages/EmailMarketing/signatures.page"));
const SuppressionPage = lazy(() => import("@/pages/EmailMarketing/suppression.page"));
const TemplatesPage = lazy(() => import("@/pages/EmailMarketing/templates.page"));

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
