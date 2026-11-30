import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Trash2,
  ImagePlus,
  Pencil,
  Eye,
  X,
  AlertTriangle,
  Search,
  Star,
} from 'lucide-react';
import { api } from '../../services/api';
import {
  productKeys,
  useProducts,
  useCreateProduct,
  useUpdateProduct,
  useUpdateProductStatus,
  useArchiveProduct,
  useUpdateProductImage,
} from '../../hooks/market/useProducts';
import { useCategories } from '../../hooks/useCategories';
import { useBrands } from '../../hooks/useBrand';
import type { Product, ProductStatus } from '../../services/market/productService';

const sizeOptions = ['XS', 'S', 'M', 'L', 'XL'];
const colorOptions = ['#d9c98c', '#d8b4e2', '#f59e0b', '#6b1d37', '#2f4f3e'];

const statusLabels: Record<string, { label: string; badgeClass: string }> = {
  ACTIVE: {
    label: 'نشط',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  DRAFT: {
    label: 'مسودة',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  HIDDEN: {
    label: 'مخفي',
    badgeClass: 'bg-gray-100 text-gray-700 border-gray-200',
  },
  ARCHIVED: {
    label: 'مؤرشف',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

interface NormalizedImageItem {
  id?: string | number;
  image: string;
  isPrimary: boolean;
  sortOrder: number;
}

const getSortedImages = (product: any): NormalizedImageItem[] => {
  if (!Array.isArray(product?.images) || product.images.length === 0) {
    return [];
  }

  return [...product.images]
    .map((img: any, idx: number) => ({
      id: img?.id,
      image: typeof img?.image === 'string' ? img.image.trim() : '',
      isPrimary: Boolean(img?.isPrimary ?? img?.is_primary),
      sortOrder: Number(img?.sortOrder ?? img?.sort_order ?? idx),
    }))
    .filter((img) => Boolean(img.image))
    .sort((a, b) => {
      if (a.isPrimary && !b.isPrimary) return -1;
      if (!a.isPrimary && b.isPrimary) return 1;
      return a.sortOrder - b.sortOrder;
    });
};

const getSalePrice = (product: any): string | number | null | undefined =>
  product?.salePrice !== undefined && product?.salePrice !== null
    ? product.salePrice
    : product?.sale_price;

const getCategoryLabel = (product: any, categories: any[]): string => {
  if (product?.category?.name) return product.category.name;
  const catId = String(product?.categoryId ?? product?.category_id ?? '');
  const found = categories.find((c) => String(c.id) === catId);
  return found?.name || (catId ? `#${catId}` : '—');
};

const getSkuErrorMessage = (err: unknown, fallbackMessage: string): string => {
  const rawMessage =
    err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  const normalized = rawMessage.toLowerCase();

  if (
    normalized.includes('sku') ||
    normalized.includes('unique') ||
    normalized.includes('duplicate') ||
    normalized.includes('already exists') ||
    normalized.includes('conflict') ||
    normalized.includes('409') ||
    rawMessage.includes('تعارض')
  ) {
    return 'قد يكون رمز SKU مستخدماً مسبقاً وغير فريد. يرجى إدخال رمز SKU فريد ثم المحاولة مجدداً.';
  }

  return rawMessage || fallbackMessage;
};

const sizeIdMap: Record<string, string> = {
  XS: '1',
  S: '2',
  M: '3',
  L: '4',
  XL: '5',
};

const colorIdMap: Record<string, string> = {
  '#d9c98c': '1',
  '#d8b4e2': '2',
  '#f59e0b': '3',
  '#6b1d37': '4',
  '#2f4f3e': '5',
};

const buildVariantSku = (
  baseSku: string,
  productName: string,
  sizeLabel: string,
  idx: number,
  totalVariants: number
) => {
  const cleanedBase = baseSku.trim().toUpperCase();
  if (cleanedBase) {
    if (totalVariants === 1 || idx === 0) {
      return cleanedBase;
    }
    return `${cleanedBase}-${sizeLabel}-${idx + 1}`;
  }

  const namePrefix =
    productName
      .trim()
      .slice(0, 6)
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'PROD';

  return `${namePrefix}-${sizeLabel}-${idx + 1}-${Date.now()
    .toString()
    .slice(-4)}`;
};

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('تعذر قراءة ملف الصورة'));
      }
    };
    reader.onerror = () => reject(new Error('حدث خطأ أثناء قراءة الصورة'));
    reader.readAsDataURL(file);
  });

