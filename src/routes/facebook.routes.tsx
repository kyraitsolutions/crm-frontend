import { lazy } from "react";
import { ROUTES } from "@/constants";
import { PERMISSIONS } from "@/rbac";
import { Outlet, type RouteObject } from "react-router-dom";
import { RequirePermission } from "./route-access/RequirePermission";

const FacebookLayout = lazy(() => import("@/layouts/facebook.layout").then((m) => ({ default: m.FacebookLayout })));
const Facebook = lazy(() => import("@/pages/Channels/facebook/pages/FacebookPage"));
const InsightsPage = lazy(() => import("@/pages/Channels/facebook/pages/InsightsPage"));
const LeadFormsPage = lazy(() => import("@/pages/Channels/facebook/pages/LeadFormsPage"));
const LeadsPage = lazy(() => import("@/pages/Channels/facebook/pages/LeadsPage"));
const MetaCallbackPage = lazy(() => import("@/pages/Channels/facebook/pages/MetaCallbackPage"));
const PostsPage = lazy(() => import("@/pages/Channels/facebook/pages/PostsPage"));
const FacebookConnectionPage = lazy(() => import("@/pages/Channels/facebook/settings/FacebookConnectionPage"));
const FacebookOverviewPage = lazy(() => import("@/pages/Channels/facebook/settings/FacebookOverviewPage"));
const AdsOverviewPage = lazy(() => import("@/pages/Channels/facebook/ads/AdsOverviewPage"));
const AdAccountPage = lazy(() => import("@/pages/Channels/facebook/ads/AdAccountPage"));
const CampaignsPage = lazy(() => import("@/pages/Channels/facebook/ads/CampaignsPage"));
const CampaignDetailPage = lazy(() => import("@/pages/Channels/facebook/ads/CampaignDetailPage"));
const BudgetAlertsPage = lazy(() => import("@/pages/Channels/facebook/ads/BudgetAlertsPage"));
const CreateAdPage = lazy(() => import("@/pages/Channels/facebook/ads/create/CreateAdPage"));
const MetaRouteGuard = lazy(() => import("@/pages/Channels/facebook/routes/MetaRouteGuard").then((m) => ({ default: m.MetaRouteGuard })));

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
                path: "callback",
                element: <MetaCallbackPage />,
              },
              {
                // Every Facebook page, the connect page included, sits in the docked Facebook menu.
                element: <FacebookLayout />,
                children: [
                  {
                    index: true,
                    element: <Facebook />,
                  },
                  {
                    path: "overview",
                    element: <FacebookOverviewPage />,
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
                    element: <FacebookConnectionPage />,
                  },
                  {
                    // Meta ads run from Kyra: its own permission (ads spend the client's money).
                    path: "ads",
                    element: (
                      <RequirePermission permission={PERMISSIONS.META_ADS.VIEW}>
                        <Outlet />
                      </RequirePermission>
                    ),
                    children: [
                      { index: true, element: <AdsOverviewPage /> },
                      { path: "campaigns", element: <CampaignsPage /> },
                      { path: "campaigns/:campaignId", element: <CampaignDetailPage /> },
                      { path: "account", element: <AdAccountPage /> },
                      { path: "alerts", element: <BudgetAlertsPage /> },
                      {
                        path: "create",
                        element: (
                          <RequirePermission permission={PERMISSIONS.META_ADS.CREATE}>
                            <CreateAdPage />
                          </RequirePermission>
                        ),
                      },
                    ],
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
