import { api } from '../api';

// ============================================================================
// الأنواع والواجهات (Interfaces & Types)
// ============================================================================

export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'HIDDEN' | 'ARCHIVED' | string;
export type SortOrder = 'asc' | 'desc';

export const MAX_IMAGE_PATH_LENGTH = 500;

export interface ProductImageInput {
    image: string;
    isPrimary?: boolean;
    sortOrder?: number;
}

export interface ProductImage extends ProductImageInput {
    id: string | number;
}

export interface ProductVariantInput {
    colorId: string | number;
    sizeId: string | number;
    price: number;
    salePrice?: number | null;
    sku?: string;
    stock?: number;
}

export interface ProductVariant extends ProductVariantInput {
    id: string | number;
}

export interface Product {
    id: string | number;
    name: string;
    description?: string | null;
    categoryId: string | number;
    brandId?: string | number | null;
    price: number;
    salePrice?: number | null;
    status: ProductStatus;
    images?: ProductImage[];
    variants?: ProductVariant[];
    createdAt?: string;
    updatedAt?: string;
}

export interface ListProductsParams {
    page?: number;
    limit?: number;
    search?: string;
    status?: ProductStatus;
    sortBy?: string;
    sortOrder?: SortOrder;
}

export interface CreateProductPayload {
    name: string;
    description?: string;
    categoryId: string | number;
    brandId?: string | number | null;
    price: number;
    salePrice?: number | null;
    status?: ProductStatus;
    images?: ProductImageInput[];
    variants?: ProductVariantInput[];
}

export type UpdateProductPayload = Partial<CreateProductPayload>;

export interface UpdateProductStatusPayload {
    status: ProductStatus;
}

export type UpdateProductImagePayload = Partial<ProductImageInput>;
export type UpdateProductVariantPayload = Partial<ProductVariantInput>;

