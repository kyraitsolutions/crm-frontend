import { lazy } from "react";
import { CHATBOT_PATHS, CHATBOT_ROUTES } from "@/constants/routes";
import { PERMISSIONS } from "@/rbac";
import { RequirePermission } from "@/routes/route-access/RequirePermission";
import { type RouteObject } from "react-router-dom";

const ChatbotFlowEditor = lazy(() => import("@/components/chatFlowEditior/ChatbotFlowEditor"));
const ChatBotNew = lazy(() => import("@/pages/Chatbots/ChatbotBuilderPage"));
const ChatBotPage = lazy(() => import("@/pages/Chatbots/ChatbotsPage"));

export const chatBotRoutes: RouteObject[] = [
  {
    path: CHATBOT_PATHS.ROOT,
    children: [
      {
        element: (
          <RequirePermission permission={PERMISSIONS.CHATBOTS.VIEW}>
            <ChatBotPage />
          </RequirePermission>
        ),
        index: true,
      },
      {
        element: (
          <RequirePermission permission={PERMISSIONS.CHATBOTS.CREATE}>
            <ChatBotNew />
          </RequirePermission>
        ),
        path: CHATBOT_ROUTES.CREATE,
      },
      {
        element: (
          <RequirePermission
            permission={PERMISSIONS.CHATBOTS.VIEW}
          >
            <ChatBotNew />
          </RequirePermission>
        ),
        path: CHATBOT_ROUTES.BUILDER,
      },
      {
        element: (
          <RequirePermission
            permission={[
              PERMISSIONS.CHATBOTS.VIEW,
              PERMISSIONS.CHATBOTS.CREATE,
            ]}
          >
            <ChatbotFlowEditor />
          </RequirePermission>
        ),
        path: CHATBOT_ROUTES.FLOW,
      },
    ],
  },
];
