import { lazy } from "react";
import { ROUTES } from "@/constants";
// import AiSalesAgentSetting from "@/pages/Channels/whatsapp/pages/AiSalesAgentSetting";
import { PERMISSIONS } from "@/rbac";
import type { RouteObject } from "react-router-dom";
import { RequirePermission } from "./route-access/RequirePermission";

const WhatsappLayout = lazy(() => import("@/layouts/whatsapp.layout").then((m) => ({ default: m.WhatsappLayout })));
const CreateMessage = lazy(() => import("@/pages/Channels/whatsapp/components/canned/CreateMessage"));
const TemplateBuilder = lazy(() => import("@/pages/Channels/whatsapp/components/template-builder/TemplateBuilder").then((m) => ({ default: m.TemplateBuilder })));
const CannedMessage = lazy(() => import("@/pages/Channels/whatsapp/pages/CannedMessage"));
const LiveChatSetting = lazy(() => import("@/pages/Channels/whatsapp/pages/LiveChatSetting"));
const OptinPage = lazy(() => import("@/pages/Channels/whatsapp/pages/OptinPage"));
const Setting = lazy(() => import("@/pages/Channels/whatsapp/pages/Setting"));
const TemplatesPage = lazy(() => import("@/pages/Channels/whatsapp/pages/TemplatesPage"));
const Whatsapp = lazy(() => import("@/pages/Channels/whatsapp/pages/WhatsAppPage").then((m) => ({ default: m.Whatsapp })));
const WhatsappRouteGuard = lazy(() => import("@/pages/Channels/whatsapp/routes/WhatsappRouteGuard").then((m) => ({ default: m.WhatsappRouteGuard })));
const WhatsAppOverviewPage = lazy(() => import("@/pages/Channels/whatsapp/settings/WhatsAppOverviewPage"));
const WhatsAppCreditsPage = lazy(() => import("@/pages/Channels/whatsapp/settings/WhatsAppCreditsPage"));

export const whatsappRoutes: RouteObject[] = [
  {
    // path: WHATSAPP_PATHS.ROOT,
    path: ROUTES.DASHBOARD,

    children: [
      {
        path: ROUTES.DASHBOARD,
        children: [
          {
            path: "settings/whatsapp",
            element: (
              <RequirePermission permission={PERMISSIONS.WHATSAPP.VIEW}>
                <WhatsappRouteGuard />
              </RequirePermission>
            ),
            children: [
              {
                element: <WhatsappLayout />,
                children: [
                  {
                    // Connect page: the "Not connected" state of Number & connection, inside the
                    // docked WhatsApp menu like every other WhatsApp settings page (Figma N7).
                    index: true,
                    element: <Whatsapp />,
                  },
                  {
                    path: "overview",
                    element: <WhatsAppOverviewPage />,
                  },
                  {
                    // Meta's per-message spend and the balance left (Credits & spend).
                    path: "credits",
                    element: <WhatsAppCreditsPage />,
                  },
                  {
                    path: "template-messages",
                    element: <TemplatesPage />,
                  },
                  {
                    path: "template-messages/create",
                    element: <TemplateBuilder />,
                  },
                  {
                    path: "optin",
                    element: <OptinPage />,
                  },
                  {
                    path: "chat-setting",
                    element: <LiveChatSetting />,
                  },
                  // The AI agent lives in Settings › AI Agent (Automation), not here.
                  // {
                  //   path: "ai-agent",
                  //   element: <AiSalesAgentSetting />,
                  // },
                  {
                    path: "canned-messages",
                    element: <CannedMessage />,
                  },
                  {
                    path: "canned-messages/create",
                    element: <CreateMessage />,
                  },
                  {
                    path: "canned-messages/:messageId/edit",
                    element: <CreateMessage />,
                  },
                  {
                    path: "call-settings",
                    element: <TemplatesPage />,
                  },
                  {
                    path: "setting",
                    element: <Setting />,
                  },
                ],
              },
            ],
          },
        ],
      },
      // {
      //   path: "settings/whatsapp",
      //   // element: <WhatsappLayout />,
      //   children: [
      //     {
      //       element: <Whatsapp />,
      //       index: true,
      //     },
      //     // {
      //     //   element: <WhatsAppOverviewPage />,
      //     //   path: "overview",
      //     // },
      //     {
      //       element: <TemplatesPage />,
      //       path: "template-messages",
      //     },
      //     {
      //       element: <TemplateBuilder />,
      //       path: "template-messages/create",
      //     },
      //     {
      //       element: <OptinPage />,
      //       path: "optin",
      //     },
      //     {
      //       element: <LiveChatSetting />,
      //       path: "chat-setting",
      //     },
      //     {
      //       element: <CannedMessage />,
      //       path: "canned-messages",
      //     },
      //     {
      //       element: <CreateMessage />,
      //       path: "canned-messages/create",
      //     },
      //     {
      //       element: <TemplatesPage />,
      //       path: "call-settings",
      //     },
      //     {
      //       element: <Setting />,
      //       path: "setting",
      //     },
      //   ],
      // },
    ],
  },
];