export interface PaginationMeta {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

export interface ApiResponse<T> {
    success?: boolean;
    message?: string;
    data: T;
    meta?: PaginationMeta;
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

// ============================================================================
// توحيد معالجة الأخطاء وتطبيع الصور والمتغيرات (بدون أي صورة افتراضية)
// ============================================================================

const isValidImagePath = (value: string): boolean => {
    if (!value) return false;
    if (value.startsWith('data:')) return false;
    return value.length <= MAX_IMAGE_PATH_LENGTH;
};

/**
 * يضبط مصفوفة الصور بحيث:
 * - يستبعد أي عنصر فارغ أو base64 أو أطول من 500 حرف (بدون إضافة أي صورة افتراضية)
 * - يجعل أول صورة في المصفوفة هي الأساسية (isPrimary: true)
 * - يجعل بقية الصور غير أساسية (isPrimary: false) ويرتب sortOrder تصاعدياً
 */
export const normalizeProductImages = (
    images?: ProductImageInput[]
): ProductImageInput[] => {
    if (!Array.isArray(images) || images.length === 0) {
        return [];
    }

    const validImages = images
        .map((item) => ({
            ...item,
            image: typeof item?.image === 'string' ? item.image.trim() : '',
        }))
        .filter((item) => isValidImagePath(item.image));

    if (validImages.length === 0) {
        return [];
    }

    const explicitPrimaryIndex = validImages.findIndex((img) => img.isPrimary === true);
    const orderedImages = [...validImages];

    if (explicitPrimaryIndex > 0) {
        const [primaryItem] = orderedImages.splice(explicitPrimaryIndex, 1);
        orderedImages.unshift(primaryItem);
    }

    return orderedImages.map((img, index) => ({
        image: img.image,
        isPrimary: index === 0,
        sortOrder: index,
    }));
};

const sanitizeVariants = (
    variants?: ProductVariantInput[]
): Omit<ProductVariantInput, 'stock'>[] | undefined => {
    if (!Array.isArray(variants)) {
        return undefined;
    }

    return variants.map((variant) => {
        const { stock: _ignoredStock, ...cleanVariant } = variant;
        return cleanVariant;
    });
};

const normalizeError = (error: unknown, fallbackMessage: string): Error => {
    const err = error as ApiErrorLike;
    const status = err?.response?.status;
    const serverMessage =
        err?.response?.data?.message ??
        err?.response?.data?.error ??
        err?.message;

    if (status === 401) {
        return new Error(serverMessage || 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.');
    }

    if (status === 403) {
        return new Error(serverMessage || 'ليس لديك صلاحية لتنفيذ هذا الإجراء على المنتجات.');
    }

    if (status === 404) {
        return new Error(serverMessage || 'المنتج أو العنصر المطلوب غير موجود.');
    }

    if (status === 409) {
        return new Error(serverMessage || 'يوجد تعارض في البيانات (مثل تكرار رمز SKU).');
    }

    if (status === 429) {
        return new Error(
            serverMessage || 'تم تجاوز عدد الطلبات المسموحة، يرجى الانتظار قليلاً.'
        );
    }

    return new Error(serverMessage || fallbackMessage);
};

const BASE_PATH = '/shop-owner/products';

// ============================================================================
// خدمة التحكم بالمنتجات (Products, Images, Variants)
// ============================================================================

export const productService = {
    // --- المنتجات ---
    listProducts: async (params?: ListProductsParams): Promise<ApiResponse<Product[]>> => {
        try {
            const res = await api.get(BASE_PATH, { params });
            return res.data;
        } catch (error) {
            throw normalizeError(error, 'تعذر جلب قائمة المنتجات');
        }
    },

    getProduct: async (productId: string | number): Promise<ApiResponse<Product>> => {
        try {
            const res = await api.get(`${BASE_PATH}/${productId}`);
            return res.data;
        } catch (error) {
            throw normalizeError(error, 'تعذر جلب تفاصيل المنتج');
        }
    },

    createProduct: async (data: CreateProductPayload): Promise<ApiResponse<Product>> => {
        try {
            const cleanVariants = sanitizeVariants(data.variants);
            const payload = {
                name: data.name,
                description: data.description,
                categoryId: data.categoryId,
                brandId: data.brandId ?? null,
                price: data.price,
                salePrice: data.salePrice ?? null,
                status: data.status,
                images: normalizeProductImages(data.images),
                ...(cleanVariants !== undefined ? { variants: cleanVariants } : {}),
            };
            const res = await api.post(BASE_PATH, payload);
            return res.data;
        } catch (error) {
            throw normalizeError(error, 'فشل إضافة المنتج');
        }
    },

    updateProduct: async (
        productId: string | number,
        data: UpdateProductPayload
    ): Promise<ApiResponse<Product>> => {
        try {
            const cleanVariants = sanitizeVariants(data.variants);
            const payload = {
                ...data,
                ...(data.images !== undefined
                    ? { images: normalizeProductImages(data.images) }
                    : {}),
                ...(cleanVariants !== undefined ? { variants: cleanVariants } : {}),
            };
            const res = await api.patch(`${BASE_PATH}/${productId}`, payload);
            return res.data;
        } catch (error) {
            throw normalizeError(error, 'فشل تحديث بيانات المنتج');
        }
    },

    archiveProduct: async (productId: string | number): Promise<ApiResponse<null>> => {
        try {
            const res = await api.delete(`${BASE_PATH}/${productId}`);
            return res.data;
        } catch (error) {
            throw normalizeError(error, 'فشل أرشفة/حذف المنتج');
        }
    },

    updateProductStatus: async (
        productId: string | number,
        data: UpdateProductStatusPayload
    ): Promise<ApiResponse<Product>> => {
        try {
            const res = await api.patch(`${BASE_PATH}/${productId}/status`, data);
            return res.data;
        } catch (error) {
            throw normalizeError(error, 'فشل تحديث حالة المنتج');
        }
    },

    // --- صور المنتج ---
    addProductImage: async (
        productId: string | number,
        data: ProductImageInput
    ): Promise<ApiResponse<ProductImage>> => {
        try {
            const trimmedImage = data.image?.trim() ?? '';
            if (!isValidImagePath(trimmedImage)) {
                throw new Error(
                    `مسار الصورة غير صالح أو يتجاوز ${MAX_IMAGE_PATH_LENGTH} حرف أو بصيغة Base64.`
                );
            }
            const payload: ProductImageInput = {
                ...data,
                image: trimmedImage,
                isPrimary: Boolean(data.isPrimary),
            };
            const res = await api.post(`${BASE_PATH}/${productId}/images`, payload);
            return res.data;
        } catch (error) {
            throw normalizeError(error, 'فشل إضافة صورة للمنتج');
        }
    },

    updateProductImage: async (
        productId: string | number,
        imageId: string | number,
        data: UpdateProductImagePayload
    ): Promise<ApiResponse<ProductImage>> => {
        try {
            const trimmedImage = data.image?.trim();
            if (trimmedImage !== undefined && !isValidImagePath(trimmedImage)) {
                throw new Error(
                    `مسار الصورة غير صالح أو يتجاوز ${MAX_IMAGE_PATH_LENGTH} حرف أو بصيغة Base64.`
                );
            }
            const payload: UpdateProductImagePayload = {
                ...data,
                ...(trimmedImage !== undefined ? { image: trimmedImage } : {}),
            };
            const res = await api.patch(`${BASE_PATH}/${productId}/images/${imageId}`, payload);
            return res.data;
        } catch (error) {
            throw normalizeError(error, 'فشل تحديث صورة المنتج');
        }
    },

    deleteProductImage: async (
        productId: string | number,
        imageId: string | number
    ): Promise<ApiResponse<null>> => {
        try {
            const res = await api.delete(`${BASE_PATH}/${productId}/images/${imageId}`);
            return res.data;
        } catch (error) {
            throw normalizeError(error, 'فشل حذف صورة المنتج');
        }
    },

    // --- متغيرات المنتج (Variants) ---
    addProductVariant: async (
        productId: string | number,
        data: ProductVariantInput
    ): Promise<ApiResponse<ProductVariant>> => {
        try {
            const cleanVariant = sanitizeVariants([data])?.[0] ?? data;
            const res = await api.post(`${BASE_PATH}/${productId}/variants`, cleanVariant);
            return res.data;
        } catch (error) {
            throw normalizeError(error, 'فشل إضافة متغير للمنتج');
        }
    },

    updateProductVariant: async (
        productId: string | number,
        variantId: string | number,
        data: UpdateProductVariantPayload
    ): Promise<ApiResponse<ProductVariant>> => {
        try {
            const cleanVariant = sanitizeVariants([data as ProductVariantInput])?.[0] ?? data;
            const res = await api.patch(`${BASE_PATH}/${productId}/variants/${variantId}`, cleanVariant);
            return res.data;
        } catch (error) {
            throw normalizeError(error, 'فشل تحديث متغير المنتج');
        }
    },

    deleteProductVariant: async (
        productId: string | number,
        variantId: string | number
    ): Promise<ApiResponse<null>> => {
        try {
            const res = await api.delete(`${BASE_PATH}/${productId}/variants/${variantId}`);
            return res.data;
        } catch (error) {
            throw normalizeError(error, 'فشل حذف متغير المنتج');
        }
    },
};