export type TFacebookPost = {
  id: string;
  message: string | null;
  story: string | null;
  createdTime: string | null;
  permalink: string | null;
  picture: string | null;
  type: string | null;
  likes: number;
  comments: number;
  shares: number;
  isPublished: boolean;
};

export type TFacebookLeadForm = {
  id: string;
  name: string;
  status: string | null;
  leadsCount: number;
  createdTime: string | null;
  locale: string | null;
  questions: Array<{
    key?: string;
    label?: string;
    type?: string;
  }>;
};

export type TFacebookLead = {
  id?: string;
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
  mobile?: string;
  message?: string;
  status?: string;
  stage?: string;
  createdAt?: string;
  source?: {
    name?: string;
    formId?: string;
    pageId?: string;
    leadgenId?: string;
    adId?: string;
    campaignId?: string;
    createdTime?: string | null;
  };
};

export type TFacebookInsightMetric = {
  name: string;
  title: string;
  value: number | string | null;
  period: string | null;
  endTime: string | null;
};

export type TFacebookInsights = {
  page: {
    id: string;
    name: string | null;
    fanCount: number | null;
    followersCount: number | null;
    talkingAboutCount: number | null;
    ratingCount: number | null;
    overallStarRating: number | null;
  };
  metrics: TFacebookInsightMetric[];
  warning: string | null;
  /** Newer backends: the chosen range and one daily series per figure. */
  range?: { days: number; since: string; until: string };
  series?: TFacebookInsightSeries[];
};

export type TFacebookInsightSeries = {
  name: string;
  title: string;
  description: string;
  kind: "sum" | "average" | "latest";
  headline: number | null;
  series: { date: string; value: number }[];
  error: string | null;
};

export type TFacebookComment = {
  id: string;
  message: string;
  createdTime: string | null;
  author: { id: string | null; name: string; picture: string | null } | null;
  fromPage: boolean;
  likes: number;
  replies: number;
  isHidden: boolean;
  canHide: boolean;
  canRemove: boolean;
  canReply: boolean;
  permalink: string | null;
  attachment: { type: string | null; url: string | null; image: string | null } | null;
};

export type TFacebookCommentList = {
  docs: TFacebookComment[];
  total: number;
  after: string | null;
  warning: string | null;
};

export type TFacebookPermissionCheck = {
  checkedAt: string;
  tokenValid: boolean;
  expiresAt: string | null;
  pageId: string | null;
  pageName: string | null;
  pageTasks: string[];
  granted: string[];
  items: { permission: string; feature: string; granted: boolean; group: "page" | "leads" | "ads" | "account" }[];
  missing: string[];
  warning: string | null;
};

export type TMetaPagination = {
  page: number;
  limit: number;
  totalDocs: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};

export type TMetaPaginatedResponse<T> = {
  docs: T[];
  pagination?: TMetaPagination;
  warning?: string | null;
};

