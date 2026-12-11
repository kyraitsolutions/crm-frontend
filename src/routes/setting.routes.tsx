import { ROUTES } from "@/constants/routes";
import { PERMISSIONS } from "@/rbac";
import { lazy, Suspense, type ReactNode } from "react";
import { type RouteObject } from "react-router-dom";
import { RequirePermission } from "./route-access/RequirePermission";

const SettingLayout = lazy(() =>
  import("@/layouts/setting.layout").then((m) => ({
    default: m.SettingLayout,
  })),
);
const ChatBotPage = lazy(() =>
  import("@/pages/chat-bot.page").then((m) => ({ default: m.ChatBotPage })),
);
const Instagram = lazy(() => import("@/pages/Channels/instagram.page"));
const Telegram = lazy(() => import("@/pages/Channels/telegram.page"));
const ChatFlows = lazy(() => import("@/pages/ChatFlows/ChatFlows"));
const Recyclebin = lazy(
  () => import("@/pages/DataAdministration/recyclebin.page"),
);
const Storage = lazy(() => import("@/pages/DataAdministration/storage.page"));
const Integrations = lazy(() => import("@/pages/Integration/Integrations"));
const IntegrationDetail = lazy(
  () => import("@/pages/Integration/IntegrationDetail"),
);
const NotificationSettingPage = lazy(
  () => import("@/pages/Notification/NotificationSettingPage"),
);
const CompanyDetails = lazy(
  () => import("@/pages/Settings/company/CompanySettingsPage"),
);
const SettingsHome = lazy(() => import("@/pages/Settings/SettingsHome"));
const SubscriptionPage = lazy(() =>
  import("@/pages/subscription.page").then((m) => ({
    default: m.SubscriptionPage,
  })),
);
const Role = lazy(() => import("@/pages/UsersAndControl/role.page"));
const Teams = lazy(() => import("@/pages/UsersAndControl/teams2.page"));
const ChatbotFlowEditor = lazy(
  () => import("@/components/chatFlowEditior/ChatbotFlowEditor"),
);
const Webhook = lazy(() => import("@/pages/Developer/Webhook/Webhook"));
const MySubscriptionPage = lazy(
  () => import("@/pages/PlanAndSubscription/mysubscription.page"),
);
const ActivityLogsPage = lazy(
  () => import("@/pages/Settings/activityLogs/ActivityLogsPage"),
);
const AiAgentPage = lazy(() => import("@/pages/Settings/ai-agent/AiAgentPage"));
const ConfigurationPage = lazy(
  () => import("@/pages/Settings/configuration/ConfigurationPage"),
);
const ProfileSettingsPage = lazy(
  () => import("@/pages/Settings/profile/ProfileSettingsPage"),
);
const AppearanceSettingsPage = lazy(
  () => import("@/pages/Settings/appearance/AppearanceSettingsPage"),
);
const WorkspacesSettingsPage = lazy(
  () => import("@/pages/Settings/workspaces/WorkspacesSettingsPage"),
);

function Guard({
  permission,
  children,
  orgLevel,
}: {
  permission: string | string[];
  children: ReactNode;
  orgLevel?: boolean;
}) {
  return (
    <RequirePermission permission={permission} orgLevel={orgLevel}>
      {children}
    </RequirePermission>
  );
}

// Lazy: the time-zone list and the appearance previews load only when opened.
const page = (node: ReactNode) => (
  <Suspense
    fallback={<div className="h-64 animate-pulse rounded-lg bg-white" />}
  >
    {node}
  </Suspense>
);

