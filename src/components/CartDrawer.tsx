import React, { useState } from 'react';
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowRight, Sparkles, Tag, Leaf, HardDrive, CheckCircle2, Loader2, ExternalLink } from 'lucide-react';
import { CartItem } from '../types';
import { useCurrency } from '../context/CurrencyContext';
import { useGoogleDrive } from '../context/GoogleDriveContext';
import { ProductArtwork } from './ProductArtwork';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onClearCart: () => void;
  onProceedToCheckout: () => void;
  promoCode: string;
  setPromoCode: (code: string) => void;
  promoDiscount: number;
  onApplyPromo: (code: string) => boolean;
  ecoPackage: boolean;
  setEcoPackage: (eco: boolean) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onClearCart,
  onProceedToCheckout,
  promoCode,
  setPromoCode,
  promoDiscount,
  onApplyPromo,
  ecoPackage,
  setEcoPackage,
}) => {
  const { formatPrice } = useCurrency();
  const { saveShoppingList } = useGoogleDrive();
  const [promoInput, setPromoInput] = useState(promoCode);
  const [promoMessage, setPromoMessage] = useState<{ text: string; success: boolean } | null>(null);
  const [isSavingToDrive, setIsSavingToDrive] = useState(false);
  const [driveSuccessLink, setDriveSuccessLink] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSaveToDrive = async () => {
    if (items.length === 0) return;
    setIsSavingToDrive(true);
    setDriveSuccessLink(null);
    try {
      const file = await saveShoppingList('Корзина_ГастроМаркет', items);
      setDriveSuccessLink(file.webViewLink || null);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSavingToDrive(false);
    }
  };

  const FREE_DELIVERY_THRESHOLD = 1200;

  const subtotal = items.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
  const isFreeDelivery = subtotal >= FREE_DELIVERY_THRESHOLD;
  const deliveryFee = items.length === 0 ? 0 : isFreeDelivery ? 0 : 199;
  const remainingForFreeDelivery = Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal);
  const freeDeliveryProgress = Math.min(100, (subtotal / FREE_DELIVERY_THRESHOLD) * 100);

  const total = Math.max(0, subtotal + deliveryFee - promoDiscount);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    const success = onApplyPromo(promoInput);
    if (success) {
      setPromoMessage({ text: 'Промокод успешно применен! Скидка 15%', success: true });
    } else {
      setPromoMessage({ text: 'Неверный промокод. Попробуйте СВЕЖО или ДОСТАВКА', success: false });
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-[#143628]/45 backdrop-blur-xs transition-opacity duration-300"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-[#FAF8F4] border-l border-[#E5DEC9] shadow-2xl flex flex-col justify-between">
          {/* Header */}
          <div className="px-6 py-5 bg-white border-b border-[#E5DEC9] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#F3EDE2] border border-[#E5DEC9] text-[#143628] flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#143628]">
                  Ваша корзина
                </h2>
                <div className="text-xs text-[#6B746E] tabular-nums">
                  {items.length === 0
                    ? 'Пока пусто'
                    : `${items.reduce((s, i) => s + i.quantity, 0)} товаров`}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={onClearCart}
                  className="text-xs text-[#7A837C] hover:text-rose-600 flex items-center gap-1 transition p-1.5"
                  title="Очистить корзину"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-lg text-[#5C665F] hover:bg-[#F3EDE2] hover:text-[#143628] flex items-center justify-center transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Progress to free shipping */}
          {items.length > 0 && (
            <div className="px-6 py-3 bg-[#F3EDE2] border-b border-[#E5DEC9]">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-[#1C241E]">
                  {isFreeDelivery ? (
                    'Доставка бесплатная!'
                  ) : (
                    <>
                      До бесплатной доставки:{' '}
                      <strong className="text-[#143628] tabular-nums">
                        {formatPrice(remainingForFreeDelivery)}
                      </strong>
                    </>
                  )}
                </span>
                <span className="text-[11px] text-[#143628] font-bold tabular-nums">
                  {Math.round(freeDeliveryProgress)}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-[#E5DEC9] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#143628] rounded-full transition-all duration-300"
                  style={{ width: `${freeDeliveryProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Items List */}
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6">
                <div className="w-16 h-16 rounded-full bg-[#F3EDE2] border border-[#E5DEC9] text-[#6B746E] flex items-center justify-center mb-3">
                  <ShoppingBag className="w-7 h-7" />
                </div>
                <h3 className="font-serif text-lg font-semibold text-[#143628]">
                  Корзина пуста
                </h3>
                <p className="text-xs text-[#6B746E] mt-1 max-w-xs leading-relaxed">
                  Выберите свежие фрукты, фермерский творог или тёплый ремесленный хлеб из нашего каталога.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-4 px-5 py-2.5 rounded-xl bg-[#143628] text-[#FAF8F4] text-xs font-semibold hover:bg-[#1D4D39] transition"
                >
                  Перейти к покупкам
                </button>
              </div>
            ) : (
              items.map((item) => {
                const maxStock =
                  typeof item.product.stockQuantity === 'number'
                    ? item.product.stockQuantity
                    : undefined;
                const atMax = maxStock !== undefined && item.quantity >= maxStock;

                return (
                  <div
                    key={item.product.id}
                    className="flex items-center gap-3 p-3 bg-white rounded-2xl border border-[#E5DEC9]"
                  >
                    <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-[#F3EDE2] border border-[#E5DEC9]">
                      <ProductArtwork product={item.product} variant="thumb" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-semibold text-[#1C241E] line-clamp-1">
                        {item.product.name}
                      </h4>
                      <div className="text-[11px] text-[#6B746E] mb-1.5 tabular-nums">
                        {item.product.weight} · {formatPrice(item.product.price)}/{item.product.unit}
                      </div>

                      <div className="flex items-center justify-between">
                        {/* Quantity stepper */}
                        <div className="flex items-center gap-2 bg-[#FAF8F4] rounded-lg p-1 border border-[#E5DEC9]">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
                            className="w-5 h-5 rounded flex items-center justify-center text-[#143628] hover:bg-[#F3EDE2] transition"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-bold text-[#1C241E] min-w-4 text-center tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={atMax}
                            onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                            className="w-5 h-5 rounded flex items-center justify-center text-[#143628] hover:bg-[#F3EDE2] disabled:opacity-40 disabled:cursor-not-allowed transition"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="text-xs font-bold text-[#143628] tabular-nums">
                          {formatPrice(item.product.price * item.quantity)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom Actions & Summary */}
          {items.length > 0 && (
            <div className="border-t border-[#E5DEC9] p-6 bg-white space-y-4">
              {/* Promo code form */}
              <form onSubmit={handleApply} className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-[#7A837C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Промокод (СВЕЖО)"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#E5DEC9] text-xs text-[#1C241E] placeholder:text-[#7A837C] focus:outline-none focus:border-[#143628] bg-[#FAF8F4] uppercase font-medium"
                  />
                </div>
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] rounded-xl text-xs font-semibold transition whitespace-nowrap"
                >
                  Применить
                </button>
              </form>

              {promoMessage && (
                <div className={`text-xs ${promoMessage.success ? 'text-[#143628] font-medium' : 'text-rose-600'}`}>
                  {promoMessage.text}
                </div>
              )}

              {/* Eco package toggle */}
              <label className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F4] border border-[#E5DEC9] cursor-pointer">
                <div className="flex items-center gap-2">
                  <Leaf className="w-4 h-4 text-[#143628]" />
                  <span className="text-xs text-[#1C241E] font-medium">Эко-упаковка из переработанного крафта</span>
                </div>
                <input
                  type="checkbox"
                  checked={ecoPackage}
                  onChange={(e) => setEcoPackage(e.target.checked)}
                  className="w-4 h-4 accent-[#143628] rounded border-[#DDD4C1]"
                />
              </label>

              {/* Price Breakdown */}
              <div className="space-y-1.5 text-xs text-[#5C665F]">
                <div className="flex justify-between">
                  <span>Стоимость товаров:</span>
                  <span className="font-semibold text-[#1C241E] tabular-nums">{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Доставка:</span>
                  <span className={`font-semibold tabular-nums ${deliveryFee === 0 ? 'text-[#143628]' : 'text-[#1C241E]'}`}>
                    {deliveryFee === 0 ? 'Бесплатно' : formatPrice(deliveryFee)}
                  </span>
                </div>
                {promoDiscount > 0 && (
                  <div className="flex justify-between text-[#D97706] font-semibold">
                    <span>Скидка по промокоду:</span>
                    <span className="tabular-nums">-{formatPrice(promoDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-[#1C241E] pt-2 border-t border-[#E5DEC9]">
                  <span>Итого к оплате:</span>
                  <span className="text-[#143628] tabular-nums">{formatPrice(total)}</span>
                </div>
              </div>

              {/* Google Drive Shopping List Save Status */}
              {driveSuccessLink && (
                <div className="p-2.5 bg-[#F3EDE2] border border-[#E5DEC9] text-[#143628] rounded-xl text-xs flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-[#143628] shrink-0" />
                    <span>Список сохранен на Диске!</span>
                  </div>
                  <a
                    href={driveSuccessLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold underline text-[#143628] hover:text-[#1D4D39] flex items-center gap-0.5"
                  >
                    <span>Открыть</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              {/* Action buttons: Save list to Drive + Checkout */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onProceedToCheckout}
                  className="w-full py-3.5 px-4 rounded-xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition"
                >
                  <span>Перейти к оформлению</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleSaveToDrive}
                  disabled={isSavingToDrive}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#FAF8F4] hover:bg-[#F3EDE2] border border-[#E5DEC9] text-[#143628] text-xs font-semibold flex items-center justify-center gap-2 transition disabled:opacity-50"
                >
                  {isSavingToDrive ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#143628]" />
                  ) : (
                    <HardDrive className="w-3.5 h-3.5 text-[#D97706]" />
                  )}
                  <span>Сохранить список на Google Диск</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
