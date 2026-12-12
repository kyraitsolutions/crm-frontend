import { lazy } from "react";
import type { RouteObject } from "react-router-dom";

const BuilderLayout = lazy(() => import("@/layouts/builder.layout").then((m) => ({ default: m.BuilderLayout })));
const BuilderPage = lazy(() => import("@/pages/builder.page").then((m) => ({ default: m.BuilderPage })));

export const builderRoutes: RouteObject[] = [
  {
    path: "/builder",
    element: <BuilderLayout />,
    children: [
      {
        element: <BuilderPage />,
        index: true,
      },
    ],
  },
];
