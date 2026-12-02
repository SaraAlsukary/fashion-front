import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  shopSubscriptionsService,
  type ShopSubscriptionsQuery,
} from '../../services/admin/shopSubscriptions';

export const shopSubscriptionKeys = {
  all: ['admin', 'shop-subscriptions'] as const,
  lists: () => [...shopSubscriptionKeys.all, 'list'] as const,
  list: (params: ShopSubscriptionsQuery) =>
    [...shopSubscriptionKeys.lists(), params] as const,
  details: () => [...shopSubscriptionKeys.all, 'detail'] as const,
  detail: (id: string | number) =>
    [...shopSubscriptionKeys.details(), String(id)] as const,
};

export const useShopSubscriptionsList = (
  params: ShopSubscriptionsQuery = {}
) => {
  return useQuery({
    queryKey: shopSubscriptionKeys.list(params),
    queryFn: () => shopSubscriptionsService.getShopSubscriptions(params),
  });
};

export const useShopSubscriptionDetails = (id?: string | number | null) => {
  return useQuery({
    queryKey: shopSubscriptionKeys.detail(id ?? ''),
    queryFn: () => shopSubscriptionsService.getShopSubscriptionById(id!),
    enabled: Boolean(id),
  });
};

export const useApproveShopSubscription = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) =>
      shopSubscriptionsService.approveSubscription(id),
    onSuccess: (_res, id) => {
      void queryClient.invalidateQueries({
        queryKey: shopSubscriptionKeys.lists(),
      });
      void queryClient.invalidateQueries({
        queryKey: shopSubscriptionKeys.detail(id),
      });
    },
  });
};

export const useRejectShopSubscription = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      rejectionReason,
    }: {
      id: string | number;
      rejectionReason?: string;
    }) => shopSubscriptionsService.rejectSubscription(id, rejectionReason),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({
        queryKey: shopSubscriptionKeys.lists(),
      });
      void queryClient.invalidateQueries({
        queryKey: shopSubscriptionKeys.detail(variables.id),
      });
    },
  });
};

export const useCancelShopSubscription = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) =>
      shopSubscriptionsService.cancelSubscription(id),
    onSuccess: (_res, id) => {
      void queryClient.invalidateQueries({
        queryKey: shopSubscriptionKeys.lists(),
      });
      void queryClient.invalidateQueries({
        queryKey: shopSubscriptionKeys.detail(id),
      });
    },
  });
};

export const useShopSubscriptions = (
  queryParams: ShopSubscriptionsQuery = {}
) => {
  const listQuery = useShopSubscriptionsList(queryParams);
  const approveMutation = useApproveShopSubscription();
  const rejectMutation = useRejectShopSubscription();
  const cancelMutation = useCancelShopSubscription();

  return {
    subscriptions: listQuery.data?.data ?? [],
    meta: listQuery.data?.meta,
    isLoading: listQuery.isLoading,
    isFetching: listQuery.isFetching,
    error: listQuery.error,
    refetch: listQuery.refetch,
    approveSubscription: approveMutation,
    rejectSubscription: rejectMutation,
    cancelSubscription: cancelMutation,
    isMutating:
      approveMutation.isPending ||
      rejectMutation.isPending ||
      cancelMutation.isPending,
  };
};