import { Outlet } from "react-router-dom";

/** WhatsApp marketing pages scroll inside the app shell; Overview / Campaigns / Templates are in the side menu. */
const WhatsappMarketingLayout = () => (
  <div className="flex h-full min-h-0 flex-col">
    <div className="min-h-0 flex-1 overflow-y-auto">
      <Outlet />
    </div>
  </div>
);

export { WhatsappMarketingLayout };
