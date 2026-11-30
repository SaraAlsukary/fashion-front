import { api } from '../api';

export type DurationUnit = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR';
export type PlanStatusNumber = 1 | 0;

export interface SubscriptionPlan {
  id: string;
  name: string;
  description?: string | null;
  price: string | number;
  duration: number;
  duration_unit?: DurationUnit;
  durationUnit?: DurationUnit;
  features?: string[] | null;
  status: number;
  created_at?: string;
  updated_at?: string;
  _count?: {
    subscriptions?: number;
  };
}

export interface SubscriptionPlansQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: number | string;
}

export interface CreateSubscriptionPlanPayload {
  name: string;
  description?: string;
  price: number;
  duration: number;
  durationUnit: DurationUnit;
  features?: string[];
  status?: number;
}

export interface UpdateSubscriptionPlanPayload {
  name?: string;
  description?: string;
  price?: number;
  duration?: number;
  durationUnit?: DurationUnit;
  features?: string[];
  status?: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SubscriptionPlansListResponse {
  success?: boolean;
  data: SubscriptionPlan[];
  meta?: PaginationMeta;
}

export interface SubscriptionPlanSingleResponse {
  success?: boolean;
  message?: string;
  data: SubscriptionPlan;
}

const BASE_PATH = '/admin/subscription-plans';

const extractErrorMessage = (error: unknown, fallback: string): string => {
  const err = error as {
    message?: string;
    response?: {
      data?: {
        message?: string;
        error?: string;
        errors?: Array<{ message?: string }>;
      };
    };
  };
  return (
    err?.response?.data?.errors?.[0]?.message ||
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message ||
    fallback
  );
};

export const subscriptionService = {
  getPlans: async (
    params: SubscriptionPlansQuery = {}
  ): Promise<SubscriptionPlansListResponse> => {
    try {
      const cleanParams: Record<string, unknown> = {};
      if (params.page !== undefined) cleanParams.page = params.page;
      if (params.limit !== undefined) cleanParams.limit = params.limit;
      if (params.search && params.search.trim()) {
        cleanParams.search = params.search.trim();
      }
      if (params.status !== undefined && params.status !== '') {
        cleanParams.status = params.status;
      }

      const res = await api.get(BASE_PATH, { params: cleanParams });
      return res.data;
    } catch (error) {
      throw new Error(extractErrorMessage(error, 'تعذر جلب خطط الاشتراك'));
    }
  },

  getPlanById: async (
    id: string | number
  ): Promise<SubscriptionPlanSingleResponse> => {
    try {
      const res = await api.get(`${BASE_PATH}/${id}`);
      return res.data;
    } catch (error) {
      throw new Error(extractErrorMessage(error, 'تعذر جلب تفاصيل الخطة'));
    }
  },

  createPlan: async (
    payload: CreateSubscriptionPlanPayload
  ): Promise<SubscriptionPlanSingleResponse> => {
    try {
      const res = await api.post(BASE_PATH, payload);
      return res.data;
    } catch (error) {
      throw new Error(extractErrorMessage(error, 'فشل إنشاء خطة الاشتراك'));
    }
  },

  updatePlan: async (
    id: string | number,
    payload: UpdateSubscriptionPlanPayload
  ): Promise<SubscriptionPlanSingleResponse> => {
    try {
      const res = await api.patch(`${BASE_PATH}/${id}`, payload);
      return res.data;
    } catch (error) {
      throw new Error(extractErrorMessage(error, 'فشل تحديث خطة الاشتراك'));
    }
  },

  setPlanStatus: async (
    id: string | number,
    status: PlanStatusNumber
  ): Promise<SubscriptionPlanSingleResponse> => {
    try {
      const res = await api.patch(`${BASE_PATH}/${id}/status`, { status });
      return res.data;
    } catch (error) {
      throw new Error(extractErrorMessage(error, 'فشل تحديث حالة الخطة'));
    }
  },

  deletePlan: async (
    id: string | number
  ): Promise<{ success?: boolean; message?: string }> => {
    try {
      const res = await api.delete(`${BASE_PATH}/${id}`);
      return res.data;
    } catch (error) {
      throw new Error(extractErrorMessage(error, 'فشل حذف خطة الاشتراك'));
    }
  },
};