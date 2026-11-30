import axios from 'axios';

export interface VisualSearchMatch {
  filename?: string;
  image_path?: string;
  image_id?: string | number;
  product_id: string | number;
  similarity_score: number;
  matching_features?: string[];
  differences?: string[];
  explanation?: string;
}

export interface VisualSearchErrorItem {
  product_id?: string | number;
  image_id?: string | number;
  filename?: string;
  code?: string;
  message?: string;
}

export interface VisualSearchResponse {
  success?: boolean;
  message?: string;
  partial?: boolean;
  code?: string;
  retry_after_seconds?: number;
  source?: string;
  stage?: string;
  total_candidates?: number;
  successful_comparisons?: number;
  failed_comparisons?: number;
  results: VisualSearchMatch[];
  errors?: VisualSearchErrorItem[];
  data?: {
    total_candidates?: number;
    successful_comparisons?: number;
    failed_comparisons?: number;
    results?: VisualSearchMatch[];
    errors?: VisualSearchErrorItem[];
  };
}

export const MIN_VISUAL_SIMILARITY_SCORE = 1; // نستبعد 0 تلقائياً
export const MAX_VISUAL_RESULTS = 40; // أعلى 40 نتيجة

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000',
});

/**
 * يستخرج قائمة المطابقات، ويستبعد similarity_score === 0،
 * ويجمع أعلى درجة لكل product_id، ثم يرتب تنازلياً ويعرض أعلى 40 نتيجة.
 */
export const normalizeVisualSearchMatches = (
  payload: VisualSearchResponse | null | undefined,
  options?: {
    minScore?: number;
    limit?: number;
  }
): VisualSearchMatch[] => {
  if (!payload) return [];

  const minScore = options?.minScore ?? MIN_VISUAL_SIMILARITY_SCORE;
  const limit = options?.limit ?? MAX_VISUAL_RESULTS;

  const rawList = Array.isArray(payload.results)
    ? payload.results
    : Array.isArray(payload.data?.results)
      ? payload.data.results
      : [];

  const bestByProduct = new Map<string, VisualSearchMatch>();

  for (const item of rawList) {
    const score = Number(item?.similarity_score ?? 0);
    if (!Number.isFinite(score) || score <= 0 || score < minScore) {
      continue;
    }

    const key = String(item.product_id ?? item.image_id ?? item.filename ?? '');
    if (!key) continue;

    const existing = bestByProduct.get(key);
    const existingScore = Number(existing?.similarity_score ?? -1);

    if (!existing || score > existingScore) {
      bestByProduct.set(key, {
        ...item,
        similarity_score: score,
      });
    }
  }

  return Array.from(bestByProduct.values())
    .sort((a, b) => Number(b.similarity_score) - Number(a.similarity_score))
    .slice(0, limit);
};

export const searchService = {
  searchByImage: async (
    imageFile: File,
    options?: {
      minScore?: number;
      limit?: number;
    }
  ): Promise<{
    raw: VisualSearchResponse;
    matches: VisualSearchMatch[];
  }> => {
    const formData = new FormData();
    formData.append('image', imageFile);

    const { data } = await apiClient.post<VisualSearchResponse>(
      '/api/v1/products/image-similarity-search',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );

    return {
      raw: data,
      matches: normalizeVisualSearchMatches(data, options),
    };
  },
};