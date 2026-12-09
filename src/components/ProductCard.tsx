import React from 'react';
import { Plus, Minus, Eye } from 'lucide-react';
import { Product } from '../types';
import { useCurrency } from '../context/CurrencyContext';
import { ProductArtwork } from './ProductArtwork';

interface ProductCardProps {
  product: Product;
  quantity: number;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onOpenDetails: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  quantity,
  onAddToCart,
  onUpdateQuantity,
  onOpenDetails,
}) => {
  const { formatPrice } = useCurrency();
  const stockLimit =
    typeof product.stockQuantity === 'number' ? product.stockQuantity : undefined;
  const isOutOfStock =
    !product.inStock || (stockLimit !== undefined && stockLimit <= 0);
  const isLowStock =
    !isOutOfStock && stockLimit !== undefined && stockLimit <= 5;
  const isAtMaxStock =
    stockLimit !== undefined && quantity >= stockLimit;

  return (
    <article
      className={`group relative bg-white rounded-2xl border border-[#E5DEC9] hover:border-[#143628]/40 hover:shadow-md transition-all duration-200 flex flex-col justify-between overflow-hidden ${
        isOutOfStock ? 'opacity-80' : ''
      }`}
    >
      {/* Top Visual Slot */}
      <div
        className="relative h-44 sm:h-48 w-full bg-[#F3EDE2] overflow-hidden cursor-pointer"
        onClick={() => onOpenDetails(product)}
      >
        <ProductArtwork
          product={product}
          variant="card"
          className={`transition-transform duration-300 ease-out ${
            isOutOfStock ? 'grayscale opacity-60' : 'group-hover:scale-[1.03]'
          }`}
        />

        {/* Single Restraint Corner Tag */}
        {isOutOfStock ? (
          <div className="absolute top-2.5 left-2.5">
            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#1C241E]/90 text-[#FAF8F4]">
              Нет в наличии
            </span>
          </div>
        ) : (
          product.badge && (
            <div className="absolute top-2.5 left-2.5">
              <span
                className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${
                  product.badge === 'Скидка'
                    ? 'bg-[#D97706] text-white'
                    : product.badge === 'Хит'
                    ? 'bg-[#143628] text-[#FAF8F4]'
                    : 'bg-[#FAF8F4]/95 text-[#143628] border border-[#DDD4C1]'
                }`}
              >
                {product.badge}
              </span>
            </div>
          )
        )}

        {/* Quick view hover affordance */}
        <div className="absolute inset-0 bg-[#0E261C]/15 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
          <span className="bg-[#FAF8F4]/95 text-[#143628] border border-[#E5DEC9] text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5">
            <Eye className="w-3.5 h-3.5" /> Подробнее
          </span>
        </div>

        {/* Weight label */}
        <div className="absolute bottom-2 right-2 bg-[#143628]/80 text-[#FAF8F4] text-[11px] font-medium px-2 py-0.5 rounded-md tabular-nums">
          {product.weight}
        </div>
      </div>

      {/* Product Content Details */}
      <div className="p-3.5 flex flex-col flex-1 justify-between">
        <div>
          {/* Price line */}
          <div className="flex items-baseline gap-2 mb-1.5">
            <span className="text-lg font-bold text-[#143628] tabular-nums">
              {formatPrice(product.price)}
            </span>
            {product.oldPrice && (
              <span className="text-xs text-[#8D948E] line-through tabular-nums">
                {formatPrice(product.oldPrice)}
              </span>
            )}
            <span className="text-[11px] text-[#6B746E] ml-auto">
              за {product.unit}
            </span>
          </div>

          {/* Title */}
          <h3
            onClick={() => onOpenDetails(product)}
            className="text-sm font-semibold text-[#1C241E] line-clamp-2 hover:text-[#143628] cursor-pointer transition-colors leading-snug"
          >
            {product.name}
          </h3>

          {stockLimit !== undefined && (
            <div
              className={`mt-1.5 text-[11px] font-medium tabular-nums ${
                isOutOfStock
                  ? 'text-rose-700 font-semibold'
                  : isLowStock
                  ? 'text-[#B45309] font-semibold'
                  : 'text-[#6B746E]'
              }`}
            >
              {isOutOfStock
                ? `На складе: 0 ${product.unit}`
                : isLowStock
                ? `Осталось на складе: ${stockLimit} ${product.unit}`
                : `На складе: ${stockLimit} ${product.unit}`}
            </div>
          )}
        </div>

        {/* Action Button: Stepper, Out of stock, or Add to cart */}
        <div className="mt-3 pt-2.5 border-t border-[#EFE9DC]">
          {isOutOfStock ? (
            <button
              type="button"
              disabled
              className="w-full py-2 px-3 rounded-xl bg-[#F3EDE2] text-[#7A837C] font-semibold text-xs cursor-not-allowed border border-[#E5DEC9]"
            >
              Нет в наличии
            </button>
          ) : quantity > 0 ? (
            <div className="flex items-center justify-between bg-[#143628] text-[#FAF8F4] rounded-xl p-1">
              <button
                type="button"
                onClick={() => onUpdateQuantity(product.id, quantity - 1)}
                className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center transition active:scale-90"
                aria-label="Уменьшить"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-xs font-bold px-2 select-none tabular-nums">
                {quantity} {product.unit}
              </span>
              <button
                type="button"
                disabled={isAtMaxStock}
                onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition active:scale-90"
                aria-label="Увеличить"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAddToCart(product)}
              className="w-full py-2 px-3 rounded-xl bg-[#F3EDE2] hover:bg-[#143628] hover:text-[#FAF8F4] text-[#143628] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors active:scale-[0.98] border border-[#E5DEC9] hover:border-[#143628]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>В корзину</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
