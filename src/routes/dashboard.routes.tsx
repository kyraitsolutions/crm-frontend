import { lazy } from "react";
import { ACCOUNT_ROUTES, ROUTES } from "@/constants/routes";
import { type RouteObject } from "react-router-dom";

const DashboardLayout = lazy(() => import("@/layouts/dashboard.laytout").then((m) => ({ default: m.DashboardLayout })));
const DashboardHomePage = lazy(() => import("@/pages/Dashboard/DashboardHomePage"));
const DashboardHome = lazy(() => import("@/pages/Dashboard/home/DashboardHome"));
const SubscriptionPage = lazy(() => import("@/pages/subscription.page").then((m) => ({ default: m.SubscriptionPage })));

export const dashboardRoutes: RouteObject[] = [
  {
    path: `${ROUTES.DASHBOARD}`,
    element: <DashboardLayout />,
    children: [
      {
        index: true,
        element: <DashboardHomePage />,
      },
      {
        path: ACCOUNT_ROUTES.ACCOUNT,
        element: <DashboardHome />,
      },
      {
        path: "subscription",
        element: <SubscriptionPage />,
      },
    ],
  },
];
