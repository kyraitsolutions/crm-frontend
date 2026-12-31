import Tags, { type TTag } from "@/components/Tag/Tags";
import { ToastMessageService } from "@/services";
import { useAuthStore } from "@/stores";
import type { ApiError } from "@/types";

import { useLeadsStore } from "../../store/lead.store";
import type { ILead } from "../../types/lead.type";

const toast = new ToastMessageService();

/** A lead's tags (plain names on the lead) with the shared tag editor. */
const LeadTags = ({ lead, canEdit = true, className }: { lead: ILead; canEdit?: boolean; className?: string }) => {
  const accountId = useAuthStore((state) => state.accountId);
  const updateLeadField = useLeadsStore((state) => state.updateLeadField);

  const tags: TTag[] = (lead?.tags ?? []).map((tag) => ({ label: String(tag) }));

  const save = async (next: TTag[]) => {
    try {
      await updateLeadField(String(accountId), String(lead.id), "tags", next.map((tag) => tag.label));
      toast.success("Tags saved");
      return true;
    } catch (error) {
      toast.error((error as ApiError)?.message || "Couldn't save the tags. Try again.");
      return false;
    }
  };

  return <Tags tags={tags} canEdit={canEdit} onSave={save} className={className} />;
};

export default LeadTags;
