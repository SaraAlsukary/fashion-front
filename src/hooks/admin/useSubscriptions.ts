import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  subscriptionService,
  type CreateSubscriptionPlanPayload,
  type PlanStatusNumber,
  type SubscriptionPlansQuery,
  type UpdateSubscriptionPlanPayload,
} from '../../services/admin/subscriptionService';

export const subscriptionKeys = {
  all: ['admin', 'subscription-plans'] as const,
  lists: () => [...subscriptionKeys.all, 'list'] as const,
  list: (params: SubscriptionPlansQuery) =>
    [...subscriptionKeys.lists(), params] as const,
  details: () => [...subscriptionKeys.all, 'detail'] as const,
  detail: (id: string | number) => [...subscriptionKeys.details(), String(id)] as const,
};

export const useSubscriptionPlans = (params: SubscriptionPlansQuery = {}) => {
  return useQuery({
    queryKey: subscriptionKeys.list(params),
    queryFn: () => subscriptionService.getPlans(params),
  });
};

export const useSubscriptionPlan = (id?: string | number | null) => {
  return useQuery({
    queryKey: subscriptionKeys.detail(id ?? ''),
    queryFn: () => subscriptionService.getPlanById(id!),
    enabled: Boolean(id),
  });
};

export const useCreateSubscriptionPlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSubscriptionPlanPayload) =>
      subscriptionService.createPlan(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: subscriptionKeys.lists() });
    },
  });
};

export const useUpdateSubscriptionPlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string | number;
      data: UpdateSubscriptionPlanPayload;
    }) => subscriptionService.updatePlan(id, data),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: subscriptionKeys.lists() });
      void queryClient.invalidateQueries({
        queryKey: subscriptionKeys.detail(variables.id),
      });
    },
  });
};

export const useSetSubscriptionPlanStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string | number;
      status: PlanStatusNumber;
    }) => subscriptionService.setPlanStatus(id, status),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({ queryKey: subscriptionKeys.lists() });
      void queryClient.invalidateQueries({
        queryKey: subscriptionKeys.detail(variables.id),
      });
    },
  });
};

export const useDeleteSubscriptionPlan = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => subscriptionService.deletePlan(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: subscriptionKeys.lists() });
    },
  });
};

// هوك مجمع لعمليات إدارة الخطط بالكامل
export const useSubscription = (queryParams: SubscriptionPlansQuery = {}) => {
  const plansQuery = useSubscriptionPlans(queryParams);
  const createPlan = useCreateSubscriptionPlan();
  const updatePlan = useUpdateSubscriptionPlan();
  const setPlanStatus = useSetSubscriptionPlanStatus();
  const deletePlan = useDeleteSubscriptionPlan();

  return {
    plans: plansQuery.data?.data ?? [],
    meta: plansQuery.data?.meta,
    isLoading: plansQuery.isLoading,
    isFetching: plansQuery.isFetching,
    error: plansQuery.error,
    refetch: plansQuery.refetch,
    createPlan,
    updatePlan,
    setPlanStatus,
    deletePlan,
    isMutating:
      createPlan.isPending ||
      updatePlan.isPending ||
      setPlanStatus.isPending ||
      deletePlan.isPending,
  };
};

// alias لتفادي أخطاء الإملاء في الاستدعاء
export const useSubsciption = useSubscription;