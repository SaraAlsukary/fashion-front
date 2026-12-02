import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLogin } from '../hooks/useAuth';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

interface LoginApiResponse {
  success?: boolean;
  message?: string;
  data?: {
    accessToken?: string;
    token?: string;
    is_accepted?: boolean;
    shop?: {
      hasShop?: boolean;
      shopId?: string;
      shopStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | string;
      is_accepted?: boolean;
    };
    user?: {
      id?: string;
      name?: string;
      email?: string;
      role?: string;
    };
  };
}

const Login: React.FC = () => {
  const navigate = useNavigate();
  const loginMutation = useLogin();
  const { syncToken, refetchUser } = useAuth();

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const [errors, setErrors] = useState({
    email: '',
    password: '',
  });

  const [showPassword, setShowPassword] = useState(false);

  const validateField = (name: string, value: string) => {
    if (name === 'email') {
      if (!value) return 'البريد الإلكتروني مطلوب';
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value)) return 'صيغة البريد الإلكتروني غير صالحة';
    }
    if (name === 'password') {
      if (!value) return 'كلمة السر مطلوبة';
      if (value.length < 6) return 'كلمة السر يجب أن تكون 6 أحرف على الأقل';
    }
    return '';
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    setErrors({ ...errors, [name]: validateField(name, value) });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const emailError = validateField('email', formData.email);
    const passwordError = validateField('password', formData.password);

    if (emailError || passwordError) {
      setErrors({ email: emailError, password: passwordError });
      return;
    }

    loginMutation.mutate(formData, {
      onSuccess: (response) => {
        const res = response as unknown as LoginApiResponse;
        const token = res.data?.accessToken ?? res.data?.token;
        const role = res.data?.user?.role?.toUpperCase();
        const shop = res.data?.shop;
        const isAccepted = res.data?.is_accepted ?? shop?.is_accepted;
        const hasShop = Boolean(shop?.hasShop || shop?.shopId || typeof isAccepted === 'boolean');

        if (token) {
          syncToken(token);
          refetchUser();
        }

        // إذا كان لدى المستخدم متجر ولم يتم قبوله بعد -> التوجيه لصفحة الانتظار
        if (hasShop && isAccepted === false) {
          toast('طلب متجرك قيد المراجعة حالياً', { icon: '⏳' });
          navigate('/shop-pending', {
            replace: true,
            state: {
              shopId: shop?.shopId,
              shopStatus: shop?.shopStatus ?? 'PENDING',
            },
          });
          return;
        }

        toast.success('تم تسجيل الدخول');

        if (role === 'ADMIN') {
          navigate('/admin', { replace: true });
        } else if (role === 'SHOP_OWNER' || (hasShop && isAccepted === true)) {
          navigate('/shop', { replace: true });
        } else {
          navigate('/', { replace: true });
        }
      },
      onError: (error) => {
        toast.error(error.message);
      },
    });
  };

  return (
    <div className="flex flex-col items-center justify-center text-center bg-surface text-brand-charcoal">
      <h1 className="text-3xl md:text-4xl font-bold text-brand mb-8">
        تسجيل الدخول
      </h1>

      {loginMutation.isError && (
        <div className="w-full mb-4 p-3 bg-brand-rose/15 border border-brand-wine text-brand-deep text-sm rounded-full">
          حدث خطأ أثناء تسجيل الدخول، يُرجى التأكد من البيانات.
        </div>
      )}

      <form onSubmit={handleSubmit} className="w-full space-y-4">
        <div className="w-full">
          <input
            type="email"
            name="email"
            placeholder="البريد الإلكتروني"
            value={formData.email}
            onChange={handleChange}
            className={`w-full px-6 py-3.5 bg-brand-neutral/60 border ${
              errors.email ? 'border-brand-wine' : 'border-transparent'
            } rounded-full text-center text-brand-ink placeholder-brand-charcoal/80 focus:outline-none focus:bg-surface focus:border-brand transition-all`}
            disabled={loginMutation.isPending}
          />
          {errors.email && (
            <span className="text-brand-wine text-xs mt-1 block px-4">
              {errors.email}
            </span>
          )}
        </div>

        <div className="w-full">
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              placeholder="كلمة السر"
              value={formData.password}
              onChange={handleChange}
              className={`w-full px-6 py-3.5 bg-surface border-2 ${
                errors.password ? 'border-brand-wine' : 'border-brand/40'
              } rounded-full text-center text-brand-ink placeholder-brand-charcoal/80 focus:outline-none focus:border-brand transition-all`}
              disabled={loginMutation.isPending}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute left-5 top-1/2 -translate-y-1/2 text-brand-charcoal hover:text-brand focus:outline-none cursor-pointer"
            >
              {showPassword ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m14.41 14.41l-3.59-3.59" />
                </svg>
              )}
            </button>
          </div>
          {errors.password && (
            <span className="text-brand-wine text-xs mt-1 block px-4">
              {errors.password}
            </span>
          )}
        </div>

        <div className="pt-1">
          <a href="#forgot" className="text-sm text-brand-charcoal hover:text-brand transition-colors">
            هل نسيت كلمة السر
          </a>
        </div>

        <button
          type="submit"
          disabled={loginMutation.isPending}
          className="w-full py-3.5 bg-brand hover:bg-brand-dark text-surface font-semibold rounded-full shadow-md transition-all duration-200 text-lg mt-2 flex items-center justify-center disabled:opacity-70 cursor-pointer"
        >
          {loginMutation.isPending ? (
            <svg className="animate-spin h-6 w-6 text-surface" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          ) : (
            'تسجيل الدخول'
          )}
        </button>
      </form>

      <div className="mt-6 text-sm text-brand-charcoal">
        ليس لديك حساب ؟{' '}
        <button
          type="button"
          onClick={() => navigate('/signup')}
          className="text-brand-plum font-bold hover:text-brand hover:underline bg-transparent border-none cursor-pointer"
        >
          سجل الان
        </button>
      </div>
      <div className="mt-3 text-sm text-brand-charcoal">
        هل ترغب بفتح متجر؟{' '}
        <button
          type="button"
          onClick={() => navigate('/create-shop')}
          className="text-brand font-bold hover:underline bg-transparent border-none cursor-pointer"
        >
          انضم كصاحب متجر
        </button>
      </div>
      <div className="mt-4">
        <button
          type="button"
          onClick={() => alert('ميزة تسجيل الدخول عبر جوجل قيد التفعيل')}
          className="flex items-center justify-center gap-2 text-sm text-brand-charcoal hover:text-brand-ink transition-colors py-2 px-4 rounded-full border border-brand-neutral hover:bg-brand-mauve/10 cursor-pointer"
        >
          <span>أو قم بالتسجيل عن طريق غوغل</span>
          <svg className="w-5 h-5" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default Login;