export const API_PATH_PREFIX_USER = "/auth";

export const API_ENDPOINT_PATH = {
  AUTH_USER: {
    ME: `${API_PATH_PREFIX_USER}/me`,
    REGISTER: `${API_PATH_PREFIX_USER}/register`,
    LOGIN: `${API_PATH_PREFIX_USER}/login`,
    LOGIN_OTP_REQUEST: `${API_PATH_PREFIX_USER}/login-otp/request`,
    LOGIN_OTP_VERIFY: `${API_PATH_PREFIX_USER}/login-otp/verify`,
    FORGOT: `${API_PATH_PREFIX_USER}/forgot-password`,
    VERIFYOTP: `${API_PATH_PREFIX_USER}/verify-otp`,
    RESET: `${API_PATH_PREFIX_USER}/reset-password`,
    RESET_CHECK: `${API_PATH_PREFIX_USER}/reset-password/check`,
    // CREATE: `/organization/onboarding`,
    // UPDATE: `${API_PATH_PREFIX_USER}/user/update`,
    // GET: `${API_PATH_PREFIX_USER}/user/get`,
    // DELETE: `${API_PATH_PREFIX_USER}/user/delete`,
    // ASSIGN: `${API_PATH_PREFIX_USER}/user/assign`,
    ONBOARDING: `/organization/onboarding`,
  },

  DASHBOARD: {
    // GET_DASHBOARD_OVERVIEW: "/dashboard/overview",
    getDashboardOverviewPath: (id: string) => `/account/${id}/overview`,
    getDashboardHomePath: (id: string) => `/account/${id}/dashboard`,
  },

  GEO: {
    CITIES: `/geo/cities`,
    POSTAL_CODE: `/geo/postal-code`,
  },

  ORGANIZATION: {
    ONBOARDING: `/organization/onboarding`,
    ONBOARDING_DRAFT: `/organization/onboarding/draft`,
    getOrganizationDetailsByOrganizationIdPath: (id: string) =>
      `/organization/${id}`,
    updateOrganizationPath: (id: string) => `/organization/${id}`,
  },

  ACCOUNTS: {
    CREATE_ACCOUNT: `/account`,
    GET_ACCOUNTS: `/account`,
    getAccountByIdPath: (id: string) => `/account/${id}`,
    getAccountAccessPath: (id: string) => `/account/${id}/access`,
    deleteAccountPath: (id: string) => `/account/${id}`,
    updateAccountPath: (id: string) => `/account/${id}`,
  },

  ROLES: {
    CREATE_ROLE: "/roles",
    GET_ROLES: "/roles",
    PERMISSION_CATALOG: "/roles/permissions/catalog",
    updateRolePath: (id: string) => `/roles/${id}`,
    deleteRolePath: (id: string) => `/roles/${id}`,
    getPermissionsByRolePath: (id: string) => `/roles/${id}/permissions`,
  },

  MEDIA: {
    GET_MEDIA_UPLOAD_PRESIGNED_URL: "/media/upload/presigned-url",
  },

  CONVERSATION: {
    getConversationByIdPath: (id: string) => `/conversation/${id}`,
    deleteConversations: (accountId: string) =>
      `/conversation/${accountId}/delete`,
    updateConversation: (accountId: string, conversationId: string) =>
      `/conversation/${accountId}/${conversationId}`,
  },

  INBOX: {
    conversations: (accountId: string) => `/account/${accountId}/inbox/conversations`,
    conversation: (accountId: string, conversationId: string) => `/account/${accountId}/inbox/conversations/${conversationId}`,
    messages: (accountId: string, conversationId: string) => `/account/${accountId}/inbox/conversations/${conversationId}/messages`,
    read: (accountId: string, conversationId: string) => `/account/${accountId}/inbox/conversations/${conversationId}/read`,
    notes: (accountId: string, conversationId: string) => `/account/${accountId}/inbox/conversations/${conversationId}/notes`,
  },

  CONVERSATION_MESSAGES: {
    getMessageByConversationIdPath: (conversationId: string) =>
      `/message/${conversationId}`,
  },

  NOTIFICATIONS: {
    GET_NOTIFICATIONS: `/notification`,
    MARK_READ: `/notification`,
    MARK_ALL_READ: `/notification/read-all`,
    CATALOG: `/notification/catalog`,
    SETTINGS: `/notification/settings`,
    PREFERENCES: `/notification/preferences`,
    PRESET: `/notification/preset`,
    TEST: `/notification/test`,
    WORKSPACE_POLICY: `/notification/workspace-policy`,
    DELIVERIES_DEBUG: `/notification/deliveries/debug`,
    MUTE: `/notification/mute`,
    MUTES: `/notification/mutes`,
    MIGRATE_LEGACY: `/notification/migrate-legacy`,
    STAFF_ALERTS: `/notification/staff-alerts`,
  },

  CONFIGURATION: {
    GET_CONFIGURATION: `/configuration`,
    createConfigItemPath: (id: string) => `/configuration/${id}`,

    updateConfigItemPath: (configId: string, itemId: string) =>
      `/configuration/${configId}/${itemId}`,
    deleteConfigItemPath: (configId: string, itemId: string) =>
      `/configuration/${configId}/${itemId}`,
    reorderConfigItemsPath: (configId: string) => `/configuration/${configId}/order`,
  },

  AUTOMATIONS: {
    getAutomationsPath: (id: string) => `/automation/${id}`,
    createAutomationPath: (id: string) => `/automation/${id}`,
    updateAutomationPath: (id: string, automationId: string) =>
      `/automation/${id}/${automationId}`,
    deleteAutomationPath: (id: string, automationId: string) =>
      `/automation/${id}/${automationId}`,
  },

  INTEGRATION: {
    getIntegrationPath: (accountId: string, provider: string) =>
      `/integration/${accountId}/${provider}`,
    WHATSAPP: {
      CONNECT_WHATSAPP: "/integration/whatsapp/connect",
      DISCONNECT_WHATSAPP: "/integration/whatsapp/disconnect",
    },
    META: {
      CONNECT: "/integration/meta/auth/connect",
      DISCONNECT: "/integration/meta/auth/disconnect",
      ACTIVE_PAGE: (accountId: string) =>
        `/integration/meta/${accountId}/active-page`,
      POSTS: (accountId: string) => `/integration/meta/${accountId}/posts`,
      LEAD_FORMS: (accountId: string) =>
        `/integration/meta/${accountId}/lead-forms`,
      LEADS: (accountId: string) => `/integration/meta/${accountId}/leads`,
      INSIGHTS: (accountId: string) => `/integration/meta/${accountId}/insights`,
      POST_COMMENTS: (accountId: string, postId: string) =>
        `/integration/meta/${accountId}/posts/${encodeURIComponent(postId)}/comments`,
      COMMENT_REPLIES: (accountId: string, commentId: string) =>
        `/integration/meta/${accountId}/comments/${encodeURIComponent(commentId)}/replies`,
      COMMENT_REPLY: (accountId: string, commentId: string) =>
        `/integration/meta/${accountId}/comments/${encodeURIComponent(commentId)}/reply`,
      COMMENT_HIDDEN: (accountId: string, commentId: string) =>
        `/integration/meta/${accountId}/comments/${encodeURIComponent(commentId)}/hidden`,
      COMMENT: (accountId: string, commentId: string) =>
        `/integration/meta/${accountId}/comments/${encodeURIComponent(commentId)}`,
      PERMISSIONS: (accountId: string) => `/integration/meta/${accountId}/permissions`,
    },
  },

  WHATSAPP: {
    REGISTER_PHONE_NUMBER: (accountId: string) =>
      `/whatsapp/account/${accountId}/register-phone-number`,
    syncContacts: (accountId: string) =>
      `/whatsapp/account/${accountId}/sync-contacts`,
    MESSAGES: {
      getSendMessagePath: (accountId: string) =>
        `/whatsapp/account/${accountId}/message/send`,
    },

    MEDIA: {
      getMediaPath: (accountId: string, mediaId: string) =>
        `/whatsapp/account/${accountId}/message/media/${mediaId}`,
    },

    TEMPLATES: {
      getTemplateCreatePath: (id: string) =>
        `/whatsapp/account/${id}/templates`,
      getTemplateListPath: (id: string) => `/whatsapp/account/${id}/templates`,
    },
    BROADCAST: {
      context: (accountId: string) =>
        `/whatsapp/account/${accountId}/broadcast/context`,
      overview: (accountId: string) =>
        `/whatsapp/account/${accountId}/broadcast/overview`,
      campaigns: (accountId: string) =>
        `/whatsapp/account/${accountId}/broadcast/campaigns`,
      optin: (accountId: string) =>
        `/whatsapp/account/${accountId}/broadcast/optin`,
    },
    LIVE_CHAT: {
      context: (accountId: string) =>
        `/whatsapp/account/${accountId}/live-chat/context`,
      settings: (accountId: string) =>
        `/whatsapp/account/${accountId}/live-chat/settings`,
    },
  },

  ACTIVITY_LOGS: {
    getActivityLogsPath: (id: string) => `/activity-logs/${id}`,
  },
  AI_AGENT: {
    getAgentPath: (accountId: string) => `/ai-agent/account/${accountId}`,
    createAgentPath: (accountId: string) => `/ai-agent/account/${accountId}`,
    updateDraftPath: (accountId: string) =>
      `/ai-agent/account/${accountId}/draft`,
    publishPath: (accountId: string) => `/ai-agent/account/${accountId}/publish`,
    rollbackPath: (accountId: string) =>
      `/ai-agent/account/${accountId}/rollback`,
    versionsPath: (accountId: string) =>
      `/ai-agent/account/${accountId}/versions`,
    knowledgePath: (accountId: string) =>
      `/ai-agent/account/${accountId}/knowledge`,
    knowledgeItemPath: (accountId: string, id: string) =>
      `/ai-agent/account/${accountId}/knowledge/${id}`,
    knowledgeReindexPath: (accountId: string, id: string) =>
      `/ai-agent/account/${accountId}/knowledge/${id}/reindex`,
    knowledgeDocumentsPath: (accountId: string, id: string) =>
      `/ai-agent/account/${accountId}/knowledge/${id}/documents`,
    knowledgeDocumentPath: (accountId: string, id: string, documentId: string) =>
      `/ai-agent/account/${accountId}/knowledge/${id}/documents/${documentId}`,
    knowledgeRetrievePath: (accountId: string) =>
      `/ai-agent/account/${accountId}/knowledge/retrieve`,
    runtimeTestPath: (accountId: string) =>
      `/ai-agent/account/${accountId}/runtime/test`,
    toolsPath: (accountId: string) => `/ai-agent/account/${accountId}/tools`,
    testToolPath: (accountId: string) => `/ai-agent/account/${accountId}/tools/test`,
    skillsCatalogPath: (accountId: string) =>
      `/ai-agent/account/${accountId}/skills/catalog`,
    skillsDraftPath: (accountId: string) =>
      `/ai-agent/account/${accountId}/skills/draft`,
  },
  RECYCLEBIN: {
    list: (accountId: string) => `/account/${accountId}/recyclebin`,
    restore: (accountId: string) => `/account/${accountId}/recyclebin/restore`,
    remove: (accountId: string) => `/account/${accountId}/recyclebin/delete`,
    empty: (accountId: string) => `/account/${accountId}/recyclebin/empty`,
  },
  CALLS: {
    GET_NUMBERS: "/twilio/voice/get-available-numbers",
    PURCHASE_NUMBERS: "/twilio/voice/purchase-number",
    GET_MY_NUMBERS: "/twilio/voice/my-numbers",
    GET_MY_NUMBERS_DETAILS: "/twilio/voice/my-number/details",
    MAKE_CALL: "/twilio/voice/make-call",
    getCallsLogsPath: (id: string) => `/calls/${id}`,
  },
};
