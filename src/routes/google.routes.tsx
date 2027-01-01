import { lazy } from "react";
import type { RouteObject } from "react-router-dom";

import { ROUTES } from "@/constants";
import { PERMISSIONS } from "@/rbac";

import { RequirePermission } from "./route-access/RequirePermission";

const GoogleLayout = lazy(() => import("@/layouts/google.layout").then((m) => ({ default: m.GoogleLayout })));
const GoogleConnectionPage = lazy(() => import("@/pages/Channels/google/GoogleConnectionPage"));
const GoogleLeadFormsPage = lazy(() => import("@/pages/Channels/google/GoogleLeadFormsPage"));
const GoogleCallbackPage = lazy(() => import("@/pages/Channels/google/GoogleCallbackPage"));

// Channels › Google (/dashboard/settings/google/*).
export const googleRoutes: RouteObject[] = [
  {
    path: ROUTES.DASHBOARD,
    children: [
      {
        path: "settings/google",
        children: [
          // The sign-in pop-up lands here; it only posts the result to the opener and closes.
          { path: "callback", element: <GoogleCallbackPage /> },
          {
            element: (
              <RequirePermission permission={PERMISSIONS.GOOGLE.VIEW}>
                <GoogleLayout />
              </RequirePermission>
            ),
            children: [
              { index: true, element: <GoogleConnectionPage /> },
              { path: "lead-forms", element: <GoogleLeadFormsPage /> },
            ],
          },
        ],
      },
    ],
  },
];
