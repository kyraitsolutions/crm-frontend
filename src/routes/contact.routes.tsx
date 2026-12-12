import { CONTACT_PATHS } from "@/constants/routes/contact.path";
import { PERMISSIONS } from "@/rbac";
import { lazy, type ReactNode } from "react";
import { type RouteObject } from "react-router-dom";
import { RequirePermission } from "./route-access/RequirePermission";

const Contacts = lazy(() => import("@/pages/contacts.page"));
const ContactDetailsPage = lazy(() => import("@/pages/Contact/pages/ContactDetailsPage"));
const ImportHistoryPage = lazy(() => import("@/pages/Contact/import/pages/ImportHistoryPage"));
const ImportJobPage = lazy(() => import("@/pages/Contact/import/pages/ImportJobPage"));
const ImportNewPage = lazy(() => import("@/pages/Contact/import/pages/ImportNewPage"));

function ImportRoute({ children }: { children: ReactNode }) {
  return (
    <RequirePermission permission={PERMISSIONS.CONTACTS.IMPORT}>
      <div data-testid="contact-import">{children}</div>
    </RequirePermission>
  );
}

export const contactRoutes: RouteObject[] = [
  {
    path: CONTACT_PATHS.ROOT,
    children: [
      {
        element: (
          <RequirePermission permission={PERMISSIONS.CONTACTS.VIEW}>
            <Contacts />
          </RequirePermission>
        ),
        index: true,
      },
      {
        path: ":contactId",
        element: (
          <RequirePermission permission={PERMISSIONS.CONTACTS.VIEW}>
            <ContactDetailsPage />
          </RequirePermission>
        ),
      },
      {
        path: "imports",
        element: (
          <ImportRoute>
            <ImportHistoryPage />
          </ImportRoute>
        ),
      },
      {
        path: "imports/new",
        element: (
          <ImportRoute>
            <ImportNewPage />
          </ImportRoute>
        ),
      },
      {
        path: "imports/:jobId",
        element: (
          <ImportRoute>
            <ImportJobPage />
          </ImportRoute>
        ),
      },
    ],
  },
];
