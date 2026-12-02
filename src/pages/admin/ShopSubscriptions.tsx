import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Eye,
  Check,
  XCircle,
  Ban,
  ChevronLeft,
  ChevronRight,
  X,
  Store,
} from 'lucide-react';
import { useShopSubscriptions } from '../../hooks/admin/useShopSubscriptions';
import type { ShopSubscriptionItem } from '../../services/admin/shopSubscriptions';

const statusLabels: Record<string, string> = {
  PENDING: 'قيد الانتظار',
  ACTIVE: 'نشط',
  APPROVED: 'مقبول',
  REJECTED: 'مرفوض',
  CANCELLED: 'ملغى',
  EXPIRED: 'منتهي',
};

const statusClasses: Record<string, string> = {
  PENDING: 'bg-amber-100/90 text-amber-800',
  ACTIVE: 'bg-emerald-100/90 text-emerald-700',
  APPROVED: 'bg-emerald-100/90 text-emerald-700',
  REJECTED: 'bg-rose-100/90 text-rose-600',
  CANCELLED: 'bg-gray-200 text-gray-700',
  EXPIRED: 'bg-orange-100 text-orange-700',
};

const formatDate = (value?: string | null): string => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('ar-EG');
};

const ShopSubscriptions: React.FC = () => {
  const [page, setPage] = useState<number>(1);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [shopIdFilter, setShopIdFilter] = useState<string>('');
  const [planIdFilter, setPlanIdFilter] = useState<string>('');

  const {
    subscriptions,
    meta,
    isLoading,
    error,
    approveSubscription,
    rejectSubscription,
    cancelSubscription,
    isMutating,
  } = useShopSubscriptions({
    page,
    limit: 10,
    status: statusFilter || undefined,
    shopId: shopIdFilter.trim() || undefined,
    planId: planIdFilter.trim() || undefined,
  });

  const [viewingSub, setViewingSub] = useState<ShopSubscriptionItem | null>(
    null
  );
  const [rejectingSub, setRejectingSub] = useState<ShopSubscriptionItem | null>(
    null
  );
  const [rejectionReason, setRejectionReason] = useState('');
  const [cancellingSub, setCancellingSub] =
    useState<ShopSubscriptionItem | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewingSub(null);
        setRejectingSub(null);
        setCancellingSub(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleApprove = async (sub: ShopSubscriptionItem) => {
    try {
      await approveSubscription.mutateAsync(sub.id);
      toast.success('تمت الموافقة على الاشتراك بنجاح');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'فشل الموافقة على الاشتراك'
      );
    }
  };

  const openRejectModal = (sub: ShopSubscriptionItem) => {
    setRejectingSub(sub);
    setRejectionReason(sub.rejectionReason || sub.rejection_reason || '');
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingSub) return;
    try {
      await rejectSubscription.mutateAsync({
        id: rejectingSub.id,
        rejectionReason: rejectionReason.trim() || undefined,
      });
      toast.success('تم رفض الاشتراك');
      setRejectingSub(null);
      setRejectionReason('');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'فشل رفض الاشتراك'
      );
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancellingSub) return;
    try {
      await cancelSubscription.mutateAsync(cancellingSub.id);
      toast.success('تم إلغاء الاشتراك بنجاح');
      setCancellingSub(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'فشل إلغاء الاشتراك'
      );
    }
  };

  const totalPages = meta?.totalPages ?? 1;
  const totalCount = meta?.total ?? subscriptions.length;

  const pageNumbers = useMemo(
    () => Array.from({ length: totalPages }, (_, idx) => idx + 1),
    [totalPages]
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg md:text-xl font-bold text-gray-900">
          اشتراكات المتاجر
        </h1>
        <p className="text-xs md:text-sm text-gray-500 mt-0.5">
          الرئيسية &lt; اشتراكات المتاجر
        </p>
      </div>

      {/* فلاتر البحث */}
      <div className="flex flex-wrap items-center gap-3 pt-0.5">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="تصفية حسب الحالة"
          className="px-3.5 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg text-gray-700 focus:outline-none focus:border-brand cursor-pointer"
        >
          <option value="">جميع الحالات</option>
          <option value="PENDING">قيد الانتظار (PENDING)</option>
          <option value="ACTIVE">نشط (ACTIVE)</option>
          <option value="APPROVED">مقبول (APPROVED)</option>
          <option value="REJECTED">مرفوض (REJECTED)</option>
          <option value="CANCELLED">ملغى (CANCELLED)</option>
          <option value="EXPIRED">منتهي (EXPIRED)</option>
        </select>

        <input
          type="text"
          value={shopIdFilter}
          onChange={(e) => {
            setShopIdFilter(e.target.value);
            setPage(1);
          }}
          placeholder="رقم المتجر (Shop ID)"
          className="w-40 px-3.5 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg text-gray-700 placeholder-gray-400 focus:outline-none focus:border-brand"
        />

        <input
          type="text"
          value={planIdFilter}
          onChange={(e) => {
            setPlanIdFilter(e.target.value);
            setPage(1);
          }}
          placeholder="رقم الخطة (Plan ID)"
          className="w-40 px-3.5 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg text-gray-700 placeholder-gray-400 focus:outline-none focus:border-brand"
        />

        {(statusFilter || shopIdFilter || planIdFilter) && (
          <button
            type="button"
            onClick={() => {
              setStatusFilter('');
              setShopIdFilter('');
              setPlanIdFilter('');
              setPage(1);
            }}
            className="px-3.5 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
          >
            إعادة ضبط
          </button>
        )}
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-xs md:text-sm">
          {error instanceof Error
            ? error.message
            : 'تعذر تحميل اشتراكات المتاجر'}
        </div>
      )}

      {/* جدول اشتراكات المتاجر */}
      <div className="bg-surface-muted/70 rounded-xl border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse min-w-[740px]">
            <thead>
              <tr className="bg-gray-200/85 text-gray-800 text-xs md:text-sm font-semibold">
                <th className="py-3 px-4">العمليات</th>
                <th className="py-3 px-4">الحالة</th>
                <th className="py-3 px-4">تاريخ الانتهاء</th>
                <th className="py-3 px-4">تاريخ البدء</th>
                <th className="py-3 px-4">الخطة</th>
                <th className="py-3 px-4">المتجر</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-200/80 text-xs md:text-sm text-gray-700">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-sm text-gray-500">
                    جاري تحميل اشتراكات المتاجر...
                  </td>
                </tr>
              ) : subscriptions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-sm text-gray-500">
                    لا توجد اشتراكات مطابقة
                  </td>
                </tr>
              ) : (
                subscriptions.map((sub) => {
                  const statusUpper = String(sub.status || '').toUpperCase();
                  const badgeStyle =
                    statusClasses[statusUpper] || 'bg-gray-100 text-gray-700';
                  const label = statusLabels[statusUpper] || sub.status;
                  const shopName =
                    sub.shop?.name ||
                    `متجر #${sub.shopId ?? sub.shop_id ?? sub.id}`;
                  const planName =
                    sub.plan?.name ||
                    `خطة #${sub.planId ?? sub.plan_id ?? '—'}`;
                  const startVal = sub.startDate || sub.start_date;
                  const endVal = sub.endDate || sub.end_date;

                  const canApprove =
                    statusUpper === 'PENDING' || statusUpper === 'REJECTED';
                  const canReject =
                    statusUpper === 'PENDING' || statusUpper === 'ACTIVE';
                  const canCancel =
                    statusUpper === 'ACTIVE' ||
                    statusUpper === 'APPROVED' ||
                    statusUpper === 'PENDING';

                  return (
                    <tr
                      key={sub.id}
                      className="hover:bg-surface/80 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="inline-flex items-center justify-center gap-2.5 text-gray-800">
                          <button
                            type="button"
                            onClick={() => setViewingSub(sub)}
                            aria-label={`عرض اشتراك ${shopName}`}
                            title="عرض التفاصيل"
                            className="hover:text-brand transition-colors cursor-pointer"
                          >
                            <Eye className="w-[18px] h-[18px]" />
                          </button>

                          {canApprove && (
                            <button
                              type="button"
                              disabled={isMutating}
                              onClick={() => handleApprove(sub)}
                              aria-label={`الموافقة على اشتراك ${shopName}`}
                              title="موافقة"
                              className="text-emerald-700 hover:text-emerald-800 disabled:opacity-40 transition-colors cursor-pointer"
                            >
                              <Check className="w-[18px] h-[18px]" />
                            </button>
                          )}

                          {canReject && (
                            <button
                              type="button"
                              disabled={isMutating}
                              onClick={() => openRejectModal(sub)}
                              aria-label={`رفض اشتراك ${shopName}`}
                              title="رفض"
                              className="text-rose-600 hover:text-rose-700 disabled:opacity-40 transition-colors cursor-pointer"
                            >
                              <XCircle className="w-[18px] h-[18px]" />
                            </button>
                          )}

                          {canCancel && (
                            <button
                              type="button"
                              disabled={isMutating}
                              onClick={() => setCancellingSub(sub)}
                              aria-label={`إلغاء اشتراك ${shopName}`}
                              title="إلغاء"
                              className="text-gray-700 hover:text-gray-900 disabled:opacity-40 transition-colors cursor-pointer"
                            >
                              <Ban className="w-[18px] h-[18px]" />
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`inline-block min-w-[76px] px-3 py-1 rounded-md text-xs font-semibold ${badgeStyle}`}
                        >
                          {label}
                        </span>
                      </td>

                      <td className="py-3 px-4 font-medium text-gray-700">
                        {formatDate(endVal)}
                      </td>

                      <td className="py-3 px-4 font-medium text-gray-700">
                        {formatDate(startVal)}
                      </td>

                      <td className="py-3 px-4 font-medium text-gray-800">
                        {planName}
                      </td>

                      <td className="py-3 px-4">
                        <div className="inline-flex items-center justify-center gap-2 text-gray-800 font-medium">
                          <span>{shopName}</span>
                          <Store className="w-4 h-4 text-gray-500 shrink-0" />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* الترقيم */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 text-xs md:text-sm text-gray-700">
        <div className="flex items-center gap-1.5" dir="ltr">
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="الصفحة التالية"
            className="w-8 h-8 rounded-md border border-gray-300 bg-surface disabled:opacity-40 flex items-center justify-center hover:border-brand hover:text-brand transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {pageNumbers.map((pageNum) => {
            const isCurrent = page === pageNum;
            return (
              <button
                key={pageNum}
                type="button"
                onClick={() => setPage(pageNum)}
                className={`w-8 h-8 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-brand text-white border-brand'
                    : 'bg-surface text-gray-800 border-gray-300 hover:border-brand'
                }`}
              >
                {pageNum}
              </button>
            );
          })}

          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="الصفحة السابقة"
            className="w-8 h-8 rounded-md border border-gray-300 bg-surface disabled:opacity-40 flex items-center justify-center hover:border-brand hover:text-brand transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        <div className="text-gray-700 font-medium">
          صفحة {page} من {totalPages} (الإجمالي: {totalCount})
        </div>
      </div>

      {/* نافذة عرض التفاصيل */}
      {viewingSub && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-surface border border-gray-200 rounded-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-base font-bold text-gray-900">
                تفاصيل الاشتراك #{viewingSub.id}
              </h2>
              <button
                type="button"
                onClick={() => setViewingSub(null)}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs md:text-sm text-gray-700">
              <p>
                <span className="font-bold text-gray-900">المتجر: </span>
                {viewingSub.shop?.name ||
                  `#${viewingSub.shopId ?? viewingSub.shop_id ?? '—'}`}
              </p>
              <p>
                <span className="font-bold text-gray-900">الخطة: </span>
                {viewingSub.plan?.name ||
                  `#${viewingSub.planId ?? viewingSub.plan_id ?? '—'}`}
              </p>
              <p>
                <span className="font-bold text-gray-900">الحالة: </span>
                {statusLabels[String(viewingSub.status || '').toUpperCase()] ||
                  viewingSub.status}
              </p>
              <p>
                <span className="font-bold text-gray-900">تاريخ البدء: </span>
                {formatDate(viewingSub.startDate || viewingSub.start_date)}
              </p>
              <p>
                <span className="font-bold text-gray-900">
                  تاريخ الانتهاء:{' '}
                </span>
                {formatDate(viewingSub.endDate || viewingSub.end_date)}
              </p>
              {(viewingSub.rejectionReason || viewingSub.rejection_reason) && (
                <p className="text-rose-600">
                  <span className="font-bold">سبب الرفض: </span>
                  {viewingSub.rejectionReason || viewingSub.rejection_reason}
                </p>
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setViewingSub(null)}
                className="px-4 py-2 rounded-lg bg-gray-900 text-white text-xs font-semibold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة رفض الاشتراك */}
      {rejectingSub && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-surface border border-gray-200 rounded-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-gray-900">
                رفض الاشتراك #{rejectingSub.id}
              </h3>
              <button
                type="button"
                onClick={() => setRejectingSub(null)}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="space-y-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-gray-800">
                  سبب الرفض (اختياري)
                </label>
                <textarea
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="مثال: لم يتم التحقق من الدفع"
                  className="w-full px-3.5 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectingSub(null)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={rejectSubscription.isPending}
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {rejectSubscription.isPending ? 'جاري الرفض...' : 'تأكيد الرفض'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نافذة تأكيد إلغاء الاشتراك */}
      {cancellingSub && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-surface border border-gray-200 rounded-2xl w-full max-w-md p-5 space-y-4">
            <h3 className="text-base font-bold text-gray-900">
              تأكيد إلغاء الاشتراك #{cancellingSub.id}
            </h3>
            <p className="text-xs md:text-sm text-gray-600">
              هل أنت متأكد من إلغاء اشتراك{' '}
              <span className="font-bold text-gray-900">
                {cancellingSub.shop?.name || `#${cancellingSub.id}`}
              </span>
              ؟
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCancellingSub(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                disabled={cancelSubscription.isPending}
                onClick={handleConfirmCancel}
                className="px-4 py-2 rounded-lg bg-gray-900 hover:bg-gray-800 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {cancelSubscription.isPending
                  ? 'جاري الإلغاء...'
                  : 'تأكيد الإلغاء'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShopSubscriptions;