import { api } from '../api';

export interface ShopProfile {
  id: string;
  name: string;
  description?: string | null;
  logo?: string | null;
  cover_image?: string | null;
  coverImage?: string | null;
  phone?: string | null;
  email?: string | null;
  status?: string;
  rejection_reason?: string | null;
  approved_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface UpdateShopPayload {
  name?: string;
  description?: string;
  phone?: string;
  email?: string;
  logo?: File | string | null;
  coverImage?: File | string | null;
  cover_image?: File | string | null;
}

export interface ShopApiResponse {
  success?: boolean;
  message?: string;
  data: ShopProfile;
}

interface ApiErrorLike {
  message?: string;
  response?: {
    status?: number;
    data?: {
      message?: string;
      error?: string;
      errors?: Array<{ message?: string }>;
    };
  };
}

const normalizeError = (error: unknown, fallbackMessage: string): Error => {
  const err = error as ApiErrorLike;
  const status = err?.response?.status;
  const firstValidationError = err?.response?.data?.errors?.[0]?.message;
  const serverMessage =
    firstValidationError ||
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    err?.message;

  if (status === 401) {
    return new Error(
      serverMessage || 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.'
    );
  }

  if (status === 403) {
    return new Error(
      serverMessage || 'ليس لديك صلاحية لتعديل بيانات المتجر.'
    );
  }

  if (status === 500) {
    return new Error(
      serverMessage || 'خطأ داخلي في السيرفر أثناء تحديث بيانات المتجر.'
    );
  }

  return new Error(serverMessage || fallbackMessage);
};

const normalizeImageUrl = (val?: File | string | null): string | undefined => {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed || trimmed.startsWith('data:')) return undefined;
  return trimmed;
};

const BASE_PATH = '/shop-owner/shop';

export const shopService = {
  getMyShop: async (): Promise<ShopApiResponse> => {
    try {
      const res = await api.get(BASE_PATH);
      return res.data;
    } catch (error) {
      throw normalizeError(error, 'تعذر جلب بيانات المتجر');
    }
  },

  updateMyShop: async (data: UpdateShopPayload): Promise<ShopApiResponse> => {
    try {
      const coverInput = data.coverImage ?? data.cover_image;
      const logoFile = data.logo instanceof File ? data.logo : null;
      const coverFile = coverInput instanceof File ? coverInput : null;
      const hasFiles = Boolean(logoFile || coverFile);

      if (hasFiles) {
        const formData = new FormData();

        if (data.name !== undefined && data.name.trim() !== '') {
          formData.append('name', data.name.trim());
        }
        if (data.description !== undefined) {
          formData.append('description', data.description.trim());
        }
        if (data.phone !== undefined && data.phone.trim() !== '') {
          formData.append('phone', data.phone.trim());
        }
        if (data.email !== undefined && data.email.trim() !== '') {
          formData.append('email', data.email.trim());
        }
        if (logoFile) {
          formData.append('logo', logoFile);
        }
        if (coverFile) {
          formData.append('coverImage', coverFile);
        }

        const res = await api.patch(BASE_PATH, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        return res.data;
      }

      const payload: Record<string, unknown> = {};

      if (data.name !== undefined && data.name.trim() !== '') {
        payload.name = data.name.trim();
      }
      if (data.description !== undefined) {
        payload.description = data.description.trim();
      }
      if (data.phone !== undefined && data.phone.trim() !== '') {
        payload.phone = data.phone.trim();
      }
      if (data.email !== undefined && data.email.trim() !== '') {
        payload.email = data.email.trim();
      }

      const logoUrl = normalizeImageUrl(data.logo);
      if (logoUrl !== undefined) {
        payload.logo = logoUrl;
      }

      const coverUrl = normalizeImageUrl(coverInput);
      if (coverUrl !== undefined) {
        payload.coverImage = coverUrl;
      }

      const res = await api.patch(BASE_PATH, payload);
      return res.data;
    } catch (error) {
      throw normalizeError(error, 'فشل تحديث بيانات المتجر');
    }
  },
};