export interface ApiResponse<T> {
  data: {
    docs: T[];
    doc: T;
    meta?: {
      hasNextPage: boolean;
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    pagination?: Record<string, any>;
  };
  status: number;
  message?: string;
}

export interface ApiError {
  message: string;
  status: number;
  code?: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface RequestConfig {
  headers?: Record<string, string>;
  params?: Record<string, any>;
  timeout?: number;
  requiresAuth?: boolean;
  /** "blob" for file downloads (CSV export): `data` is then the file itself. */
  responseType?: "json" | "blob";
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type QueryParams = {
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
};