const MarketProducts: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  const { data, isLoading, error } = useProducts({
    page: 1,
    limit: 20,
    search: search.trim() || undefined,
    status: (statusFilter as ProductStatus) || undefined,
    sortBy: 'newest',
    sortOrder: 'desc',
  });

  const { data: categoriesRes, isLoading: isLoadingCategories } = useCategories();
  const { data: brandsRes, isLoading: isLoadingBrands } = useBrands();

  const categories = categoriesRes?.data ?? [];
  const brands = brandsRes?.data ?? [];

  const createProductMutation = useCreateProduct();
  const updateProductMutation = useUpdateProduct();
  const updateStatusMutation = useUpdateProductStatus();
  const archiveProductMutation = useArchiveProduct();
  const updateProductImageMutation = useUpdateProductImage();

  const products: Product[] = data?.data ?? [];

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const editFileRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('1');
  const [brandId, setBrandId] = useState<string>('');
  const [price, setPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [status, setStatus] = useState<ProductStatus>('DRAFT');
  const [selectedSizes, setSelectedSizes] = useState<string[]>(['M', 'L']);
  const [selectedColors, setSelectedColors] = useState<string[]>([
    colorOptions[3],
  ]);
  const [images, setImages] = useState<string[]>([]);
  const [imageIds, setImageIds] = useState<(string | number | undefined)[]>([]);
  const [selectedFiles, setSelectedFiles] = useState<(File | null)[]>([]);
  const [activePreviewIdx, setActivePreviewIdx] = useState(0);
  const [isSubmittingMultipart, setIsSubmittingMultipart] = useState(false);

  useEffect(() => {
    if (
      categories.length > 0 &&
      !categories.some((c) => String(c.id) === String(categoryId))
    ) {
      setCategoryId(String(categories[0].id));
    }
  }, [categories, categoryId]);

  const resetForm = () => {
    setName('');
    setSku('');
    setDescription('');
    setCategoryId(categories[0]?.id ? String(categories[0].id) : '1');
    setBrandId('');
    setPrice('');
    setSalePrice('');
    setStatus('DRAFT');
    setSelectedSizes(['M', 'L']);
    setSelectedColors([colorOptions[3]]);
    setImages([]);
    setImageIds([]);
    setSelectedFiles([]);
    setActivePreviewIdx(0);
  };

  const openAddModal = () => {
    resetForm();
    setIsAddModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    const p: any = product;
    setEditingProduct(product);
    setName(p.name || '');
    setSku(p.variants?.[0]?.sku || '');
    setDescription(p.description || '');
    setCategoryId(
      String(p.categoryId || p.category_id || categories[0]?.id || '1')
    );
    const currentBrandId = p.brandId ?? p.brand_id ?? '';
    setBrandId(
      currentBrandId !== null && currentBrandId !== undefined
        ? String(currentBrandId)
        : ''
    );
    setPrice(p.price !== undefined ? String(p.price) : '');
    const rawSalePrice = getSalePrice(p);
    setSalePrice(
      rawSalePrice !== undefined && rawSalePrice !== null && rawSalePrice !== ''
        ? String(rawSalePrice)
        : ''
    );
    setStatus(p.status || 'DRAFT');
    const sortedImgs = getSortedImages(p);
    setImages(sortedImgs.map((i) => i.image));
    setImageIds(sortedImgs.map((i) => i.id));
    setSelectedFiles(sortedImgs.map(() => null));
    setActivePreviewIdx(0);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsAddModalOpen(false);
        setEditingProduct(null);
        setViewingProduct(null);
        setDeletingProduct(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleSize = (s: string) => {
    setSelectedSizes((prev) =>
      prev.includes(s) ? prev.filter((item) => item !== s) : [...prev, s]
    );
  };

  const toggleColor = (hex: string) => {
    setSelectedColors((prev) =>
      prev.includes(hex) ? prev.filter((item) => item !== hex) : [...prev, hex]
    );
  };

  const handleSelectImageFiles = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    try {
      const dataUrls = await Promise.all(files.map(readFileAsDataUrl));
      setSelectedFiles((prev) => [...prev, ...files]);
      setImageIds((prev) => [...prev, ...files.map(() => undefined)]);
      setImages((prev) => {
        const next = [...prev, ...dataUrls];
        setActivePreviewIdx(next.length - dataUrls.length);
        return next;
      });
      toast.success(
        files.length > 1 ? 'تمت إضافة الصور المختارة' : 'تمت إضافة الصورة'
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'تعذر قراءة ملف الصورة'
      );
    }
  };

  const makePrimaryAt = (idx: number) => {
    if (idx <= 0 || idx >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      const [chosen] = next.splice(idx, 1);
      next.unshift(chosen);
      return next;
    });
    setImageIds((prev) => {
      if (idx >= prev.length) return prev;
      const next = [...prev];
      const [chosen] = next.splice(idx, 1);
      next.unshift(chosen);
      return next;
    });
    setSelectedFiles((prev) => {
      if (idx >= prev.length) return prev;
      const next = [...prev];
      const [chosen] = next.splice(idx, 1);
      next.unshift(chosen);
      return next;
    });
    setActivePreviewIdx(0);
    toast.success('تم تعيين الصورة كصورة رئيسية');
  };

  const removeImageAt = (idx: number) => {
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setActivePreviewIdx((curr) => {
        if (next.length === 0) return 0;
        if (curr === idx) return 0;
        return curr > idx ? curr - 1 : curr;
      });
      return next;
    });
    setImageIds((prev) => prev.filter((_, i) => i !== idx));
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const buildVariantsPayload = (
    numericPrice: number,
    numericSalePrice: number | null
  ) => {
    const activeSizes = selectedSizes.length > 0 ? selectedSizes : ['M'];
    const activeColors =
      selectedColors.length > 0 ? selectedColors : [colorOptions[3]];

    return activeSizes.map((sizeLabel, idx) => {
      const colorHex = activeColors[idx % activeColors.length];
      return {
        colorId: colorIdMap[colorHex] ?? '1',
        sizeId: sizeIdMap[sizeLabel] ?? '1',
        price: numericPrice,
        salePrice: numericSalePrice,
        sku: buildVariantSku(sku, name, sizeLabel, idx, activeSizes.length),
      };
    });
  };

  const submitProductWithFiles = async (
    numericPrice: number,
    numericSalePrice: number | null,
    formattedVariants: ReturnType<typeof buildVariantsPayload>
  ) => {
    const formData = new FormData();
    formData.append('name', name.trim());
    formData.append('description', description.trim() || '');
    formData.append('categoryId', String(categoryId || '1'));
    if (brandId) {
      formData.append('brandId', String(brandId));
    }
    formData.append('price', String(numericPrice));
    if (numericSalePrice !== null) {
      formData.append('salePrice', String(numericSalePrice));
    }
    formData.append('status', status || 'DRAFT');
    formData.append('variants', JSON.stringify(formattedVariants));

    const validFiles = selectedFiles.filter((f): f is File => f !== null);
    validFiles.forEach((file) => {
      formData.append('images', file);
    });

    await api.post('/shop-owner/products', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    await queryClient.invalidateQueries({ queryKey: productKeys.lists() });
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('يرجى إدخال اسم المنتج');
      return;
    }

    const numericPrice = Number(price) || 0;
    const numericSalePrice =
      salePrice.trim() !== '' && !Number.isNaN(Number(salePrice))
        ? Number(salePrice)
        : null;
    const formattedVariants = buildVariantsPayload(
      numericPrice,
      numericSalePrice
    );

    const hasFiles = selectedFiles.some((f) => f !== null);
    if (hasFiles) {
      setIsSubmittingMultipart(true);
      try {
        await submitProductWithFiles(
          numericPrice,
          numericSalePrice,
          formattedVariants
        );
        toast.success('تم إضافة المنتج بنجاح');
        setIsAddModalOpen(false);
        resetForm();
      } catch (err: any) {
        const serverMsg =
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message;
        toast.error(getSkuErrorMessage(serverMsg, 'فشل إضافة المنتج'));
      } finally {
        setIsSubmittingMultipart(false);
      }
      return;
    }

    const formattedImages = images.map((img, index) => ({
      image: img,
      isPrimary: index === 0,
      sortOrder: index,
    }));

    try {
      await createProductMutation.mutateAsync({
        name: name.trim(),
        description: description.trim() || '',
        categoryId: String(categoryId || '1'),
        brandId: brandId ? String(brandId) : null,
        price: numericPrice,
        salePrice: numericSalePrice,
        status: status || 'DRAFT',
        images: formattedImages,
        variants: formattedVariants,
      });

      toast.success('تم إضافة المنتج بنجاح');
      setIsAddModalOpen(false);
      resetForm();
    } catch (err) {
      toast.error(getSkuErrorMessage(err, 'فشل إضافة المنتج'));
    }
  };
  const handleUpdateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (!name.trim()) {
      toast.error('يرجى إدخال اسم المنتج');
      return;
    }

    const numericPrice = Number(price) || 0;
    const numericSalePrice =
      salePrice.trim() !== '' && !Number.isNaN(Number(salePrice))
        ? Number(salePrice)
        : null;

    const editingAny: any = editingProduct;
    const primaryImageId = imageIds[0];
    const primaryImageUrl = images[0];

    try {
      await updateProductMutation.mutateAsync({
        productId: editingProduct.id,
        data: {
          name: name.trim(),
          description: description.trim() || undefined,
          categoryId: String(
            categoryId || editingAny.categoryId || editingAny.category_id
          ),
          brandId: brandId ? String(brandId) : null,
          price: numericPrice,
          salePrice: numericSalePrice,
        },
      });

      if (
        primaryImageId !== undefined &&
        primaryImageUrl &&
        !primaryImageUrl.startsWith('data:')
      ) {
        await updateProductImageMutation.mutateAsync({
          productId: editingProduct.id,
          imageId: primaryImageId,
          data: {
            isPrimary: true,
            sortOrder: 0,
          },
        });
      }

      if (status && status !== editingProduct.status) {
        await updateStatusMutation.mutateAsync({
          productId: editingProduct.id,
          data: { status },
        });
      }

      await queryClient.invalidateQueries({ queryKey: productKeys.lists() });
      toast.success('تم تحديث بيانات المنتج بنجاح');
      setEditingProduct(null);
    } catch (err) {
      toast.error(getSkuErrorMessage(err, 'فشل تحديث المنتج'));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingProduct) return;
    try {
      await archiveProductMutation.mutateAsync(deletingProduct.id);
      toast.success('تم حذف/أرشفة المنتج بنجاح');
      setDeletingProduct(null);
    } catch (err) {
      toast.error(getSkuErrorMessage(err, 'فشل حذف المنتج'));
    }
  };

  const renderProductFormFields = (
    fileInputRef: React.RefObject<HTMLInputElement | null>,
    isEdit = false
  ) => (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-gray-800">
              اسم المنتج *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال : Linen Shirt"
              className="w-full px-3.5 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-gray-800">
              رمز SKU (يجب أن يكون فريداً)
            </label>
            <input
              type="text"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="مثال: LINEN-SHIRT-NAVY-M"
              className="w-full px-3.5 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand uppercase"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-gray-800">
            الوصف
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="ادخل وصف المنتج..."
            className="w-full px-3.5 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-gray-800">
              التصنيف (Category) *
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              disabled={isLoadingCategories}
              className="w-full px-3 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
            >
              {categories.length > 0 ? (
                categories.map((cat) => (
                  <option key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </option>
                ))
              ) : (
                <option value={categoryId || '1'}>
                  {isLoadingCategories
                    ? 'جاري تحميل التصنيفات...'
                    : `تصنيف #${categoryId || '1'}`}
                </option>
              )}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-gray-800">
              العلامة التجارية (Brand)
            </label>
            <select
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
              disabled={isLoadingBrands}
              className="w-full px-3 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
            >
              <option value="">
                {isLoadingBrands
                  ? 'جاري تحميل البراند...'
                  : 'بدون علامة تجارية'}
              </option>
              {brands.map((brand) => (
                <option key={brand.id} value={String(brand.id)}>
                  {brand.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-gray-800">
              السعر
            </label>
            <input
              type="number"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="59.99"
              className="w-full px-3.5 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-gray-800">
              سعر الخصم
            </label>
            <input
              type="number"
              step="0.01"
              value={salePrice}
              onChange={(e) => setSalePrice(e.target.value)}
              placeholder="49.99"
              className="w-full px-3.5 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-gray-800">
              الحالة
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
            >
              <option value="DRAFT">مسودة (DRAFT)</option>
              <option value="ACTIVE">نشط (ACTIVE)</option>
              <option value="HIDDEN">مخفي (HIDDEN)</option>
            </select>
          </div>
        </div>

        {!isEdit && (
          <>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-800">
                المقاسات
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {sizeOptions.map((size) => {
                  const active = selectedSizes.includes(size);
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => toggleSize(size)}
                      className={`min-w-[42px] h-8 px-2.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${active
                        ? 'bg-brand text-white border-brand'
                        : 'bg-surface text-gray-700 border-gray-300 hover:border-brand'
                        }`}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-800">
                الألوان المتوفرة
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                {colorOptions.map((hex) => {
                  const active = selectedColors.includes(hex);
                  return (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => toggleColor(hex)}
                      aria-label={`اختيار اللون ${hex}`}
                      className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${active ? 'border-gray-900 scale-110' : 'border-gray-300'
                        }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* قسم رفع الصور وتحديد الصورة الرئيسية */}
      <div className="lg:col-span-5 bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-gray-800">صور المنتج</p>
          <span className="text-[11px] text-gray-500">
            {activePreviewIdx === 0 && images.length > 0
              ? 'المعاينة: الصورة الرئيسية'
              : 'الصورة الأولى هي الرئيسية'}
          </span>
        </div>

        <div className="border border-gray-200 rounded-xl p-3 bg-white flex items-center justify-center min-h-[184px]">
          {images[activePreviewIdx] ? (
            <img
              crossOrigin='anonymous'
              src={images[activePreviewIdx]}
              alt="معاينة المنتج"
              className="max-h-44 w-full object-contain rounded-lg"
            />
          ) : (
            <p className="text-xs text-gray-400">اختر صوراً من جهازك</p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {images.map((img, idx) => (
            <div key={`${idx}-${img.slice(0, 16)}`} className="relative group">
              <button
                type="button"
                onClick={() => setActivePreviewIdx(idx)}
                className={`w-14 h-14 rounded-lg border overflow-hidden p-0.5 bg-white cursor-pointer ${activePreviewIdx === idx ? 'border-brand ring-1 ring-brand' : 'border-gray-200'
                  }`}
              >
                <img
                  crossOrigin='anonymous'
                  src={img}
                  alt={`صورة ${idx + 1}`}
                  className="w-full h-full object-contain rounded"
                />
              </button>

              {idx === 0 ? (
                <span className="px-1 py-0.2 rounded bg-brand text-white text-[9px] font-bold absolute -bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap">
                  رئيسية
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => makePrimaryAt(idx)}
                  title="تعيين كصورة رئيسية"
                  aria-label="تعيين كصورة رئيسية"
                  className="hidden group-hover:flex w-4 h-4 rounded-full bg-amber-500 text-white items-center justify-center absolute -top-1 -left-1 cursor-pointer"
                >
                  <Star className="w-2.5 h-2.5 fill-current" />
                </button>
              )}

              <button
                type="button"
                onClick={() => removeImageAt(idx)}
                aria-label="حذف الصورة"
                className="hidden group-hover:flex w-4 h-4 rounded-full bg-rose-600 text-white items-center justify-center text-[10px] absolute -top-1 -right-1 cursor-pointer"
              >
                ×
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="رفع صور المنتج"
            className="w-14 h-14 rounded-lg border border-dashed border-gray-400 hover:border-brand text-gray-600 hover:text-brand flex items-center justify-center cursor-pointer"
          >
            <ImagePlus className="w-5 h-5" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleSelectImageFiles}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-lg md:text-xl font-bold text-gray-900">
            إدارة المنتجات
          </h1>
          <p className="text-xs md:text-sm text-gray-500 mt-0.5">
            الرئيسية &lt; المنتجات
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand hover:bg-brand-dark text-white text-xs md:text-sm font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة منتج جديد</span>
        </button>
      </div>

      <div className="bg-surface border border-gray-200 rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 right-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم المنتج..."
            className="w-full pr-10 pl-3.5 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 text-xs md:text-sm bg-surface border border-gray-300 rounded-lg focus:outline-none focus:border-brand"
        >
          <option value="">جميع الحالات</option>
          <option value="ACTIVE">نشط</option>
          <option value="DRAFT">مسودة</option>
          <option value="HIDDEN">مخفي</option>
          <option value="ARCHIVED">مؤرشف</option>
        </select>
      </div>

      <div className="space-y-3">
        <h2 className="text-sm md:text-base font-bold text-gray-900">
          المنتجات الحالية ({data?.meta?.total ?? products.length})
        </h2>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-36 rounded-2xl border border-gray-200 bg-gray-100/70 animate-pulse"
              />
            ))}
          </div>
        ) : error ? (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl p-4 text-xs md:text-sm">
            {error.message}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-surface border border-gray-200 rounded-2xl p-8 text-center text-xs md:text-sm text-gray-500">
            لا توجد منتجات مطابقة حالياً.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {products.map((prod) => {
              const p: any = prod;
              const sortedImgs = getSortedImages(p);
              const primaryImg = sortedImgs[0]?.image;
              const saleVal = getSalePrice(p);
              const badge = statusLabels[p.status] ?? {
                label: p.status,
                badgeClass: 'bg-gray-100 text-gray-700 border-gray-200',
              };

              return (
                <div
                  key={p.id}
                  className="bg-surface border border-gray-200 rounded-2xl p-4 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1.5 text-xs flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-gray-900 truncate">
                        {p.name}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${badge.badgeClass}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <p className="text-gray-700 font-semibold">
                      السعر: {p.price}
                      {saleVal ? (
                        <span className="text-emerald-700 mr-2">
                          (خصم: {saleVal})
                        </span>
                      ) : null}
                    </p>

                    <p className="text-gray-500 text-[11px] truncate">
                      التصنيف: {getCategoryLabel(p, categories)}
                    </p>

                    {p.variants?.[0]?.sku && (
                      <p className="text-gray-500 font-mono text-[11px] truncate">
                        SKU: {p.variants[0].sku}
                      </p>
                    )}

                    {p.description && (
                      <p className="text-gray-500 line-clamp-2">
                        {p.description}
                      </p>
                    )}

                    <div className="flex items-center gap-2 pt-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setViewingProduct(prod)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>عرض</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(prod)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 hover:bg-gray-50 text-brand font-semibold cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingProduct(prod)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>

                  {primaryImg ? (
                    <div className="w-24 h-24 rounded-xl border border-gray-200 bg-gray-50 p-1 shrink-0 flex items-center justify-center">
                      <img
                        crossOrigin='anonymous'
                        src={primaryImg}
                        alt={p.name}
                        className="w-full h-full object-contain rounded-lg"
                      />
                    </div>
                  ) : (
                    <div className="w-24 h-24 rounded-xl border border-dashed border-gray-200 bg-gray-50 flex items-center justify-center text-[10px] text-gray-400 shrink-0">
                      لا توجد صورة
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-surface border border-gray-200 rounded-2xl w-full max-w-3xl p-5 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-base font-bold text-gray-900">
                إضافة منتج جديد
              </h2>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              {renderProductFormFields(fileRef, false)}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-xs md:text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={
                    createProductMutation.isPending || isSubmittingMultipart
                  }
                  className="px-5 py-2 rounded-lg bg-brand hover:bg-brand-dark disabled:opacity-60 text-white text-xs md:text-sm font-semibold cursor-pointer"
                >
                  {createProductMutation.isPending || isSubmittingMultipart
                    ? 'جاري الحفظ...'
                    : 'حفظ المنتج'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-surface border border-gray-200 rounded-2xl w-full max-w-3xl p-5 space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h2 className="text-base font-bold text-gray-900">
                تعديل المنتج: {editingProduct.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateSubmit} className="space-y-4">
              {renderProductFormFields(editFileRef, true)}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-xs md:text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={
                    updateProductMutation.isPending ||
                    updateStatusMutation.isPending ||
                    updateProductImageMutation.isPending
                  }
                  className="px-5 py-2 rounded-lg bg-brand hover:bg-brand-dark disabled:opacity-60 text-white text-xs md:text-sm font-semibold cursor-pointer"
                >
                  {updateProductMutation.isPending ||
                    updateStatusMutation.isPending ||
                    updateProductImageMutation.isPending
                    ? 'جاري التحديث...'
                    : 'حفظ التعديلات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingProduct && (() => {
        const vp: any = viewingProduct;
        const sortedImgs = getSortedImages(vp);
        const saleVal = getSalePrice(vp);
        const categoryLabel = getCategoryLabel(vp, categories);

        return (
          <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-surface border border-gray-200 rounded-2xl w-full max-w-2xl p-5 space-y-4 my-auto">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h2 className="text-base font-bold text-gray-900">
                  تفاصيل المنتج
                </h2>
                <button
                  type="button"
                  onClick={() => setViewingProduct(null)}
                  className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-4 text-xs md:text-sm">
                {sortedImgs.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-gray-800">
                      الصور ({sortedImgs.length})
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {sortedImgs.map((img, i) => (
                        <div
                          key={img.id ?? `${i}-${img.image}`}
                          className={`relative rounded-xl border p-2 bg-gray-50 flex flex-col items-center justify-center ${img.isPrimary || i === 0
                            ? 'border-brand ring-1 ring-brand'
                            : 'border-gray-200'
                            }`}
                        >
                          <img
                            crossOrigin='anonymous'
                            src={img.image}
                            alt={`${vp.name} ${i + 1}`}
                            className="w-full h-32 object-contain rounded-lg bg-white"
                          />
                          <span
                            className={`mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${img.isPrimary || i === 0
                              ? 'bg-brand text-white'
                              : 'bg-gray-200 text-gray-700'
                              }`}
                          >
                            {img.isPrimary || i === 0
                              ? 'الصورة الرئيسية'
                              : `صورة #${i + 1}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-gray-900">
                      {vp.name}
                    </h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold ${statusLabels[vp.status]?.badgeClass ??
                        'bg-gray-100 text-gray-800 border-gray-200'
                        }`}
                    >
                      {statusLabels[vp.status]?.label ?? vp.status}
                    </span>
                  </div>

                  <p className="text-gray-600">
                    {vp.description || 'لا يوجد وصف متاح'}
                  </p>

                  <div className="pt-2 flex flex-wrap gap-4 text-gray-800 font-semibold">
                    <span>السعر: {vp.price}</span>
                    {saleVal ? (
                      <span className="text-emerald-700">
                        سعر الخصم: {saleVal}
                      </span>
                    ) : null}
                    <span>التصنيف: {categoryLabel}</span>
                    {vp.brand?.name && <span>العلامة: {vp.brand.name}</span>}
                  </div>
                </div>

                {Array.isArray(vp.variants) && vp.variants.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-gray-100">
                    <p className="text-xs font-bold text-gray-800">
                      المتغيرات ({vp.variants.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {vp.variants.map((v: any) => {
                        const sizeText =
                          v.size?.name ?? v.sizeId ?? v.size_id ?? '—';
                        const colorText =
                          v.color?.name ?? v.colorId ?? v.color_id ?? '—';
                        const vSale = getSalePrice(v);

                        return (
                          <span
                            key={v.id}
                            className="px-2.5 py-1.5 rounded-lg bg-gray-100 text-gray-700 text-xs font-medium"
                          >
                            المقاس: {sizeText} | اللون: {colorText} | السعر:{' '}
                            {v.price}
                            {vSale ? ` (خصم: ${vSale})` : ''}
                            {v.sku ? ` | SKU: ${v.sku}` : ''}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingProduct;
                    setViewingProduct(null);
                    openEditModal(target);
                  }}
                  className="px-4 py-2 rounded-lg border border-brand text-brand hover:bg-brand/5 text-xs md:text-sm font-semibold cursor-pointer"
                >
                  تعديل المنتج
                </button>
                <button
                  type="button"
                  onClick={() => setViewingProduct(null)}
                  className="px-4 py-2 rounded-lg bg-gray-900 text-white text-xs md:text-sm font-semibold cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {deletingProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-surface border border-gray-200 rounded-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm md:text-base font-bold text-gray-900">
                  تأكيد حذف المنتج
                </h3>
                <p className="text-xs text-gray-500">
                  هل أنت متأكد من حذف "{deletingProduct.name}"؟
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="px-4 py-2 rounded-lg border border-gray-300 text-xs md:text-sm font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={archiveProductMutation.isPending}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs md:text-sm font-semibold cursor-pointer"
              >
                {archiveProductMutation.isPending
                  ? 'جاري الحذف...'
                  : 'تأكيد الحذف'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MarketProducts;