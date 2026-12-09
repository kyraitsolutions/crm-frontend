import { ACCOUNT_ROUTES, ROUTES } from "@/constants/routes";
import { DashboardLayout } from "@/layouts";
import DashboardHomePage from "@/pages/Dashboard/DashboardHomePage";
import DashboardHome from "@/pages/Dashboard/home/DashboardHome";
import { SubscriptionPage } from "@/pages/subscription.page";
import { type RouteObject } from "react-router-dom";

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
