import { lazy } from "react";
import { type RouteObject } from "react-router-dom";
import { LIVE_CHAT_PATHS } from "@/constants/routes/livechat.path";
import { PERMISSIONS } from "@/rbac";
import { RequirePermission } from "./route-access/RequirePermission";

const LiveChat = lazy(() => import("@/pages/LiveChat/livechat.page"));

export const liveChatRoutes: RouteObject[] = [
  {
    path: LIVE_CHAT_PATHS.ROOT,
    children: [
      {
        element: (
          <RequirePermission permission={PERMISSIONS.LIVE_CHAT.VIEW}>
            <LiveChat />
          </RequirePermission>
        ),
        index: true,
      },
    ],
  },
];
