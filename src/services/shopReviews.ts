import { api } from './api';

export interface ReviewAuthorApi {
  id?: string | number;
  name?: string;
  email?: string;
  avatar?: string | null;
}

export interface ShopReviewItemApi {
  id: string | number;
  shop_id?: string | number;
  shopId?: string | number;
  user_id?: string | number;
  userId?: string | number;
  rating: number | string;
  comment?: string | null;
  status?: string;
  created_at?: string;
  createdAt?: string;
  updated_at?: string;
  updatedAt?: string;
  user?: ReviewAuthorApi;
  customer?: ReviewAuthorApi;
  customerDisplayName?: string;
  customer_name?: string;
  customerName?: string;
}

export interface ShopReviewSummaryApi {
  totalReviews?: number;
  total_reviews?: number;
  averageRating?: number | string;
  average_rating?: number | string;
  ratingBreakdown?: Record<string, number>;
  rating_breakdown?: Record<string, number>;
  [key: string]: unknown;
}

export interface PaginationMetaApi {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListShopReviewsParams {
  page?: number;
  limit?: number;
  rating?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ShopReviewsListResponse {
  success?: boolean;
  message?: string;
  data: ShopReviewItemApi[];
  meta?: PaginationMetaApi;
}

export interface ShopReviewSummaryResponse {
  success?: boolean;
  message?: string;
  data: ShopReviewSummaryApi;
}

export interface CreateShopReviewPayload {
  rating: number;
  comment?: string;
}

export interface CreateShopReviewResponse {
  success?: boolean;
  message?: string;
  data?: ShopReviewItemApi;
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
      serverMessage || 'يرجى تسجيل الدخول أولاً لإتمام العملية.'
    );
  }

  if (status === 403) {
    return new Error(
      serverMessage || 'ليس لديك صلاحية للوصول إلى التقييمات.'
    );
  }

  if (status === 404) {
    return new Error(serverMessage || 'المتجر غير موجود.');
  }

  return new Error(serverMessage || fallbackMessage);
};

const buildCleanParams = (
  params?: ListShopReviewsParams
): Record<string, string | number> => {
  const clean: Record<string, string | number> = {};
  if (!params) return clean;
  if (params.page) clean.page = params.page;
  if (params.limit) clean.limit = params.limit;
  if (params.rating) clean.rating = params.rating;
  if (params.sortBy) clean.sortBy = params.sortBy;
  if (params.sortOrder) clean.sortOrder = params.sortOrder;
  return clean;
};

export const shopReviewsService = {
  listByShop: async (
    shopId: string | number,
    params?: ListShopReviewsParams
  ): Promise<ShopReviewsListResponse> => {
    try {
      const res = await api.get<ShopReviewsListResponse>(
        `/shops/${shopId}/reviews`,
        { params: buildCleanParams(params) }
      );
      return res.data;
    } catch (error) {
      throw normalizeError(error, 'تعذر جلب تقييمات المتجر');
    }
  },

  getSummaryByShop: async (
    shopId: string | number
  ): Promise<ShopReviewSummaryResponse> => {
    try {
      const res = await api.get<ShopReviewSummaryResponse>(
        `/shops/${shopId}/reviews/summary`
      );
      return res.data;
    } catch (error) {
      throw normalizeError(error, 'تعذر جلب ملخص تقييمات المتجر');
    }
  },

  createReview: async (
    shopId: string | number,
    payload: CreateShopReviewPayload
  ): Promise<CreateShopReviewResponse> => {
    try {
      const res = await api.post<CreateShopReviewResponse>(
        `/shops/${shopId}/reviews`,
        payload
      );
      return res.data;
    } catch (error) {
      throw normalizeError(error, 'تعذر إرسال التقييم');
    }
  },

  listMyReviews: async (
    params?: ListShopReviewsParams
  ): Promise<ShopReviewsListResponse> => {
    try {
      const res = await api.get<ShopReviewsListResponse>(
        '/users/me/reviews',
        { params: buildCleanParams(params) }
      );
      return res.data;
    } catch (error) {
      throw normalizeError(error, 'تعذر جلب تقييماتك السابقة');
    }
  },
};