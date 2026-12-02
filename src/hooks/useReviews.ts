import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  shopReviewsService,
  type CreateShopReviewPayload,
  type ListShopReviewsParams,
} from '../services/shopReviews';

export const shopReviewKeys = {
  all: ['shops', 'reviews'] as const,
  byShop: (shopId: string | number) =>
    [...shopReviewKeys.all, 'shop', String(shopId)] as const,
  list: (shopId: string | number, params?: ListShopReviewsParams) =>
    [...shopReviewKeys.byShop(shopId), 'list', params] as const,
  summary: (shopId: string | number) =>
    [...shopReviewKeys.byShop(shopId), 'summary'] as const,
  myReviews: (params?: ListShopReviewsParams) =>
    [...shopReviewKeys.all, 'me', params] as const,
};

export const useShopReviewsList = (
  shopId: string | number,
  params?: ListShopReviewsParams,
  enabled = true
) => {
  return useQuery({
    queryKey: shopReviewKeys.list(shopId, params),
    queryFn: () => shopReviewsService.listByShop(shopId, params),
    enabled: Boolean(shopId) && enabled,
  });
};

export const useShopReviewSummary = (
  shopId: string | number,
  enabled = true
) => {
  return useQuery({
    queryKey: shopReviewKeys.summary(shopId),
    queryFn: () => shopReviewsService.getSummaryByShop(shopId),
    enabled: Boolean(shopId) && enabled,
  });
};

export const useMyShopReviews = (
  params?: ListShopReviewsParams,
  enabled = true
) => {
  return useQuery({
    queryKey: shopReviewKeys.myReviews(params),
    queryFn: () => shopReviewsService.listMyReviews(params),
    enabled,
  });
};

export const useCreateShopReview = (shopId: string | number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateShopReviewPayload) =>
      shopReviewsService.createReview(shopId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: shopReviewKeys.byShop(shopId),
      });
      void queryClient.invalidateQueries({
        queryKey: shopReviewKeys.all,
      });
    },
  });
};