import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  ShoppingBag,
  Repeat,
  Store,
  Users,
  Calendar,
  RefreshCw,
  FileSpreadsheet,
} from 'lucide-react';
import {
  DEFAULT_REPORT_GROUP_BY,
  useAdminReport,
} from '../../hooks/admin/useReports';
import type {
  ReportDataPoint,
  ReportGroupBy,
  ReportType,
} from '../../services/admin/reportService';

interface ReportTabConfig {
  key: ReportType;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  isMonetary?: boolean;
}

const REPORT_TABS: ReportTabConfig[] = [
  {
    key: 'sales',
    label: 'تقرير المبيعات',
    description: 'إجمالي المبيعات والإيرادات خلال الفترة المحددة',
    icon: BarChart3,
    isMonetary: true,
  },
  {
    key: 'orders',
    label: 'تقرير الطلبات',
    description: 'حجم الطلبات وحالاتها وتوزيعها الزمني',
    icon: ShoppingBag,
  },
  {
    key: 'subscriptions',
    label: 'تقرير الاشتراكات',
    description: 'إحصاءات اشتراكات المتاجر وعوائد الباقات',
    icon: Repeat,
    isMonetary: true,
  },
  {
    key: 'shops',
    label: 'تقرير المتاجر',
    description: 'نمو المتاجر المسجلة وحالة نشاطها',
    icon: Store,
  },
  {
    key: 'users',
    label: 'تقرير المستخدمين',
    description: 'معدلات انضمام المستخدمين الجدد حسب الفترة',
    icon: Users,
  },
];

const getDefaultDateRange = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();
  return {
    startDate: `${year}-${month}-01`,
    endDate: `${year}-${month}-${String(lastDay).padStart(2, '0')}`,
  };
};

const extractRowsAndSummary = (
  rawData: unknown
): { rows: ReportDataPoint[]; summary: Record<string, unknown> } => {
  if (!rawData || typeof rawData !== 'object') {
    return { rows: [], summary: {} };
  }

  if (Array.isArray(rawData)) {
    return { rows: rawData as ReportDataPoint[], summary: {} };
  }

  const obj = rawData as Record<string, unknown>;
  const candidateArrays = [
    obj.items,
    obj.series,
    obj.rows,
    obj.breakdown,
    obj.data,
  ];
  const foundArray = candidateArrays.find((item) => Array.isArray(item));
  const rows = (foundArray as ReportDataPoint[]) ?? [];

  const summary =
    (obj.summary && typeof obj.summary === 'object'
      ? (obj.summary as Record<string, unknown>)
      : obj.totals && typeof obj.totals === 'object'
        ? (obj.totals as Record<string, unknown>)
        : {}) || {};

  return { rows, summary };
};

const formatCurrencyValue = (val: unknown) => {
  const num = Number(val ?? 0);
  const safeNum = Number.isNaN(num) ? 0 : num;
  return (
    <span className="inline-flex items-baseline gap-1" dir="ltr">
      <span>ل.س</span>
      <span>{safeNum.toLocaleString('en-US')}</span>
    </span>
  );
};

