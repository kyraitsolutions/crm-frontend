import { lazy, Suspense } from "react";
import { type RouteObject } from "react-router-dom";

import { LEAD_FORM_PATHS } from "@/constants";
import { PERMISSIONS } from "@/rbac";

import { RequirePermission } from "./route-access/RequirePermission";

const LeadFormsPage = lazy(() => import("@/pages/LeadForms/LeadFormsPage"));
const LeadFormBuilderPage = lazy(() => import("@/pages/LeadForms/LeadFormBuilderPage"));


const page = (permission: string, element: React.ReactNode) => (
  <RequirePermission permission={permission}>
    <Suspense fallback={null}>{element}</Suspense>
  </RequirePermission>
);

export const formRoutes: RouteObject[] = [
  {
    path: LEAD_FORM_PATHS.ROOT,
    children: [
      { index: true, element: page(PERMISSIONS.LEADS_FORMS.VIEW, <LeadFormsPage />) },
      { path: "create", element: page(PERMISSIONS.LEADS_FORMS.CREATE, <LeadFormBuilderPage />) },
      { path: ":formId/view", element: page(PERMISSIONS.LEADS_FORMS.VIEW, <LeadFormBuilderPage />) },
      { path: ":formId/update", element: page(PERMISSIONS.LEADS_FORMS.UPDATE, <LeadFormBuilderPage />) },
    ],
  },
];
