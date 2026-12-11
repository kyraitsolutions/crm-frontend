import { lazy } from "react";
import { BROADCAST_PATHS } from "@/constants/routes/broadcast.path";
import { PERMISSIONS } from "@/rbac";
import { type RouteObject } from "react-router-dom";
import { RequirePermission } from "./route-access/RequirePermission";

const WhatsappMarketingLayout = lazy(() => import("@/layouts/whatsappMarketing.layout").then((m) => ({ default: m.WhatsappMarketingLayout })));
const TemplateLayout = lazy(() => import("@/layouts/templates.layout").then((m) => ({ default: m.TemplateLayout })));
const WhatsappMarketing = lazy(() => import("@/pages/WhatsappMarketing"));
const WhatsAppCampaignsPage = lazy(() => import("@/pages/WhatsappMarketing/campaigns.page"));
const CreateWhatsAppCampaignPage = lazy(() => import("@/pages/WhatsappMarketing/CreateCampaign.page"));
const WhatsAppCampaignDetailPage = lazy(() => import("@/pages/WhatsappMarketing/CampaignDetail.page"));
const Templates = lazy(() => import("@/pages/MessageTemplates"));

export const broadcastRoutes: RouteObject[] = [
  {
    path: BROADCAST_PATHS.ROOT,
    children: [
      {
        path: "whatsapp",
        element: (
          <RequirePermission permission={PERMISSIONS.WHATSAPP_MARKETING.VIEW}>
            <WhatsappMarketingLayout />
          </RequirePermission>
        ),
        children: [
          { index: true, element: <WhatsappMarketing /> },
          { path: "campaigns", element: <WhatsAppCampaignsPage /> },
          {
            path: "campaigns/create",
            element: (
              <RequirePermission
                permission={PERMISSIONS.WHATSAPP_MARKETING.CREATE}
              >
                <CreateWhatsAppCampaignPage />
              </RequirePermission>
            ),
          },
          {
            path: "campaigns/:campaignId",
            element: <WhatsAppCampaignDetailPage />,
          },
        ],
      },
      {
        path: "templates",
        element: (
          <RequirePermission permission={PERMISSIONS.WHATSAPP.VIEW}>
            <TemplateLayout />
          </RequirePermission>
        ),
        children: [
          { index: true, element: <Templates /> },
          { path: "mytemplates", element: <Templates /> },
        ],
      },
    ],
  },
];
