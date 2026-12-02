import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Clock, Store, Home, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';

interface ShopStatusResponse {
    success?: boolean;
    data?: {
        id?: string;
        name?: string;
        status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | string;
        rejection_reason?: string | null;
        is_accepted?: boolean;
    };
}

const ShopPending: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const navState = (location.state as { shopId?: string; shopStatus?: string } | null) ?? null;

    const [checking, setChecking] = useState(false);
    const [shopName, setShopName] = useState<string>('');
    const [shopStatus, setShopStatus] = useState<string>(navState?.shopStatus ?? 'PENDING');
    const [rejectionReason, setRejectionReason] = useState<string | null>(null);

    const checkShopApproval = async (manual = false) => {
        const token = localStorage.getItem('accessToken') || localStorage.getItem('token');
        if (!token) return;

        setChecking(true);
        try {
            const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
            // عدّلي المسار الكامل هنا ليطابق مسار shopOwnerRouter في الباك-إند (مثلاً /api/v1/shop-owner/shop)
            const { data } = await axios.get<ShopStatusResponse>(`${baseUrl}/api/v1/shop-owner/shop`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const shopData = data?.data;
            if (!shopData) return;

            if (shopData.name) setShopName(shopData.name);
            if (shopData.status) setShopStatus(shopData.status);
            setRejectionReason(shopData.rejection_reason ?? null);

            if (shopData.is_accepted || shopData.status === 'APPROVED') {
                toast.success('تمت الموافقة على متجرك! جاري نقلك إلى لوحة المتجر');
                navigate('/market', { replace: true });
            } else if (manual) {
                toast('حالة المتجر ما زالت قيد المراجعة', { icon: '⏳' });
            }
        } catch {
            if (manual) {
                toast.error('تعذر التحقق من حالة المتجر حالياً');
            }
        } finally {
            setChecking(false);
        }
    };

    useEffect(() => {
        checkShopApproval(false);
    }, []);

    const isRejected = shopStatus === 'REJECTED';
    const isSuspended = shopStatus === 'SUSPENDED';

    return (
        <div
            dir="rtl"
            className="min-h-[80vh] flex items-center justify-center  py-10 bg-surface text-brand-charcoal"
        >
            <div className="w-full bg-surface text-center space-y-6">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-brand/10 text-brand flex items-center justify-center">
                    {isRejected || isSuspended ? (
                        <AlertCircle className="w-8 h-8 text-brand-wine" />
                    ) : (
                        <Clock className="w-8 h-8 text-brand" />
                    )}
                </div>

                <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-neutral/70 text-brand-ink text-xs font-semibold">
                        <Store className="w-3.5 h-3.5 text-brand" />
                        <span>
                            {shopName ? `متجر: ${shopName}` : navState?.shopId ? `طلب متجر #${navState.shopId}` : 'حالة طلب المتجر'}
                        </span>
                    </span>

                    <h1 className="text-2xl md:text-3xl font-bold text-brand-ink">
                        {isRejected
                            ? 'تم رفض طلب إنشاء المتجر'
                            : isSuspended
                                ? 'تم إيقاف المتجر مؤقتاً'
                                : 'متجرك قيد المراجعة والانتظار'}
                    </h1>

                    <p className="text-sm text-brand-charcoal leading-relaxed">
                        {isRejected
                            ? rejectionReason || 'نأسف، لم تتم الموافقة على طلب فتح المتجر. يمكنك مراجعة البيانات والتواصل مع الإدارة.'
                            : isSuspended
                                ? 'تم تعليق نشاط المتجر مؤقتاً من قبل الإدارة. يرجى التواصل مع الدعم لمزيد من التفاصيل.'
                                : 'شكراً لانضمامك إلينا! يقوم فريق الإدارة حالياً بمراجعة بيانات متجرك، وسيتم تفعيل لوحة تحكم التاجر فور الموافقة.'}
                    </p>
                </div>

                <div className="bg-brand-neutral/40 rounded-2xl p-4 text-xs text-brand-ink space-y-1.5">
                    <div className="flex items-center justify-between">
                        <span className="text-brand-charcoal">الحالة الحالية:</span>
                        <span className="font-bold text-brand">
                            {isRejected
                                ? 'مرفوض (REJECTED)'
                                : isSuspended
                                    ? 'موقوف (SUSPENDED)'
                                    : 'قيد الانتظار (PENDING)'}
                        </span>
                    </div>
                    <div className="flex items-center justify-between">
                        <span className="text-brand-charcoal">حالة القبول:</span>
                        <span className="font-semibold">غير مفعّل بعد</span>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                    {/* <button
                        type="button"
                        disabled={checking}
                        onClick={() => checkShopApproval(true)}
                        className="w-full sm:flex-1 py-3 px-5 rounded-full bg-brand hover:bg-brand-dark text-surface text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                    >
                        <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
                        <span>{checking ? 'جاري التحقق...' : 'تحديث حالة الطلب'}</span>
                    </button> */}

                    <button
                        type="button"
                        onClick={() => navigate('/', { replace: true })}
                        className="w-full sm:flex-1 py-3 px-5 rounded-full border border-brand/30 hover:bg-brand-neutral/40 text-brand-ink text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                        <Home className="w-4 h-4" />
                        <span>تصفح المتجر كعميل</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ShopPending;