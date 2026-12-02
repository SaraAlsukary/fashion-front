import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  reviewsService,
  type ListReviewsParams,
} from '../../services/shop/reviewsService';

export const reviewKeys = {
  all: ['shop-owner', 'reviews'] as const,
  list: (params?: ListReviewsParams) =>
    [...reviewKeys.all, 'list', params] as const,
  summary: () => [...reviewKeys.all, 'summary'] as const,
  shopReviews: (shopId: string) => ['shops', shopId, 'reviews'] as const,
};

export const useShopReviews = (params?: ListReviewsParams) => {
  return useQuery({
    queryKey: reviewKeys.list(params),
    queryFn: () => reviewsService.listReviews(params),
  });
};

export const useReviewSummary = () => {
  return useQuery({
    queryKey: reviewKeys.summary(),
    queryFn: () => reviewsService.getReviewSummary(),
  });
};

export const useCreateShopReview = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      shopId,
      payload,
    }: {
      shopId: string;
      payload: CreateShopReviewPayload;
    }) => reviewsService.createShopReview(shopId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.all });
      queryClient.invalidateQueries({
        queryKey: reviewKeys.shopReviews(variables.shopId),
      });
    },
  });
};