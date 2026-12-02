import { useQuery } from '@tanstack/react-query';
import {
    reportService,
    type ReportGroupBy,
    type ReportQueryParams,
    type ReportType,
} from '../../services/admin/reportService';

export const reportKeys = {
    all: ['admin', 'reports'] as const,
    byType: (type: ReportType, params?: ReportQueryParams) =>
        [...reportKeys.all, type, params] as const,
};

export const useAdminReport = (
    type: ReportType,
    params?: ReportQueryParams,
    enabled = true
) => {
    return useQuery({
        queryKey: reportKeys.byType(type, params),
        queryFn: () => reportService.getReportByType(type, params),
        enabled,
    });
};

export const useSalesReport = (
    params?: ReportQueryParams,
    enabled = true
) => useAdminReport('sales', params, enabled);

export const useOrdersReport = (
    params?: ReportQueryParams,
    enabled = true
) => useAdminReport('orders', params, enabled);

export const useSubscriptionsReport = (
    params?: ReportQueryParams,
    enabled = true
) => useAdminReport('subscriptions', params, enabled);

export const useShopsReport = (
    params?: ReportQueryParams,
    enabled = true
) => useAdminReport('shops', params, enabled);

export const useUsersReport = (
    params?: ReportQueryParams,
    enabled = true
) => useAdminReport('users', params, enabled);

export const DEFAULT_REPORT_GROUP_BY: Record<ReportType, ReportGroupBy> = {
    sales: 'day',
    orders: 'day',
    subscriptions: 'month',
    shops: 'month',
    users: 'month',
};