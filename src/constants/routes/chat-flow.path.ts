import { ROUTES } from "./base.route";

/** Chatflows live under Settings (Automation › Chatflows in the sidebar). */
export const CHATFLOW_PATHS = {
  list: () => `${ROUTES.DASHBOARD}/settings/chatflows`,
  create: () => `${ROUTES.DASHBOARD}/settings/chatflows/flow-builder`,
  /** Opens the editor with the AI draft dialog. */
  createWithAi: () => `${ROUTES.DASHBOARD}/settings/chatflows/flow-builder?ai=1`,
  edit: (chatflowId: string) => `${ROUTES.DASHBOARD}/settings/chatflows/${chatflowId}/flow-builder`,
};
