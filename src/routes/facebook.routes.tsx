import { lazy } from "react";
import { ROUTES } from "@/constants";
import { PERMISSIONS } from "@/rbac";
import type { RouteObject } from "react-router-dom";
import { RequirePermission } from "./route-access/RequirePermission";

const FacebookLayout = lazy(() => import("@/layouts/facebook.layout").then((m) => ({ default: m.FacebookLayout })));
const Facebook = lazy(() => import("@/pages/Channels/facebook/pages/FacebookPage"));
const InsightsPage = lazy(() => import("@/pages/Channels/facebook/pages/InsightsPage"));
const LeadFormsPage = lazy(() => import("@/pages/Channels/facebook/pages/LeadFormsPage"));
const LeadsPage = lazy(() => import("@/pages/Channels/facebook/pages/LeadsPage"));
const MetaCallbackPage = lazy(() => import("@/pages/Channels/facebook/pages/MetaCallbackPage"));
const PostsPage = lazy(() => import("@/pages/Channels/facebook/pages/PostsPage"));
const Setting = lazy(() => import("@/pages/Channels/facebook/pages/Setting"));
const MetaRouteGuard = lazy(() => import("@/pages/Channels/facebook/routes/MetaRouteGuard").then((m) => ({ default: m.MetaRouteGuard })));
const MetaWorkspace = lazy(() => import("@/pages/Channels/facebook/sections/MetaWorkspace"));

export const facebookRoutes: RouteObject[] = [
  {
    path: ROUTES.DASHBOARD,
    children: [
      {
        path: ROUTES.DASHBOARD,
        children: [
          {
            path: "settings/facebook",
            element: (
              <RequirePermission permission={PERMISSIONS.FACEBOOK.VIEW}>
                <MetaRouteGuard />
              </RequirePermission>
            ),
            children: [
              {
                index: true,
                element: <Facebook />,
              },
              {
                path: "callback",
                element: <MetaCallbackPage />,
              },
              {
                element: <FacebookLayout />,
                children: [
                  {
                    path: "overview",
                    element: <MetaWorkspace />,
                  },
                  {
                    path: "posts",
                    element: <PostsPage />,
                  },
                  {
                    path: "lead-forms",
                    element: <LeadFormsPage />,
                  },
                  {
                    path: "leads",
                    element: <LeadsPage />,
                  },
                  {
                    path: "insights",
                    element: <InsightsPage />,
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
    ],
  },
];
