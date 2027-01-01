import { AppLayout } from "@/layouts/app.layout";
import { RootLayout } from "@/layouts/root.layout";
import { AuthCallbackPage } from "@/pages/auth-callback.page";
import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";

// import { builderRoutes } from "./builder.routes";
import { dashboardRoutes } from "./dashboard.routes";
import { formRoutes } from "./form.routes";
import { careersRoutes } from "./careers.routes";
import { leadRoutes } from "./lead.route";
// import ProductPage from "@/pages/product.page";
// import About from "@/pages/about.page";

import { broadcastRoutes } from "./broadcast.routes";
import { emailMarketingRoutes } from "./email-marketing.routes";
import { contactRoutes } from "./contact.routes";
import { settingRoutes } from "./setting.routes";
import { PublicOnly } from "./route-access/PublicOnly";
import { ProtectedOnly } from "./route-access/ProtectedOnly";
import { liveChatRoutes } from "./livechat.routes";
import { chatBotRoutes } from "@/rbac/chat-bot.routes";
import { dealsRoutes } from "./deal.routes";
import { LoginPage } from "@/pages/Auth/Login/login.page";
import { Register } from "@/pages/Auth/Register/register.page";
import ForgotPasswordPage from "@/pages/Auth/ForgotPassword/forgotPassword.page";
import { ResetPasswordPage } from "@/pages/Auth/ResetPassword/reset-password.page";
// import { callRoutes } from "./call.routes";
import { whatsappRoutes } from "./whatspp.routes";
import { facebookRoutes } from "./facebook.routes";
import { googleRoutes } from "./google.routes";

const PublicLeadFormPage = lazy(() => import("@/pages/LeadForms/PublicLeadFormPage"));
const Teams = lazy(() => import("@/pages/UsersAndControl/teams2.page"));
// import { dealsRoutes } from "./deal.routes";

export const appRoutes = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      {
        element: <Navigate to="/dashboard" replace />,
        index: true,
      },

      // Auth PUBLIC ONLY (not logged in)
      {
        element: <PublicOnly />,
        children: [
          { path: "/login", element: <LoginPage /> },
          { path: "/register", element: <Register /> },
          { path: "/forgot-password", element: <ForgotPasswordPage /> },
        ],
      },

      // Reset link from the email: open even if someone is signed in on this browser.
      { path: "/reset-password", element: <ResetPasswordPage /> },
      // Team invitation link from the email (Figma N1 "03"): public, signed in or not.
      { path: "/invite", lazy: () => import("@/pages/Invitation/AcceptInvitationPage").then((m) => ({ Component: m.AcceptInvitationPage })) },
      // Terms & Privacy (Figma N1 "04"): public.
      { path: "/legal", lazy: () => import("@/pages/Legal/LegalPage").then((m) => ({ Component: () => <m.LegalPage /> })) },
      { path: "/terms", lazy: () => import("@/pages/Legal/LegalPage").then((m) => ({ Component: () => <m.LegalPage section="terms" /> })) },
      { path: "/privacy", lazy: () => import("@/pages/Legal/LegalPage").then((m) => ({ Component: () => <m.LegalPage section="privacy" /> })) },
      { path: "/privacy-policy", lazy: () => import("@/pages/Legal/LegalPage").then((m) => ({ Component: () => <m.LegalPage section="privacy" /> })) },

      //PROTECTED (logged in)
      {
        element: <ProtectedOnly />,
        children: [
          {
            element: <AppLayout />,
            children: [
              ...dashboardRoutes,
              // ...builderRoutes,
              ...liveChatRoutes,
              ...chatBotRoutes,
              ...leadRoutes,
              ...formRoutes,
              ...careersRoutes,
              ...broadcastRoutes,
              ...emailMarketingRoutes,
              ...contactRoutes,
              ...settingRoutes,
              ...dealsRoutes,
              // ...callRoutes,
              ...whatsappRoutes,
              ...facebookRoutes,
              ...googleRoutes,

              {
                path: "/dashboard/notifications",
                lazy: () => import("@/pages/Notification/NotificationsPage").then((m) => ({ Component: m.NotificationsPage })),
              },
              {
                path: "/teams",
                element: <Teams />,
              },
            ],
          },
          {
            path: "/on-boarding",
            // Lazy: keeps the country/state data (country-state-city) out of the main bundle.
            lazy: () => import("@/pages/Onboarding/onboarding.page").then((m) => ({ Component: m.OnboardingPage })),
          },
          // {
          //   path: "/*",
          //   element: ,
          // },
        ],
      },
      {
        path: "/auth/callback",
        element: <AuthCallbackPage />,
      },
      {
        // Public lead form (website embed / shared link): no sign-in.
        path: "/f/:formId",
        element: (
          <Suspense fallback={null}>
            <PublicLeadFormPage />
          </Suspense>
        ),
      },
    ],
  },
]);
