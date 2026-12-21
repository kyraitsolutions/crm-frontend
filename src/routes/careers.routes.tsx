import { lazy, Suspense } from "react";
import { type RouteObject } from "react-router-dom";

import { CAREERS_PATHS } from "@/constants";
import { PERMISSIONS } from "@/rbac";

import { RequirePermission } from "./route-access/RequirePermission";

// Careers (Company section). Each page also checks the workspace has careers switched on.
const CareersJobsPage = lazy(() => import("@/pages/Careers/CareersJobsPage"));
const CareersJobEditorPage = lazy(() => import("@/pages/Careers/CareersJobEditorPage"));
const CareersApplicationsPage = lazy(() => import("@/pages/Careers/CareersApplicationsPage"));
const CareersApplicationPage = lazy(() => import("@/pages/Careers/CareersApplicationPage"));
const CareersSettingsPage = lazy(() => import("@/pages/Careers/CareersSettingsPage"));

const page = (permission: string, element: React.ReactNode) => (
  <RequirePermission permission={permission}>
    <Suspense fallback={null}>{element}</Suspense>
  </RequirePermission>
);

export const careersRoutes: RouteObject[] = [
  {
    path: CAREERS_PATHS.ROOT,
    children: [
      { index: true, element: page(PERMISSIONS.CAREERS.VIEW, <CareersJobsPage />) },
      { path: "jobs/new", element: page(PERMISSIONS.CAREERS.EDIT, <CareersJobEditorPage />) },
      { path: "jobs/:jobId", element: page(PERMISSIONS.CAREERS.VIEW, <CareersJobEditorPage />) },
      { path: "applications", element: page(PERMISSIONS.CAREERS.VIEW, <CareersApplicationsPage />) },
      { path: "applications/:applicationId", element: page(PERMISSIONS.CAREERS.VIEW, <CareersApplicationPage />) },
      { path: "settings", element: page(PERMISSIONS.CAREERS.VIEW, <CareersSettingsPage />) },
    ],
  },
];
