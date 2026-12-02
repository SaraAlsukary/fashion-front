import { api } from '../api';

export interface SubscriptionPlanApi {
  id: string;
  name: string;
  description?: string | null;
  price: number | string;
  duration: number;
  duration_unit?: string;
  durationUnit?: string;
  features?: string[];
  status?: number | string;
}

export interface ShopSubscriptionApi {
  id: string;
  shop_id?: string;
  shopId?: string;
  plan_id?: string;
  planId?: string;
  start_at?: string;
  startAt?: string;
  end_at?: string;
  endAt?: string;
  price: number | string;
  status: string;
  created_at?: string;
  updated_at?: string;
  plan?: SubscriptionPlanApi;
}

export interface CurrentSubscriptionResponse {
  success?: boolean;
  message?: string;
  data: ShopSubscriptionApi | null;
}

export interface SubscriptionHistoryResponse {
  success?: boolean;
  message?: string;
  data: ShopSubscriptionApi[];
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface SubscriptionPlansResponse {
  success?: boolean;
  message?: string;
  data: SubscriptionPlanApi[];
}

export interface RequestSubscriptionPayload {
  planId: string;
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

const normalizeError = (error: unknown, fallbackMessage: string): Error => {
  const err = error as ApiErrorLike;
  const status = err?.response?.status;
  const serverMessage =
    err?.response?.data?.message ??
    err?.response?.data?.error ??
    err?.message;

  if (status === 401) {
    return new Error(
      serverMessage || 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.'
    );
  }

  if (status === 403) {
    return new Error(
      serverMessage || 'ليس لديك صلاحية لإدارة الاشتراكات.'
    );
  }

  return new Error(serverMessage || fallbackMessage);
};

export const isActiveSubscriptionStatus = (status?: string): boolean => {
  const normalized = (status || '').trim().toUpperCase();
  return normalized === 'ACTIVE' || status?.trim() === 'نشط';
};

export const extractActiveSubscription = (
  raw: unknown
): ShopSubscriptionApi | null => {
  if (!raw) return null;

  if (Array.isArray(raw)) {
    return (
      raw.find(
        (item): item is ShopSubscriptionApi =>
          Boolean(item) &&
          typeof item === 'object' &&
          isActiveSubscriptionStatus((item as ShopSubscriptionApi).status)
      ) ?? null
    );
  }

  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;

    if (obj.subscription && typeof obj.subscription === 'object') {
      return extractActiveSubscription(obj.subscription);
    }

    if (obj.current && typeof obj.current === 'object') {
      return extractActiveSubscription(obj.current);
    }

    if (obj.data !== undefined) {
      return extractActiveSubscription(obj.data);
    }

    if (
      'id' in obj ||
      'plan_id' in obj ||
      'planId' in obj ||
      'plan' in obj ||
      'status' in obj
    ) {
      const sub = obj as unknown as ShopSubscriptionApi;
      return isActiveSubscriptionStatus(sub.status) ? sub : null;
    }
  }

  return null;
};

const BASE_PATH = '/shop-owner/subscription';

export const subscriptionsService = {
  getCurrentSubscription: async (): Promise<CurrentSubscriptionResponse> => {
    try {
      const res = await api.get(BASE_PATH);
      const payload = res.data;
      const candidate =
        payload?.data !== undefined
          ? payload.data
          : payload?.subscription ?? payload?.current ?? payload;

      return {
        success: payload?.success,
        message: payload?.message,
        data: extractActiveSubscription(candidate),
      };
    } catch (error) {
      throw normalizeError(error, 'تعذر جلب الاشتراك الحالي');
    }
  },

  getSubscriptionHistory: async (params?: {
    page?: number;
    limit?: number;
  }): Promise<SubscriptionHistoryResponse> => {
    try {
      const cleanParams: Record<string, number> = {};
      if (params?.page) cleanParams.page = params.page;
      if (params?.limit) cleanParams.limit = params.limit;

      const res = await api.get<SubscriptionHistoryResponse>(
        `${BASE_PATH}/history`,
        {
          params: cleanParams,
        }
      );
      return res.data;
    } catch (error) {
      throw normalizeError(error, 'تعذر جلب سجل الاشتراكات');
    }
  },

  listPlans: async (): Promise<SubscriptionPlansResponse> => {
    try {
      const res = await api.get<SubscriptionPlansResponse>(
        `${BASE_PATH}/plans`
      );
      return res.data;
    } catch (error) {
      throw normalizeError(error, 'تعذر جلب الباقات المتاحة');
    }
  },

  requestSubscription: async (
    payload: RequestSubscriptionPayload
  ): Promise<{
    success?: boolean;
    message?: string;
    data?: ShopSubscriptionApi;
  }> => {
    try {
      const res = await api.post(BASE_PATH, payload);
      return res.data;
    } catch (error) {
      throw normalizeError(error, 'فشل إرسال طلب الاشتراك');
    }
  },
};