import { Outlet } from "react-router-dom";

/** Email marketing pages scroll inside the app shell; sub-pages are in the side menu. */
const EmailMarketingLayout = () => (
  <div className="flex h-full min-h-0 flex-col">
    <div className="min-h-0 flex-1 overflow-y-auto">
      <Outlet />
    </div>
  </div>
);

export { EmailMarketingLayout };
