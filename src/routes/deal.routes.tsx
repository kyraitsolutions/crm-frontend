import { lazy } from "react";
import { DEALS_PATHS } from "@/constants/routes/deal.path.js";
import { type RouteObject } from "react-router-dom";

const Deals = lazy(() => import("@/pages/Deals/deals.page").then((m) => ({ default: m.Deals })));
export const dealsRoutes: RouteObject[] = [
    {
        path: DEALS_PATHS.ROOT,
        // element: <FormLayout />,
        children: [
            {
                element: <Deals />,
                index: true,
            },
            // {
            //     element: <LeadFormNew />,
            //     path: "create",
            // },
        ],
    },
];
