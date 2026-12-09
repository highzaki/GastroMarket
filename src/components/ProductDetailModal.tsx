import React from 'react';
import { X, Plus, Minus, ShoppingCart, ShieldCheck, Clock, MapPin, Sparkles } from 'lucide-react';
import { Product } from '../types';
import { useCurrency } from '../context/CurrencyContext';
import { ProductArtwork } from './ProductArtwork';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  cartQuantity: number;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  cartQuantity,
  onAddToCart,
  onUpdateQuantity,
}) => {
  const { formatPrice } = useCurrency();
  if (!product) return null;

  const stockLimit =
    typeof product.stockQuantity === 'number' ? product.stockQuantity : undefined;
  const isOutOfStock =
    !product.inStock || (stockLimit !== undefined && stockLimit <= 0);
  const isAtMaxStock =
    stockLimit !== undefined && cartQuantity >= stockLimit;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E261C]/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-xl bg-[#FAF8F4] rounded-3xl shadow-2xl border border-[#E5DEC9] overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-[#FAF8F4]/90 backdrop-blur-md text-[#143628] hover:bg-white border border-[#E5DEC9] flex items-center justify-center shadow-sm transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Scrollable Content */}
        <div className="overflow-y-auto">
          {/* Hero Image */}
          <div className="relative h-64 sm:h-72 w-full bg-[#F3EDE2]">
            <ProductArtwork product={product} variant="detail" />
            {product.badge && (
              <span className="absolute top-4 left-4 px-3 py-1 rounded-lg text-xs font-semibold bg-[#143628] text-[#FAF8F4]">
                {product.badge}
              </span>
            )}
          </div>

          <div className="p-6">
            {/* Header info */}
            <div className="flex items-start justify-between gap-4 mb-2">
              <div>
                <h2 className="font-serif text-2xl font-semibold text-[#143628] leading-snug">{product.name}</h2>
                <div className="text-xs text-slate-500 font-medium mt-1 flex items-center gap-2 flex-wrap">
                  <span>
                    Вес/объем: <span className="text-slate-800 font-semibold">{product.weight}</span>
                  </span>
                  {stockLimit !== undefined && (
                    <>
                      <span aria-hidden="true">·</span>
                      {isOutOfStock ? (
                        <span className="font-semibold text-rose-700">Нет в наличии</span>
                      ) : (
                        <span className={stockLimit <= 5 ? 'font-semibold text-amber-700' : 'text-emerald-700 font-semibold'}>
                          В наличии: {stockLimit} {product.unit}
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-2xl font-extrabold text-slate-900">
                  {formatPrice(product.price)}
                </div>
                {product.oldPrice && (
                  <div className="text-xs text-slate-400 line-through">
                    {formatPrice(product.oldPrice)}
                  </div>
                )}
              </div>
            </div>

            {/* Description */}
            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              {product.description}
            </p>

            {/* Nutrition facts (КБЖУ на 100 г) */}
            {product.category !== 'household' && (
              <div className="bg-slate-50 rounded-2xl p-4 mb-5 border border-slate-100">
                <div className="text-xs font-semibold text-slate-700 mb-3 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  Пищевая ценность на 100 г:
                </div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200/60 shadow-xs">
                    <div className="text-xs text-slate-500">Ккал</div>
                    <div className="text-sm font-bold text-slate-900 tabular-nums">{product.nutrition.calories}</div>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200/60 shadow-xs">
                    <div className="text-xs text-slate-500">Белки</div>
                    <div className="text-sm font-bold text-slate-900 tabular-nums">{product.nutrition.proteins}г</div>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200/60 shadow-xs">
                    <div className="text-xs text-slate-500">Жиры</div>
                    <div className="text-sm font-bold text-slate-900 tabular-nums">{product.nutrition.fats}г</div>
                  </div>
                  <div className="bg-white rounded-xl p-2.5 border border-slate-200/60 shadow-xs">
                    <div className="text-xs text-slate-500">Углеводы</div>
                    <div className="text-sm font-bold text-slate-900 tabular-nums">{product.nutrition.carbs}г</div>
                  </div>
                </div>
              </div>
            )}

            {/* Origin & Shelf life meta */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 mb-6">
              <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <span className="text-slate-400 block text-[10px]">Страна / Производитель:</span>
                  <span className="font-semibold text-slate-800">{product.origin}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
                <div>
                  <span className="text-slate-400 block text-[10px]">Срок годности:</span>
                  <span className="font-semibold text-slate-800">{product.shelfLife}</span>
                </div>
              </div>
            </div>

            {/* Guarantee */}
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F3EDE2] text-[#143628] text-xs mb-6 border border-[#E5DEC9]">
              <ShieldCheck className="w-4 h-4 text-[#1D4D39] shrink-0" />
              <span>Контроль свежести: отбираем вручную как для себя. Гарантия возврата 100%.</span>
            </div>

            {/* Add to Cart Footer */}
            <div className="pt-2 flex items-center gap-3">
              {isOutOfStock ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-3.5 px-6 rounded-2xl bg-[#F3EDE2] text-[#7A837C] font-semibold text-sm flex items-center justify-center gap-2 cursor-not-allowed border border-[#E5DEC9]"
                >
                  <span>Товар закончился (Нет в наличии)</span>
                </button>
              ) : cartQuantity > 0 ? (
                <div className="flex items-center justify-between w-full bg-[#143628] rounded-2xl p-1.5 text-[#FAF8F4]">
                  <button
                    type="button"
                    onClick={() => onUpdateQuantity(product.id, cartQuantity - 1)}
                    className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center transition active:scale-95"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <div className="text-center font-bold text-sm tabular-nums">
                    {cartQuantity} {product.unit} в корзине
                  </div>
                  <button
                    type="button"
                    disabled={isAtMaxStock}
                    onClick={() => onUpdateQuantity(product.id, cartQuantity + 1)}
                    className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition active:scale-95"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onAddToCart(product)}
                  className="w-full py-3.5 px-6 rounded-2xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] font-semibold text-sm flex items-center justify-center gap-2.5 transition"
                >
                  <ShoppingCart className="w-4 h-4 text-[#E59220]" />
                  <span>Добавить в корзину • {formatPrice(product.price)}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
