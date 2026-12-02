import { api } from "../api";

export type ReportType = 'sales' | 'orders' | 'subscriptions' | 'shops' | 'users';
export type ReportGroupBy = 'day' | 'week' | 'month';

export interface ReportQueryParams {
  startDate?: string;
  endDate?: string;
  groupBy?: ReportGroupBy;
}

export interface ReportDataPoint {
  label?: string;
  period?: string;
  date?: string;
  bucket?: string;
  count?: number;
  total?: number | string;
  amount?: number | string;
  revenue?: number | string;
  [key: string]: unknown;
}

export interface ReportSummary {
  totalCount?: number;
  totalAmount?: number | string;
  totalRevenue?: number | string;
  averageValue?: number | string;
  [key: string]: unknown;
}

export interface ReportApiResponse {
  success?: boolean;
  message?: string;
  data?:
    | ReportDataPoint[]
    | {
        items?: ReportDataPoint[];
        series?: ReportDataPoint[];
        rows?: ReportDataPoint[];
        summary?: ReportSummary;
        totals?: ReportSummary;
        [key: string]: unknown;
      };
  summary?: ReportSummary;
  meta?: Record<string, unknown>;
}

interface ApiErrorLike {
  message?: string;
  response?: {
    status?: number;
    data?: {
      message?: string;
      error?: string;
    };
  };
}

const normalizeReportError = (error: unknown, fallback: string): Error => {
  const err = error as ApiErrorLike;
  const status = err?.response?.status;
  const serverMessage =
    err?.response?.data?.message ?? err?.response?.data?.error ?? err?.message;

  if (status === 401) {
    return new Error(
      serverMessage || 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.'
    );
  }
  if (status === 403) {
    return new Error(
      serverMessage || 'ليس لديك صلاحية للوصول إلى تقارير الإدارة.'
    );
  }
  return new Error(serverMessage || fallback);
};

const BASE_REPORTS_PATH = '/admin/reports';

const fetchReport = async (
  type: ReportType,
  params?: ReportQueryParams
): Promise<ReportApiResponse> => {
  try {
    const cleanParams: Record<string, string> = {};
    if (params?.startDate) cleanParams.startDate = params.startDate;
    if (params?.endDate) cleanParams.endDate = params.endDate;
    if (params?.groupBy) cleanParams.groupBy = params.groupBy;

    const res = await api.get<ReportApiResponse>(`${BASE_REPORTS_PATH}/${type}`, {
      params: cleanParams,
    });
    return res.data;
  } catch (error) {
    throw normalizeReportError(error, 'تعذر جلب بيانات التقرير');
  }
};

export const reportService = {
  getSalesReport: (params?: ReportQueryParams) => fetchReport('sales', params),
  getOrdersReport: (params?: ReportQueryParams) => fetchReport('orders', params),
  getSubscriptionsReport: (params?: ReportQueryParams) =>
    fetchReport('subscriptions', params),
  getShopsReport: (params?: ReportQueryParams) => fetchReport('shops', params),
  getUsersReport: (params?: ReportQueryParams) => fetchReport('users', params),
  getReportByType: (type: ReportType, params?: ReportQueryParams) =>
    fetchReport(type, params),
};