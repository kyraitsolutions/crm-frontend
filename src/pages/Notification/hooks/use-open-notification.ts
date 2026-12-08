import { useCallback } from "react";
import { useNavigate } from "react-router-dom";

import { LEADS_PATHS } from "@/constants/routes/leads.path";
import { ACCOUNT_PATHS } from "@/constants/routes";
import { useConversationStore } from "@/pages/LiveChat/store/conversation.store";

import { useNotificationStore } from "../store/notification.store";
import { notificationId } from "../notification.utils";

/**
 * Marks a notification read and opens the record it is about (deep link, lead, or chat).
 * Returns false when there is nothing to open. Used by the bell panel, pop-ups and the
 * Notifications page.
 */
export function useOpenNotification() {
  const navigate = useNavigate();
  const markAsRead = useNotificationStore((state) => state.markAsRead);

  return useCallback(
    (notification: any): boolean => {
      markAsRead(notificationId(notification));
      const deepLink = String(notification.deepLink || "");
      if (deepLink.startsWith("/dashboard")) {
        navigate(deepLink);
        return true;
      }

      const accountId = String(notification.accountId || notification.meta?.accountId || "");
      const type = notification.type;
      const eventKey = String(notification.eventKey || "");
      const leadId = notification.meta?.leadId || notification.entityId || notification.typeId;
      const conversationId =
        notification.meta?.conversationId ||
        (notification.entityType === "conversation" ? notification.entityId : null) ||
        notification.typeId;

      if ((type === "new_lead" || eventKey.startsWith("lead.")) && accountId && leadId) {
        navigate(LEADS_PATHS.getLeadDetail(accountId, String(leadId)));
        return true;
      }
      if (
        (type === "message" ||
          type === "communication" ||
          type === "chatbot" ||
          eventKey.startsWith("conversation.") ||
          eventKey === "chatbot.handoff") &&
        accountId
      ) {
        if (conversationId) useConversationStore.getState().setSelectConversationId(String(conversationId));
        navigate(`${ACCOUNT_PATHS.byId(accountId)}/live-chat`);
        return true;
      }
      return false;
    },
    [markAsRead, navigate],
  );
}
