import { api } from '../api';

export type ShopSubscriptionStatus =
  | 'PENDING'
  | 'ACTIVE'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED'
  | string;

export interface ShopSubscriptionItem {
  id: string | number;
  shopId?: string | number;
  shop_id?: string | number;
  planId?: string | number;
  plan_id?: string | number;
  status: ShopSubscriptionStatus;
  rejectionReason?: string | null;
  rejection_reason?: string | null;
  startDate?: string | null;
  start_date?: string | null;
  endDate?: string | null;
  end_date?: string | null;
  createdAt?: string;
  created_at?: string;
  shop?: {
    id?: string | number;
    name?: string;
    email?: string;
    phone?: string;
  };
  plan?: {
    id?: string | number;
    name?: string;
    price?: string | number;
    duration?: number;
    durationUnit?: string;
    duration_unit?: string;
  };
}

export interface ShopSubscriptionsQuery {
  page?: number;
  limit?: number;
  status?: string;
  planId?: string | number;
  shopId?: string | number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ShopSubscriptionsListResponse {
  success?: boolean;
  data: ShopSubscriptionItem[];
  meta?: PaginationMeta;
}

export interface ShopSubscriptionSingleResponse {
  success?: boolean;
  message?: string;
  data: ShopSubscriptionItem;
}

const BASE_PATH = '/admin/shop-subscriptions';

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

export const shopSubscriptionsService = {
  getShopSubscriptions: async (
    params: ShopSubscriptionsQuery = {}
  ): Promise<ShopSubscriptionsListResponse> => {
    try {
      const cleanParams: Record<string, unknown> = {};
      if (params.page !== undefined) cleanParams.page = params.page;
      if (params.limit !== undefined) cleanParams.limit = params.limit;
      if (params.status) cleanParams.status = params.status;
      if (params.planId !== undefined && params.planId !== '') {
        cleanParams.planId = params.planId;
      }
      if (params.shopId !== undefined && params.shopId !== '') {
        cleanParams.shopId = params.shopId;
      }

      const res = await api.get(BASE_PATH, { params: cleanParams });
      return res.data;
    } catch (error) {
      throw new Error(
        extractErrorMessage(error, 'تعذر جلب اشتراكات المتاجر')
      );
    }
  },

  getShopSubscriptionById: async (
    id: string | number
  ): Promise<ShopSubscriptionSingleResponse> => {
    try {
      const res = await api.get(`${BASE_PATH}/${id}`);
      return res.data;
    } catch (error) {
      throw new Error(
        extractErrorMessage(error, 'تعذر جلب تفاصيل الاشتراك')
      );
    }
  },

  approveSubscription: async (
    id: string | number
  ): Promise<ShopSubscriptionSingleResponse> => {
    try {
      const res = await api.patch(`${BASE_PATH}/${id}/approve`);
      return res.data;
    } catch (error) {
      throw new Error(
        extractErrorMessage(error, 'فشل الموافقة على الاشتراك')
      );
    }
  },

  rejectSubscription: async (
    id: string | number,
    rejectionReason?: string
  ): Promise<ShopSubscriptionSingleResponse> => {
    try {
      const body = rejectionReason?.trim()
        ? { rejectionReason: rejectionReason.trim() }
        : {};
      const res = await api.patch(`${BASE_PATH}/${id}/reject`, body);
      return res.data;
    } catch (error) {
      throw new Error(extractErrorMessage(error, 'فشل رفض الاشتراك'));
    }
  },

  cancelSubscription: async (
    id: string | number
  ): Promise<ShopSubscriptionSingleResponse> => {
    try {
      const res = await api.patch(`${BASE_PATH}/${id}/cancel`);
      return res.data;
    } catch (error) {
      throw new Error(extractErrorMessage(error, 'فشل إلغاء الاشتراك'));
    }
  },
};