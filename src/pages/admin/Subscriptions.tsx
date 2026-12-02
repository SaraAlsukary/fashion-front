import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Eye,
  Trash2,
  SquarePen,
  Search,
  Plus,
  Repeat,
  ChevronLeft,
  ChevronRight,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useSubscription } from '../../hooks/admin/useSubscriptions';
import type {
  DurationUnit,
  PlanStatusNumber,
  SubscriptionPlan,
} from '../../services/admin/subscriptionService';

const durationUnitArabic: Record<DurationUnit, string> = {
  DAY: 'يوم',
  WEEK: 'أسبوع',
  MONTH: 'شهر',
  YEAR: 'سنة',
};

const formatPlanDuration = (plan: SubscriptionPlan): string => {
  const unit = (plan.duration_unit || plan.durationUnit || 'MONTH') as DurationUnit;
  const unitLabel = durationUnitArabic[unit] ?? unit;
  return `${plan.duration} ${unitLabel}`;
};

const formatPlanPrice = (price: string | number): string => {
  const num = Number(price) * 16000;
  if (!Number.isFinite(num)) return String(price);
  return `${num.toLocaleString('en-US')} ل.س`;
};

const Subscriptions: React.FC = () => {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const limit = 10;

  const {
    plans,
    meta,
    isLoading,
    error,
    createPlan,
    updatePlan,
    setPlanStatus,
    deletePlan,
  } = useSubscription({
    page,
    limit,
    search: appliedSearch || undefined,
    status: statusFilter !== '' ? Number(statusFilter) : undefined,
  });

  // حالات النوافذ
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [viewingPlan, setViewingPlan] = useState<SubscriptionPlan | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<SubscriptionPlan | null>(null);

  // حقول النموذج
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('1');
  const [durationUnit, setDurationUnit] = useState<DurationUnit>('MONTH');
  const [status, setStatus] = useState<PlanStatusNumber>(1);
  const [featuresText, setFeaturesText] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFormModalOpen(false);
        setEditingPlan(null);
        setViewingPlan(null);
        setDeletingPlan(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openCreateModal = () => {
    setEditingPlan(null);
    setName('');
    setDescription('');
    setPrice('');
    setDuration('1');
    setDurationUnit('MONTH');
    setStatus(1);
    setFeaturesText('');
    setIsFormModalOpen(true);
  };

  const openEditModal = (plan: SubscriptionPlan) => {
    setEditingPlan(plan);
    setName(plan.name || '');
    setDescription(plan.description || '');
    setPrice(plan.price !== undefined ? String(plan.price) : '');
    setDuration(plan.duration !== undefined ? String(plan.duration) : '1');
    setDurationUnit(
      (plan.duration_unit || plan.durationUnit || 'MONTH') as DurationUnit
    );
    setStatus(plan.status === 0 ? 0 : 1);
    setFeaturesText(Array.isArray(plan.features) ? plan.features.join('\n') : '');
    setIsFormModalOpen(true);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('يرجى إدخال اسم الخطة');
      return;
    }

    const numericPrice = Number(price);
    const numericDuration = Number(duration);

    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      toast.error('يرجى إدخال سعر صحيح');
      return;
    }

    if (!Number.isInteger(numericDuration) || numericDuration < 1) {
      toast.error('يرجى إدخال مدة صحيحة (رقم صحيح أكبر من 0)');
      return;
    }

    const parsedFeatures = featuresText
      .split(/\r?\n|,/)
      .map((f) => f.trim())
      .filter(Boolean);

    try {
      if (editingPlan) {
        await updatePlan.mutateAsync({
          id: editingPlan.id,
          data: {
            name: name.trim(),
            description: description.trim() || undefined,
            price: numericPrice,
            duration: numericDuration,
            durationUnit,
            features: parsedFeatures,
          },
        });

        if (editingPlan.status !== status) {
          await setPlanStatus.mutateAsync({
            id: editingPlan.id,
            status,
          });
        }

        toast.success('تم تحديث خطة الاشتراك بنجاح');
      } else {
        await createPlan.mutateAsync({
          name: name.trim(),
          description: description.trim() || undefined,
          price: numericPrice,
          duration: numericDuration,
          durationUnit,
          features: parsedFeatures,
          status,
        });
        toast.success('تم إضافة خطة الاشتراك بنجاح');
      }

      setIsFormModalOpen(false);
      setEditingPlan(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'تعذر حفظ خطة الاشتراك'
      );
    }
  };

  const handleToggleStatus = async (plan: SubscriptionPlan) => {
    const nextStatus: PlanStatusNumber = plan.status === 1 ? 0 : 1;
    try {
      await setPlanStatus.mutateAsync({ id: plan.id, status: nextStatus });
      toast.success(
        nextStatus === 1 ? 'تم تفعيل الخطة' : 'تم تعطيل الخطة'
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'تعذر تغيير حالة الخطة'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingPlan) return;
    try {
      await deletePlan.mutateAsync(deletingPlan.id);
      toast.success('تم حذف خطة الاشتراك بنجاح');
      setDeletingPlan(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'تعذر حذف خطة الاشتراك'
      );
    }
  };

  const totalPages = meta?.totalPages ?? 1;
  const totalCount = meta?.total ?? plans.length;

  const pageNumbers = useMemo(() => {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }, [totalPages]);

  const isSaving =
    createPlan.isPending || updatePlan.isPending || setPlanStatus.isPending;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg md:text-xl font-bold text-gray-900">
          ادارة خطط الاشتراك
        </h1>
        <p className="text-xs md:text-sm text-gray-500 mt-0.5">
          الرئيسية &lt; خطط الاشتراك
        </p>
      </div>

      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-wrap items-center gap-3 pt-0.5"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              if (!e.target.value.trim()) {
                setAppliedSearch('');
                setPage(1);
              }
            }}
            placeholder="البحث عن خطة اشتراك"
            className="w-full pr-10 pl-4 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg text-gray-700 placeholder-gray-400 focus:outline-none focus:border-brand transition-colors"
          />
        </div>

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
          <option value="1">نشط</option>
          <option value="0">غير نشط</option>
        </select>

        <button
          type="submit"
          className="px-6 py-2 rounded-lg bg-brand hover:bg-brand-dark text-white text-xs md:text-sm font-semibold transition-colors cursor-pointer shrink-0"
        >
          بحث
        </button>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-5 py-2 rounded-lg bg-brand hover:bg-brand-dark text-white text-xs md:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>اضافة خطة</span>
        </button>
      </form>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-xs md:text-sm">
          {error instanceof Error ? error.message : 'تعذر تحميل الخطط'}
        </div>
      )}

      <div className="bg-surface-muted/70 rounded-xl border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-center border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-gray-200/85 text-gray-800 text-xs md:text-sm font-semibold">
                <th className="py-3 px-4">العمليات</th>
                <th className="py-3 px-4">الحالة</th>
                <th className="py-3 px-4">المدة</th>
                <th className="py-3 px-4">السعر</th>
                <th className="py-3 px-4">اسم الخطة</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-200/80 text-xs md:text-sm text-gray-700">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-sm text-gray-500">
                    جاري تحميل خطط الاشتراك...
                  </td>
                </tr>
              ) : plans.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-sm text-gray-500">
                    لا توجد خطط اشتراك مطابقة
                  </td>
                </tr>
              ) : (
                plans.map((plan) => {
                  const isActive = plan.status === 1;
                  return (
                    <tr
                      key={plan.id}
                      className="hover:bg-surface/80 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="inline-flex items-center justify-center gap-3.5 text-gray-800">
                          <button
                            type="button"
                            onClick={() => setViewingPlan(plan)}
                            aria-label={`عرض ${plan.name}`}
                            className="hover:text-brand transition-colors cursor-pointer"
                          >
                            <Eye className="w-[18px] h-[18px]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingPlan(plan)}
                            aria-label={`حذف ${plan.name}`}
                            className="hover:text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-[18px] h-[18px]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(plan)}
                            aria-label={`تعديل ${plan.name}`}
                            className="hover:text-brand transition-colors cursor-pointer"
                          >
                            <SquarePen className="w-[18px] h-[18px]" />
                          </button>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <button
                          type="button"
                          disabled={setPlanStatus.isPending}
                          onClick={() => handleToggleStatus(plan)}
                          title="انقر لتبديل الحالة"
                          className={`inline-block min-w-[68px] px-3 py-1 rounded-md text-xs font-semibold transition-opacity hover:opacity-85 cursor-pointer ${
                            isActive
                              ? 'bg-emerald-100/90 text-emerald-700'
                              : 'bg-rose-100/90 text-rose-600'
                          }`}
                        >
                          {isActive ? 'نشط' : 'غير نشط'}
                        </button>
                      </td>

                      <td className="py-3 px-4 font-medium text-gray-700">
                        {formatPlanDuration(plan)}
                      </td>

                      <td
                        className="py-3 px-4 font-medium text-gray-700"
                        dir="rtl"
                      >
                        {formatPlanPrice(plan.price)}
                      </td>

                      <td className="py-3 px-4">
                        <div className="inline-flex items-center justify-center gap-2 text-gray-800 font-medium">
                          <span>{plan.name}</span>
                          <span className="w-5 h-5 rounded-full border border-gray-500 inline-flex items-center justify-center shrink-0">
                            <Repeat className="w-3 h-3 text-gray-600" />
                          </span>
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

      {/* نافذة إضافة / تعديل خطة */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-surface border border-gray-200 rounded-2xl w-full max-w-lg p-5 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-base font-bold text-gray-900">
                {editingPlan
                  ? `تعديل الخطة: ${editingPlan.name}`
                  : 'إضافة خطة اشتراك جديدة'}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleFormSubmit}
              className="space-y-3.5 text-xs md:text-sm"
            >
              <div className="space-y-1">
                <label className="block text-xs font-bold text-gray-800">
                  اسم الخطة *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: Monthly Plan"
                  className="w-full px-3.5 py-2 bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-gray-800">
                  الوصف
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="وصف مختصر للخطة..."
                  className="w-full px-3.5 py-2 bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-gray-800">
                    السعر *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="49.99"
                    className="w-full px-3 py-2 bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-gray-800">
                    المدة *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full px-3 py-2 bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-gray-800">
                    وحدة المدة *
                  </label>
                  <select
                    value={durationUnit}
                    onChange={(e) =>
                      setDurationUnit(e.target.value as DurationUnit)
                    }
                    className="w-full px-3 py-2 bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
                  >
                    <option value="DAY">يوم (DAY)</option>
                    <option value="WEEK">أسبوع (WEEK)</option>
                    <option value="MONTH">شهر (MONTH)</option>
                    <option value="YEAR">سنة (YEAR)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-gray-800">
                  الحالة
                </label>
                <select
                  value={String(status)}
                  onChange={(e) =>
                    setStatus(Number(e.target.value) === 0 ? 0 : 1)
                  }
                  className="w-full px-3 py-2 bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
                >
                  <option value="1">نشط (1)</option>
                  <option value="0">غير نشط (0)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-gray-800">
                  المزايا (كل ميزة في سطر جديد)
                </label>
                <textarea
                  rows={3}
                  value={featuresText}
                  onChange={(e) => setFeaturesText(e.target.value)}
                  placeholder={'Priority listing\nShop analytics'}
                  className="w-full px-3.5 py-2 bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-lg bg-brand hover:bg-brand-dark disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {isSaving
                    ? 'جاري الحفظ...'
                    : editingPlan
                      ? 'حفظ التعديلات'
                      : 'إضافة الخطة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نافذة عرض تفاصيل الخطة */}
      {viewingPlan && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-surface border border-gray-200 rounded-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-base font-bold text-gray-900">
                تفاصيل الخطة: {viewingPlan.name}
              </h2>
              <button
                type="button"
                onClick={() => setViewingPlan(null)}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs md:text-sm text-gray-700">
              <p>
                <span className="font-bold text-gray-900">الوصف: </span>
                {viewingPlan.description || '—'}
              </p>
              <p>
                <span className="font-bold text-gray-900">السعر: </span>
                {formatPlanPrice(viewingPlan.price)}
              </p>
              <p>
                <span className="font-bold text-gray-900">المدة: </span>
                {formatPlanDuration(viewingPlan)}
              </p>
              <p>
                <span className="font-bold text-gray-900">الحالة: </span>
                {viewingPlan.status === 1 ? 'نشط' : 'غير نشط'}
              </p>
              {viewingPlan._count?.subscriptions !== undefined && (
                <p>
                  <span className="font-bold text-gray-900">
                    عدد الاشتراكات المرتبطة:{' '}
                  </span>
                  {viewingPlan._count.subscriptions}
                </p>
              )}

              {Array.isArray(viewingPlan.features) &&
                viewingPlan.features.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <p className="font-bold text-gray-900">المزايا:</p>
                    <ul className="list-disc list-inside space-y-1 text-gray-600">
                      {viewingPlan.features.map((feat, i) => (
                        <li key={i}>{feat}</li>
                      ))}
                    </ul>
                  </div>
                )}
            </div>

            <div className="flex justify-end pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setViewingPlan(null)}
                className="px-4 py-2 rounded-lg bg-gray-900 text-white text-xs font-semibold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* نافذة تأكيد الحذف */}
      {deletingPlan && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-surface border border-gray-200 rounded-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm md:text-base font-bold text-gray-900">
                  تأكيد حذف خطة الاشتراك
                </h3>
                <p className="text-xs text-gray-500">
                  هل أنت متأكد من حذف الخطة "{deletingPlan.name}"؟
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingPlan(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={deletePlan.isPending}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {deletePlan.isPending ? 'جاري الحذف...' : 'تأكيد الحذف'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Subscriptions;