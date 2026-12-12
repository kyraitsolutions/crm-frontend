/** WhatsApp marketing (Figma N7): campaign, template slots and report shapes from the broadcast API. */

export type TCampaignStatus = "DRAFT" | "SCHEDULED" | "QUEUED" | "SENDING" | "COMPLETED" | "PAUSED" | "CANCELED" | "FAILED";

export type TVariableSource = "name" | "first_name" | "last_name" | "phone" | "email" | "attribute" | "static";

export type TCampaignVariable = {
  key: string;
  source: TVariableSource;
  value?: string;
  fallback?: string;
  filename?: string;
};

export type TTemplateSlot = {
  key: string;
  component: "header" | "body" | "button";
  kind: "text" | "media" | "url" | "coupon";
  name: string;
  format?: "IMAGE" | "VIDEO" | "DOCUMENT";
  buttonIndex?: number;
  label: string;
  example?: string;
};

export type TTemplateButton = { type: string; text?: string; url?: string; phone_number?: string };
export type TTemplateComponent = {
  type: "HEADER" | "BODY" | "FOOTER" | "BUTTONS" | string;
  format?: string;
  text?: string;
  buttons?: TTemplateButton[];
  example?: Record<string, unknown>;
};

export type TMarketingTemplate = {
  id: string;
  name: string;
  language: string;
  category: string;
  status: string;
  parameterFormat?: "NAMED" | "POSITIONAL";
  components: TTemplateComponent[];
  slots: TTemplateSlot[];
  updatedAt?: string;
};

export type TRetargetSegment = "unread" | "failed" | "no_reply";

export type TAudience = {
  mode: "all" | "filters" | "contacts" | "retarget";
  contactIds?: string[];
  filters?: { source?: string; sources?: string[]; tags?: string[]; status?: string };
  retarget?: { campaignId: string; segment: TRetargetSegment };
};

export type TRates = { deliveryRate: number; readRate: number; replyRate: number; failRate: number; optOutRate: number };

export type TWhatsAppCampaign = {
  id: string;
  name: string;
  templateId: string;
  templateName: string;
  templateLanguage: string;
  status: TCampaignStatus;
  audience: TAudience;
  variables: TCampaignVariable[];
  excludeOptedOut: boolean;
  timezone?: string;
  scheduledAt?: string;
  queuedAt?: string;
  startedAt?: string;
  completedAt?: string;
  resendOf?: string;
  audienceCount: number;
  eligibleCount: number;
  excludedCount: number;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  repliedCount: number;
  failedCount: number;
  optedOutCount: number;
  createdAt: string;
  updatedAt?: string;
  rates?: TRates;
};

export type TCost = { rate: number; currency: string; recipients: number; total: number };

export type TAudiencePreview = {
  audience: number;
  unique: number;
  eligible: number;
  excluded: number;
  cost?: TCost;
};

export type TAudienceOptions = {
  withPhone: number;
  optedOut: number;
  sources: { value: string; count: number }[];
  tags: { value: string; count: number }[];
};

export type TBroadcastContext = {
  qualityRating: string;
  messagingLimitTier: string;
  messagingLimitLabel: string;
  messagingLimit: number;
  remainingQuota: number;
  usedInWindow: number;
  displayPhoneNumber?: string;
  verifiedName?: string;
  isConnected: boolean;
};

export type TFailureReason = { group: string; label: string; hint: string; retryable: boolean; count: number; example?: string };

export type TCampaignAnalytics = {
  campaign: TWhatsAppCampaign;
  byStatus: { status: string; count: number }[];
  funnel: { sent: number; delivered: number; read: number; replied: number };
  failureReasons: TFailureReason[];
  segments: Record<TRetargetSegment, number>;
  cost: TCost;
};

export type TRecipient = {
  id: string;
  name?: string;
  phone: string;
  status: string;
  error?: string;
  reason?: { group: string; label: string; retryable: boolean };
  sentAt?: string;
  deliveredAt?: string;
  readAt?: string;
  repliedAt?: string;
  failedAt?: string;
  createdAt: string;
};

export type TPagination = { totalDocs?: number; totalPages?: number; page?: number };

export type TInsightRange = "7d" | "30d" | "90d";
type TKpi = { value: number; change: number | null };

/** GET /broadcast/insights: the marketing overview for a period. */
export type TWhatsAppInsights = {
  range: { key: TInsightRange; days: number; from: string; to: string; timeZone: string };
  totals: { queued: number; sent: number; delivered: number; read: number; replied: number; failed: number; optedOut: number; campaigns: number };
  rates: { deliveredRate: number; readRate: number; replyRate: number; failRate: number; optOutRate: number };
  kpis: { sent: TKpi; deliveredRate: TKpi; readRate: TKpi; replyRate: TKpi; failRate: TKpi; optOutRate: TKpi };
  funnel: { sent: number; delivered: number; read: number; replied: number };
  daily: { day: string; sent: number; delivered: number; read: number; replied: number; failed: number }[];
  engagement: { readsByHour: number[]; repliesByHour: number[]; readsByWeekday: number[]; bestHour: number | null; bestWeekday: number | null };
  timing: { avgReadMinutes: number | null; avgReplyMinutes: number | null; readWithinHourRate: number | null };
  failureReasons: TFailureReason[];
  topCampaigns: { id: string; name: string; status: string; templateName?: string; sentAt?: string; sent: number; delivered: number; read: number; replied: number; failed: number; deliveredRate: number; readRate: number; replyRate: number }[];
  templates: { name: string; campaigns: number; sent: number; deliveredRate: number; readRate: number; replyRate: number }[];
  active: { id: string; name: string; status: string; templateName?: string; scheduledAt?: string | null; total: number; done: number }[];
  cost: { rate: number; currency: string; delivered: number; total: number };
  generatedAt: string;
};

/** GET /broadcast/templates/performance: how each template did across sent campaigns. */
export type TTemplatePerformance = {
  templateId: string | null;
  name: string;
  campaigns: number;
  sent: number;
  delivered: number;
  read: number;
  replied: number;
  failed: number;
  lastUsedAt: string | null;
  deliveredRate: number | null;
  readRate: number | null;
  replyRate: number | null;
  failRate: number | null;
  optOutRate: number | null;
};