const Reports: React.FC = () => {
  const defaultRange = useMemo(() => getDefaultDateRange(), []);

  const [activeType, setActiveType] = useState<ReportType>('sales');
  const [startDate, setStartDate] = useState<string>(defaultRange.startDate);
  const [endDate, setEndDate] = useState<string>(defaultRange.endDate);
  const [groupBy, setGroupBy] = useState<ReportGroupBy>(
    DEFAULT_REPORT_GROUP_BY.sales
  );

  const handleSelectTab = (type: ReportType) => {
    setActiveType(type);
    setGroupBy(DEFAULT_REPORT_GROUP_BY[type]);
  };

  const currentTabConfig =
    REPORT_TABS.find((t) => t.key === activeType) ?? REPORT_TABS[0];

  const reportQuery = useAdminReport(activeType, {
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    groupBy,
  });

  const { rows, summary } = useMemo(
    () => extractRowsAndSummary(reportQuery.data?.data),
    [reportQuery.data]
  );

  const computedTotalCount = useMemo(() => {
    if (typeof summary.totalCount === 'number') return summary.totalCount;
    if (typeof summary.total_count === 'number') return summary.total_count;
    return rows.reduce(
      (acc, item) => acc + (Number(item.count ?? item.totalCount ?? 0) || 0),
      0
    );
  }, [summary, rows]);

  const computedTotalAmount = useMemo(() => {
    const raw =
      summary.totalAmount ??
      summary.total_amount ??
      summary.totalRevenue ??
      summary.total_revenue ??
      summary.totalSales ??
      summary.total_sales;
    if (raw !== undefined && raw !== null && !Number.isNaN(Number(raw))) {
      return Number(raw);
    }
    return rows.reduce(
      (acc, item) =>
        acc +
        (Number(item.total ?? item.amount ?? item.revenue ?? 0) || 0),
      0
    );
  }, [summary, rows]);

  const maxBarValue = useMemo(() => {
    const values = rows.map((r) =>
      currentTabConfig.isMonetary
        ? Number(r.total ?? r.amount ?? r.revenue ?? 0) || 0
        : Number(r.count ?? r.total ?? 0) || 0
    );
    return Math.max(1, ...values);
  }, [rows, currentTabConfig.isMonetary]);

  const handleExportCsv = () => {
    if (rows.length === 0) return;
    const headers = ['الفترة', 'العدد', 'القيمة'];
    const csvLines = [
      headers.join(','),
      ...rows.map((r, index) => {
        const period = String(
          r.label ?? r.period ?? r.date ?? r.bucket ?? `#${index + 1}`
        ).replace(/,/g, ' ');
        const count = Number(r.count ?? 0) || 0;
        const amount = Number(r.total ?? r.amount ?? r.revenue ?? 0) || 0;
        return `"${period}",${count},${amount}`;
      }),
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `${activeType}-report-${startDate || 'all'}-to-${endDate || 'all'}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* العنوان والإجراءات */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-brand-ink">
            التقارير والإحصاءات
          </h1>
          <p className="text-xs md:text-sm text-brand-charcoal mt-0.5">
            {currentTabConfig.description}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void reportQuery.refetch()}
            className="px-3.5 py-2 rounded-xl border border-brand-neutral bg-surface hover:bg-surface-muted text-xs md:text-sm font-semibold text-brand-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw
              className={`w-4 h-4 ${reportQuery.isFetching ? 'animate-spin' : ''}`}
            />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={rows.length === 0}
            className="px-4 py-2 rounded-xl bg-brand hover:bg-brand-dark text-white text-xs md:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>تصدير CSV</span>
          </button>
        </div>
      </div>

      {/* تبويبات أنواع التقارير */}
      <div className="flex flex-wrap items-center gap-2 border-b border-brand-neutral pb-3">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = tab.key === activeType;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleSelectTab(tab.key)}
              className={`px-4 py-2 rounded-xl text-xs md:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${isActive
                  ? 'bg-brand text-white shadow-xs'
                  : 'bg-surface text-brand-charcoal border border-brand-neutral hover:border-brand'
                }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* فلاتر التاريخ والتجميع */}
      <div className="rounded-2xl border border-brand-neutral bg-surface p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1">
          <label className="block text-xs font-bold text-brand-ink">
            من تاريخ
          </label>
          <div className="relative flex items-center">
            <Calendar className="w-4 h-4 text-brand-charcoal/70 right-3 absolute pointer-events-none" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full pr-9 pl-3 py-2 text-xs md:text-sm rounded-xl border border-brand-neutral bg-surface-muted/40 focus:outline-none focus:border-brand"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-brand-ink">
            إلى تاريخ
          </label>
          <div className="relative flex items-center">
            <Calendar className="w-4 h-4 text-brand-charcoal/70 right-3 absolute pointer-events-none" />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full pr-9 pl-3 py-2 text-xs md:text-sm rounded-xl border border-brand-neutral bg-surface-muted/40 focus:outline-none focus:border-brand"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-brand-ink">
            التجميع الزمني
          </label>
          <select
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as ReportGroupBy)}
            className="w-full px-3 py-2 text-xs md:text-sm rounded-xl border border-brand-neutral bg-surface-muted/40 focus:outline-none focus:border-brand cursor-pointer"
          >
            <option value="day">يومي (Day)</option>
            <option value="week">أسبوعي (Week)</option>
            <option value="month">شهري (Month)</option>
          </select>
        </div>
      </div>

      {/* بطاقات الملخص */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-brand-neutral bg-surface p-5 space-y-1">
          <p className="text-xs font-semibold text-brand-charcoal">
            إجمالي العدد / السجلات
          </p>
          <p className="text-2xl font-extrabold text-brand-ink">
            {computedTotalCount.toLocaleString('en-US')}
          </p>
        </div>

        {currentTabConfig.isMonetary && (
          <div className="rounded-2xl border border-brand-neutral bg-surface p-5 space-y-1">
            <p className="text-xs font-semibold text-brand-charcoal">
              إجمالي القيمة المالية
            </p>
            <div className="text-2xl font-extrabold text-brand">
              {formatCurrencyValue(computedTotalAmount)}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-brand-neutral bg-surface p-5 space-y-1">
          <p className="text-xs font-semibold text-brand-charcoal">
            عدد الفترات الظاهرة
          </p>
          <p className="text-2xl font-extrabold text-brand-ink">
            {rows.length.toLocaleString('en-US')}
          </p>
        </div>
      </div>

      {/* حالة التحميل أو الخطأ أو البيانات */}
      {reportQuery.isLoading ? (
        <div className="rounded-2xl border border-brand-neutral bg-surface p-6 space-y-3 animate-pulse">
          <div className="h-5 w-48 bg-surface-muted rounded" />
          <div className="h-36 w-full bg-surface-muted/70 rounded-xl" />
        </div>
      ) : reportQuery.isError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-8 text-center space-y-3">
          <p className="text-sm font-bold text-rose-700">
            {reportQuery.error instanceof Error
              ? reportQuery.error.message
              : 'تعذر تحميل التقرير'}
          </p>
          <button
            type="button"
            onClick={() => void reportQuery.refetch()}
            className="px-4 py-2 rounded-xl bg-brand text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-brand-neutral bg-surface-muted/40 p-10 text-center text-xs md:text-sm text-brand-charcoal">
          لا توجد بيانات تقرير متاحة ضمن الفلاتر المحددة حالياً
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* مخطط أشرطة مبسط */}
          <div className="lg:col-span-5 rounded-2xl border border-brand-neutral bg-surface p-5 space-y-4">
            <h2 className="text-sm md:text-base font-bold text-brand-ink">
              التوزيع الزمني ({currentTabConfig.label})
            </h2>
            <div className="space-y-3">
              {rows.map((row, idx) => {
                const label = String(
                  row.label ?? row.period ?? row.date ?? row.bucket ?? `#${idx + 1}`
                );
                const val = currentTabConfig.isMonetary
                  ? Number(row.total ?? row.amount ?? row.revenue ?? 0) || 0
                  : Number(row.count ?? row.total ?? 0) || 0;
                const widthPercent = Math.min(
                  100,
                  Math.max(4, Math.round((val / maxBarValue) * 100))
                );

                return (
                  <div key={`${label}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-brand-ink" dir="ltr">
                        {label}
                      </span>
                      <span className="font-bold text-brand" dir="ltr">
                        {currentTabConfig.isMonetary
                          ? formatCurrencyValue(val)
                          : val.toLocaleString('en-US')}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand transition-all duration-300"
                        style={{ width: `${widthPercent}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* جدول التفاصيل */}
          <div className="lg:col-span-7 rounded-2xl border border-brand-neutral bg-surface overflow-hidden">
            <div className="px-5 py-3.5 border-b border-brand-neutral bg-surface-muted/50">
              <h2 className="text-sm md:text-base font-bold text-brand-ink">
                تفاصيل التقرير
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs md:text-sm">
                <thead className="bg-surface-muted/70 text-brand-charcoal border-b border-brand-neutral">
                  <tr>
                    <th className="py-3 px-4 font-bold">الفترة</th>
                    <th className="py-3 px-4 font-bold">العدد</th>
                    {currentTabConfig.isMonetary && (
                      <th className="py-3 px-4 font-bold">القيمة</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-neutral/60">
                  {rows.map((row, idx) => {
                    const period = String(
                      row.label ??
                      row.period ??
                      row.date ??
                      row.bucket ??
                      `#${idx + 1}`
                    );
                    const count = Number(row.count ?? 0) || 0;
                    const amount =
                      Number(row.total ?? row.amount ?? row.revenue ?? 0) || 0;

                    return (
                      <tr
                        key={`${period}-${idx}`}
                        className="hover:bg-surface-muted/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-semibold text-brand-ink" dir="ltr">
                          {period}
                        </td>
                        <td className="py-3 px-4 text-brand-charcoal">
                          {count.toLocaleString('en-US')}
                        </td>
                        {currentTabConfig.isMonetary && (
                          <td className="py-3 px-4 font-bold text-brand">
                            {formatCurrencyValue(amount)}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Reports;