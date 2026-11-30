import { useMutation } from '@tanstack/react-query';
import {
  searchService,
  MAX_VISUAL_RESULTS,
  MIN_VISUAL_SIMILARITY_SCORE,
  type VisualSearchMatch,
  type VisualSearchResponse,
} from '../services/searchService';

export const searchKeys = {
  all: ['storefront', 'search'] as const,
  imageSearch: () => [...searchKeys.all, 'image'] as const,
};

export interface ImageSearchMutationVariables {
  file: File;
  minScore?: number;
  limit?: number;
}

export interface ImageSearchMutationResult {
  raw: VisualSearchResponse;
  matches: VisualSearchMatch[];
}

export const useImageSearch = (options?: {
  minScore?: number;
  limit?: number;
}) => {
  return useMutation<ImageSearchMutationResult, Error, ImageSearchMutationVariables>({
    mutationKey: searchKeys.imageSearch(),
    mutationFn: ({ file, minScore, limit }) =>
      searchService.searchByImage(file, {
        minScore: minScore ?? options?.minScore ?? MIN_VISUAL_SIMILARITY_SCORE,
        limit: limit ?? options?.limit ?? MAX_VISUAL_RESULTS,
      }),
  });
};

// alias اختياري إذا فضّلت استدعاء useSearch مباشرة
export const useSearch = useImageSearch;