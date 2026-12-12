import { DataTable, type Column } from "@/components/common";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { LEAD_FORM_PATHS } from "@/constants";
import { hasPermission, PERMISSIONS } from "@/rbac";

import { ToastMessageService } from "@/services";
import { LeadFormService } from "@/services/leadform.service";
import { useAccountAccessStore } from "@/stores/account-access.store";
import { alertManager } from "@/stores/alert.store";
import { LeadsStoreManager, useLeadsStore } from "@/stores/leads.store";
import type { ApiError } from "@/types";
import type { ILeadFormListItem } from "@/types/leadform.type";
// import   LeadFormListItem } from "@/types/leadform.type";
import { Edit, Eye, Plus, Trash2 } from "lucide-react";
import moment from "moment";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

export function LeadFormPage() {
  const { accountId } = useParams();

  // const { user } = useAuthStore((state) => state);
  // const navigate = useNavigate();
  const leadFormService = new LeadFormService();
  const leadStoreManager = new LeadsStoreManager();
  // The store can hold undefined if a response had no list; never crash the page on it.
  const leadForms = useLeadsStore((state) => state.leadForms) ?? [];
  const { permissions } = useAccountAccessStore((state) => state);
  const toastMessageService = new ToastMessageService();
  const [loading, setLoading] = useState(false);
  // const [forms, setLeadForms] = useState<[]>([]);

  const canCreate = hasPermission(permissions, PERMISSIONS.LEADS_FORMS.CREATE);
  const canEdit = hasPermission(permissions, PERMISSIONS.LEADS_FORMS.UPDATE);
  const canDelete = hasPermission(permissions, PERMISSIONS.LEADS_FORMS.DELETE);

  // Built on every render (a handful of rows): a memo here kept handlers from the first
  // render, so they used a stale account after a workspace switch.
  const columns: Column<ILeadFormListItem>[] = [
      {
        key: "name",
        header: "Form Title",
        className: "min-w-[200px]",
        render: (row) => (
          <div>
            <div className="font-medium text-gray-900">{row.formTitle}</div>
            <div className="text-sm text-gray-500">{row.formDescription}</div>
          </div>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (row) => (
          <Switch
            className="cursor-pointer"
            checked={row.status}
            disabled={!canEdit}
            aria-label={row.status ? "Form is live" : "Form is off"}
            onCheckedChange={(val) => handleUpdateStatus(val, row.id)}
          />
        ),
      },
      {
        key: "createdDisplay",
        header: "Created",
        render: (row) => moment(row.createdAt).format("DD-MM-YYYY"),
      },
      {
        key: "lastActivity",
        header: "Last Activity",
        render: (row) => moment(row.updatedAt).fromNow(),
      },
      {
        key: "action",
        header: "Action",
        render: (row) => <Actions row={row} accountId={String(accountId)} />,
      },
  ];

  const Actions = ({ row, accountId }: { row: ILeadFormListItem; accountId: string }) => (
      <div className="flex gap-1.5">
        <Link
          className="rounded-2xl border border-[#16A34A]/30 bg-[#16A34A]/5 p-1 text-sm font-medium text-[#166534]
                transition-all
                hover:bg-[#16A34A]/10
                hover:border-[#16A34A]/50"
          to={`${LEAD_FORM_PATHS.getView(accountId, row.id)}`}
          aria-label={`View ${row.formTitle}`}
          title="View"
        >
          <Eye size={16} />
        </Link>
        {canEdit && (
        <Link
          className="rounded-2xl border border-[#16A34A]/30 bg-[#16A34A]/5 p-1 text-sm font-medium text-[#166534]
                transition-all
                hover:bg-[#16A34A]/10
                hover:border-[#16A34A]/50"
          to={`${LEAD_FORM_PATHS.update(accountId, row.id)}`}
          aria-label={`Edit ${row.formTitle}`}
          title="Edit"
        >
          <Edit size={16} />
        </Link>
        )}
        {canDelete && (
        <button
          type="button"
          aria-label={`Delete ${row.formTitle}`}
          title="Delete"
          className="rounded-2xl border border-[#16A34A]/30 bg-[#16A34A]/5 p-1 text-sm font-medium text-red-400
                transition-all
                hover:bg-[#16A34A]/10
                hover:border-[#16A34A]/50 cursor-pointer"
          onClick={() => handleDeleteForm(row)}
        >
          <Trash2 size={16} />
        </button>
        )}
      </div>
  );
  const getLeadFormList = async () => {
    try {
      setLoading(true);
      const response = await leadFormService.getLeadFromsList(
        String(accountId),
      );
      if (response?.status === 200) {
        // The API returns the list as `docs` (reading `doc` left the list undefined and
        // crashed the page).
        const docs = (response?.data as { docs?: ILeadFormListItem[] } | undefined)?.docs;
        leadStoreManager.setLeadForm((Array.isArray(docs) ? docs : []) as never);
      }
    } catch (error) {
      toastMessageService.apiError(error as any);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteForm = (form: ILeadFormListItem) => {
    alertManager.show({
      type: "warning",
      title: "Delete this lead form?",
      message: `“${form.formTitle || "Untitled form"}” will stop accepting submissions and be removed. Leads it already collected stay in Leads Centre.`,
      confirmText: "Delete form",
      cancelText: "Cancel",
      onConfirm: () => {
        void handleDeleteFormById(form.id);
      },
    });
  };

  const handleDeleteFormById = async (formId: string) => {
    const rollback = leadStoreManager.deleteLeadFormOptimistic(formId);
    try {
      const response = await leadFormService.deleteFormById(
        String(accountId),
        formId,
      );

      if (response.status === 200) {
        toastMessageService.success("Form deleted successfully");
        // getLeadFormList();
      }
    } catch (error) {
      toastMessageService.apiError(error as any);
      rollback();
    }
  };

  const handleUpdateStatus = async (value: boolean, id: string) => {
    const rollback = leadStoreManager.updateFormStatusOptimistic(id, value);
    try {
      const payload = {
        status: value,
      };
      const response = await leadFormService.updateLeadFormById(
        String(accountId),
        id,
        payload,
      );
      if (response?.status === 200) {
        toastMessageService.success("Status Updated Successfully");
      }
    } catch (error) {
      const err = error as ApiError;
      if (err) {
        toastMessageService.apiError(err.message);
      }
      rollback();
    }
  };

  useEffect(() => {
    if (accountId) void getLeadFormList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  if (loading) {
    return (
      <div className="p-6 space-y-4">
        <Card className="p-6">
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 px-3 py-2 lg:py-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-[#37322F]">
            Lead Form Directory
          </h1>
          <p className="mt-1 text-sm text-[#847971]">
            Manage deployment status, monitor engagement, and open detailed user
            insights.
          </p>
        </div>

        {leadForms.length > 0 && canCreate && (
          <Link
            to={LEAD_FORM_PATHS.getCreate(String(accountId))}
            className="
          inline-flex items-center gap-2
          rounded-[99px]
          bg-primary
          px-4 py-2
          text-sm font-medium text-[#FBFAF9]
          shadow-[0px_2px_4px_rgba(55,50,47,0.12)]
          transition
          hover:opacity-90
        "
          >
            <Plus size={16} />
            Create Form
          </Link>
        )}
      </div>

      {leadForms?.length > 0 ? (
        <div>
          <DataTable<ILeadFormListItem>
            data={leadForms}
            columns={columns}
            pageSize={20}
            sortable={true}
            paginated={true}
            tableContainerClassName="
          max-h-[calc(100vh-270px)]
          sm:max-h-[calc(100vh-220px)]
          border border-[rgba(50,45,43,0.12)]
          rounded-2xl
          shadow-none
        "
            loading={loading}
          />
        </div>
      ) : (
        /* Empty State */
        <div>
          <div className="flex w-full justify-center items-center min-h-[60vh] py-8">
            <div
              className="
          flex flex-col justify-center items-center
          max-w-xl w-full
          gap-6
          p-6 sm:p-10
          text-center
          rounded-2xl
          border border-dashed border-[rgba(50,45,43,0.20)]
          bg-[rgba(255,255,255,0)]
        "
            >
              {/* Icon */}
              <div className="flex h-16 w-16 border-2 border-dotted items-center justify-center rounded-full bg-primary">
                <Plus className="h-8 w-8 text-white" />
              </div>

              {/* Text */}
              <div>
                <h2 className="text-xl font-medium text-[#37322F]">
                  No lead form found
                </h2>
                <p className="mt-2 text-sm text-[#847971]">
                  Get started by creating your first Lead form for your website
                  or app.
                </p>
              </div>

              {/* CTA */}
              {canCreate && (
                <Link
                  to={LEAD_FORM_PATHS.getCreate(String(accountId))}
                  className="inline-flex items-center gap-2
                              rounded-[99px]
                              bg-primary
                              px-5 py-2
                              text-sm font-medium text-[#FBFAF9]
                              shadow-[0px_2px_4px_rgba(55,50,47,0.12)]
                              transition
                              hover:opacity-90
                            "
                >
                  + Create First Lead Form
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