export const settingRoutes: RouteObject[] = [
  {
    path: ROUTES.DASHBOARD,
    children: [
      {
        path: "settings",
        element: <SettingLayout />,
        children: [
          { index: true, element: <SettingsHome /> },

          { path: "profile", element: page(<ProfileSettingsPage />) },
          { path: "appearance", element: page(<AppearanceSettingsPage />) },
          {
            path: "company-details",
            element: (
              <Guard permission={PERMISSIONS.ORGANIZATION.VIEW}>
                <CompanyDetails />
              </Guard>
            ),
          },
          { path: "notifications", element: <NotificationSettingPage /> },

          {
            path: "users",
            element: (
              <Guard permission={PERMISSIONS.TEAMS.VIEW}>
                <Teams />
              </Guard>
            ),
          },
          {
            path: "roles",
            element: (
              <Guard permission={PERMISSIONS.ROLE.VIEW}>
                <Role />
              </Guard>
            ),
          },
          {
            path: "workspace",
            element: (
              <Guard permission={PERMISSIONS.ACCOUNTS.VIEW} orgLevel>
                {page(<WorkspacesSettingsPage />)}
              </Guard>
            ),
          },

          { path: "subscription", element: <SubscriptionPage /> },
          { path: "my-plan", element: <MySubscriptionPage /> },

          {
            path: "integrations",
            element: (
              <Guard permission={PERMISSIONS.INTEGRATIONS.VIEW}>
                <Integrations />
              </Guard>
            ),
          },
          {
            path: "integrations/:integrationKey",
            element: (
              <Guard permission={PERMISSIONS.INTEGRATIONS.VIEW}>
                <IntegrationDetail />
              </Guard>
            ),
          },

          {
            path: "instagram",
            element: (
              <Guard permission={PERMISSIONS.INSTAGRAM.VIEW}>
                <Instagram />
              </Guard>
            ),
          },
          {
            path: "telegram",
            element: (
              <Guard permission={PERMISSIONS.TELEGRAM.VIEW}>
                <Telegram />
              </Guard>
            ),
          },

          {
            path: "webhook",
            element: (
              <Guard permission={PERMISSIONS.WEBHOOKS.VIEW}>
                <Webhook />
              </Guard>
            ),
          },

          {
            path: "chatbot",
            element: (
              <Guard permission={PERMISSIONS.CHATBOTS.VIEW}>
                <ChatBotPage />
              </Guard>
            ),
          },
          {
            path: "chatflows",
            element: (
              <Guard permission={PERMISSIONS.CHATBOTS.VIEW}>
                <ChatFlows />
              </Guard>
            ),
          },
          {
            path: "ai-agent",
            element: (
              <Guard permission={PERMISSIONS.WHATSAPP.VIEW}>
                <AiAgentPage />
              </Guard>
            ),
          },
          {
            path: "chatflows/flow-builder",
            element: (
              <Guard
                permission={[
                  PERMISSIONS.CHATBOTS.VIEW,
                  PERMISSIONS.CHATBOTS.CREATE,
                ]}
              >
                <ChatbotFlowEditor />
              </Guard>
            ),
          },
          {
            path: "chatflows/:chatflowId/flow-builder",
            element: (
              <Guard
                permission={[
                  PERMISSIONS.CHATBOTS.VIEW,
                  PERMISSIONS.CHATBOTS.CREATE,
                ]}
              >
                <ChatbotFlowEditor />
              </Guard>
            ),
          },

          {
            path: "recyclebin",
            element: (
              <Guard permission={PERMISSIONS.RECYCLE_BIN.VIEW}>
                <Recyclebin />
              </Guard>
            ),
          },
          {
            path: "storage",
            element: (
              <Guard permission={PERMISSIONS.STORAGE.VIEW}>
                <Storage />
              </Guard>
            ),
          },

          // Lead statuses, conversation statuses, automations: /configuration/:section.
          // /configuration alone (and the old ?tab= links) redirects to a section.
          ...["configuration", "configuration/:section"].map((path) => ({
            path,
            element: (
              <Guard permission={PERMISSIONS.CONFIGURATION.VIEW}>
                <ConfigurationPage />
              </Guard>
            ),
          })),
          {
            path: "activity-logs",
            element: (
              <Guard permission={PERMISSIONS.ACTIVITY_LOGS.VIEW}>
                <ActivityLogsPage />
              </Guard>
            ),
          },
        ],
      },
    ],
  },
];
