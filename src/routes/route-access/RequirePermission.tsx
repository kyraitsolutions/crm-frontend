import { Navigate } from "react-router-dom";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { hasPermission } from "@/rbac";
import { useAuthStore } from "@/stores";
import { ToastMessageService } from "@/services";
import Loader from "@/components/Loader";

type Props = {
  /** One key, or any-of list (e.g. view OR create). */
  permission: string | string[];
  children: React.ReactNode;
  /**
   * Organisation-level pages (e.g. Settings › Workspaces): read the signed-in user's own
   * permissions, which exist before a workspace is chosen. Workspace permissions load only
   * after one is opened, so waiting for them showed a spinner forever.
   */
  orgLevel?: boolean;
};

export const RequirePermission = ({ permission, children, orgLevel = false }: Props) => {
  const toastService = new ToastMessageService();
  const accountPermissions = useAccountAccessStore((state) => state.permissions);
  const userPermissions = useAuthStore((state) => state.user?.permissions);
  const permissions = orgLevel ? [...(userPermissions ?? []), ...(accountPermissions ?? [])] : accountPermissions;


  if (!permissions?.length) {
    return <div className="flex justify-center items-center ">
      <Loader size={20}/>
    </div>;
  }

  const allowed = hasPermission(permissions, permission);

  if (!allowed) {
    toastService.error("You are not authorized to access this page");
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
};
