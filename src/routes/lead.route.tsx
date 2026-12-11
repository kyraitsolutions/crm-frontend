import { lazy } from "react";
import { LEADS_PATHS } from "@/constants/routes/leads.path";
import { type RouteObject } from "react-router-dom";
import { RequirePermission } from "./route-access/RequirePermission";
import { PERMISSIONS } from "@/rbac";

const LeadCenter = lazy(() => import("@/pages/LeadCentre/list/LeadsCentrePage"));
const ImportLeadStep = lazy(() => import("@/pages/LeadCentre/components/import/ImportLeadStep"));
const AddLead = lazy(() => import("@/pages/LeadCentre/pages/AddLead.page"));
const LeadDetail = lazy(() => import("@/pages/LeadCentre/pages/LeadDetails.page"));
const LeadLayout = lazy(() => import("@/layouts/lead.layout").then((m) => ({ default: m.LeadLayout })));


// import LeadsCentre from "@/pages/leads-center.page";
export const leadRoutes: RouteObject[] = [
  {
    path: LEADS_PATHS.ROOT,
    element: <LeadLayout />,
    children: [
      {
        element: (
          <RequirePermission permission={PERMISSIONS.LEADS.VIEW}>
            <LeadCenter />
            {/* <LeadsCentre /> */}
          </RequirePermission>
        ),
        index: true,
      },
      {
        element: (
          <RequirePermission permission={PERMISSIONS.LEADS.CREATE}>
            <AddLead />
          </RequirePermission>
        ),
        path: "create",
      },
      {
        element: (
          <RequirePermission permission={PERMISSIONS.LEADS.CREATE}>
            <ImportLeadStep />
          </RequirePermission>
        ),
        path: "import",
      },
      {
        element: (
          <RequirePermission permission={PERMISSIONS.LEADS.VIEW}>
            <LeadDetail />
          </RequirePermission>
        ),
        path: ":leadId/lead-details",
      },
      // {
      //     element: <LeadFormNew />,
      //     path: "create",
      // },
    ],
  },
];
