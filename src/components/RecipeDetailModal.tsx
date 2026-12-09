import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Check,
  ShoppingBag,
  Clock,
  Users,
  Flame,
  UtensilsCrossed,
} from 'lucide-react';
import type { CartItem, Product, Recipe } from '../types';
import { RECIPE_TAG_LABELS, buildEnrichedRecipes } from '../data/recipes';
import { useCurrency } from '../context/CurrencyContext';
import { ProductArtwork } from './ProductArtwork';

interface RecipeDetailModalProps {
  recipe: Recipe | null;
  catalogProducts: Product[];
  cartItems: CartItem[];
  onClose: () => void;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onAddIngredients: (products: Product[], recipeTitle: string) => void;
  onOpenCart: () => void;
}

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
  recipe,
  catalogProducts,
  cartItems,
  onClose,
  onAddToCart,
  onUpdateQuantity,
  onAddIngredients,
  onOpenCart,
}) => {
  const { formatPrice } = useCurrency();
  const [imgFailed, setImgFailed] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});

  const enriched = useMemo(() => {
    if (!recipe) return null;
    return buildEnrichedRecipes([recipe], catalogProducts, cartItems, 'all').items[0] || null;
  }, [recipe, catalogProducts, cartItems]);

  // Reset image fallback & initialize checked missing ingredients whenever a recipe opens
  useEffect(() => {
    setImgFailed(false);
    if (!recipe) {
      setSelectedIds({});
      return;
    }
    const cartIdSet = new Set(cartItems.map((c) => c.product.id));
    const productMap = new Map(catalogProducts.map((p) => [p.id, p]));
    const next: Record<string, boolean> = {};
    recipe.ingredients.forEach((spec) => {
      const prod = productMap.get(spec.productId);
      const stockLimit =
        prod && typeof prod.stockQuantity === 'number' ? prod.stockQuantity : undefined;
      const available = Boolean(
        prod && prod.inStock && (stockLimit === undefined || stockLimit > 0)
      );
      if (available && !cartIdSet.has(spec.productId)) {
        next[spec.productId] = true;
      }
    });
    setSelectedIds(next);
  }, [recipe?.id]);

  // Close on Escape
  useEffect(() => {
    if (!recipe) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [recipe, onClose]);

  if (!recipe || !enriched) return null;

  const {
    ingredients,
    inCartCount,
    totalCount,
    missingAvailableIngredients,
    outOfStockIngredients,
  } = enriched;

  const selectedMissingProducts = missingAvailableIngredients
    .filter((item) => selectedIds[item.productId] && item.product)
    .map((item) => item.product as Product);

  const selectedMissingTotal = selectedMissingProducts.reduce(
    (sum, p) => sum + p.price,
    0
  );

  const allMissingChecked =
    missingAvailableIngredients.length > 0 &&
    missingAvailableIngredients.every((item) => selectedIds[item.productId]);

  const toggleAllMissing = () => {
    const nextValue = !allMissingChecked;
    const updated: Record<string, boolean> = { ...selectedIds };
    missingAvailableIngredients.forEach((item) => {
      updated[item.productId] = nextValue;
    });
    setSelectedIds(updated);
  };

  const toggleSingle = (productId: string) => {
    setSelectedIds((prev) => ({
      ...prev,
      [productId]: !prev[productId],
    }));
  };

  const tagSummary = recipe.tags.map((t) => RECIPE_TAG_LABELS[t]).join(' · ');
  const allAvailableInCart =
    missingAvailableIngredients.length === 0 && outOfStockIngredients.length === 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0E261C]/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="recipe-modal-title"
        className="relative w-full max-w-2xl bg-[#FAF8F4] rounded-3xl shadow-2xl border border-[#E5DEC9] overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть рецепт"
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-[#FAF8F4]/92 backdrop-blur-md text-[#143628] hover:bg-white border border-[#E5DEC9] flex items-center justify-center shadow-sm transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1">
          {/* Dish Photo Header */}
          <div className="relative h-56 sm:h-68 w-full bg-[#F3EDE2]">
            {recipe.image && !imgFailed ? (
              <img
                src={recipe.image}
                alt={recipe.imageAlt}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-[#5C665F] p-6">
                <UtensilsCrossed className="w-9 h-9 text-[#1D4D39]/50 mb-2" />
                <span className="font-serif text-base text-[#143628]">{recipe.title}</span>
              </div>
            )}
          </div>

          <div className="p-6 space-y-6">
            {/* Title & Editorial Metadata */}
            <div>
              <div className="text-xs font-medium text-[#5C665F] tabular-nums flex items-center flex-wrap gap-2 mb-2">
                <span className="font-semibold text-[#1D4D39]">{tagSummary}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#D97706]" />
                  {recipe.prepMinutes} мин
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#1D4D39]" />
                  {recipe.servings} порции
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-[#D97706]" />~
                  {recipe.caloriesPerServing} ккал
                </span>
              </div>

              <h2
                id="recipe-modal-title"
                className="font-serif text-2xl sm:text-3xl font-semibold text-[#143628] leading-snug text-balance"
              >
                {recipe.title}
              </h2>

              <p className="text-sm text-[#4A554E] leading-relaxed mt-2.5">
                {recipe.description}
              </p>
            </div>

            {/* Interactive Ingredients Catalog Section */}
            <div className="bg-white rounded-2xl border border-[#E5DEC9] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFE8D6]">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#143628]">
                    Ингредиенты из магазина
                  </h3>
                  <p className="text-xs text-[#5C665F] tabular-nums mt-0.5">
                    {inCartCount === totalCount
                      ? `Все ${totalCount} продуктов уже в корзине`
                      : `В корзине ${inCartCount} из ${totalCount} · отметьте недостающие или добавьте поштучно`}
                  </p>
                </div>

                {missingAvailableIngredients.length > 1 && (
                  <button
                    type="button"
                    onClick={toggleAllMissing}
                    className="text-xs font-semibold text-[#1D4D39] hover:text-[#143628] underline underline-offset-2 whitespace-nowrap"
                  >
                    {allMissingChecked ? 'Снять выбор' : 'Выбрать все недостающие'}
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#F3EDE2]">
                {ingredients.map((item) => {
                  const prod = item.product;
                  if (!prod) return null;
                  const isChecked = Boolean(selectedIds[item.productId]);
                  const isAtMax =
                    item.stockLimit !== undefined && item.cartQuantity >= item.stockLimit;

                  return (
                    <div
                      key={item.productId}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Selection Checkbox for Missing Available Items */}
                        {item.isInCart ? (
                          <span
                            title="Уже в корзине"
                            className="w-5 h-5 rounded-md bg-[#1D4D39] text-white flex items-center justify-center shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        ) : item.isAvailable ? (
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isChecked}
                            aria-label={`Выбрать ${prod.name}`}
                            onClick={() => toggleSingle(item.productId)}
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition ${
                              isChecked
                                ? 'bg-[#143628] border-[#143628] text-white'
                                : 'bg-[#FAF8F4] border-[#CBBFA6] hover:border-[#143628]'
                            }`}
                          >
                            {isChecked && <Check className="w-3.5 h-3.5" />}
                          </button>
                        ) : (
                          <span className="w-5 h-5 rounded-md border border-[#E5DEC9] bg-[#F3EDE2] shrink-0" />
                        )}

                        {/* Product Thumb */}
                        <div className="w-11 h-11 rounded-xl overflow-hidden border border-[#E5DEC9] bg-[#F3EDE2] shrink-0">
                          <ProductArtwork product={prod} variant="thumb" />
                        </div>

                        {/* Product Name + Recipe Amount + Stock */}
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-semibold text-[#143628] truncate">
                            {prod.name}
                          </div>
                          <div className="text-[11px] text-[#5C665F] tabular-nums flex items-center gap-1.5 flex-wrap mt-0.5">
                            <span>По рецепту: {item.amountLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{prod.weight}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#143628]">
                              {formatPrice(prod.price)}
                            </span>
                            {!item.isAvailable ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-rose-700 font-semibold">Нет в наличии</span>
                              </>
                            ) : item.stockLimit !== undefined && item.stockLimit <= 5 ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-700 font-semibold">
                                  Осталось {item.stockLimit}
                                </span>
                              </>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {/* Individual Stepper / Add Button */}
                      <div className="shrink-0">
                        {!item.isAvailable ? (
                          <span className="text-xs text-[#8E9690] font-medium">Закончился</span>
                        ) : item.isInCart ? (
                          <div className="inline-flex items-center gap-1.5 bg-[#143628] text-[#FAF8F4] rounded-xl p-1">
                            <button
                              type="button"
                              aria-label={`Уменьшить ${prod.name}`}
                              onClick={() =>
                                onUpdateQuantity(prod.id, item.cartQuantity - 1)
                              }
                              className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center transition"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-xs font-bold tabular-nums min-w-[20px] text-center">
                              {item.cartQuantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Увеличить ${prod.name}`}
                              disabled={isAtMax}
                              onClick={() =>
                                onUpdateQuantity(prod.id, item.cartQuantity + 1)
                              }
                              className="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onAddToCart(prod)}
                            className="px-3 py-1.5 rounded-xl border border-[#DDD4C1] bg-[#FAF8F4] hover:bg-[#F3EDE2] hover:border-[#143628]/50 text-[#143628] text-xs font-semibold inline-flex items-center gap-1 transition whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5 text-[#D97706]" />
                            <span>В корзину</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Step-by-step Preparation */}
            <div className="space-y-3">
              <h3 className="font-serif text-lg font-semibold text-[#143628]">
                Как приготовить
              </h3>
              <ol className="space-y-2.5">
                {recipe.steps.map((step, index) => (
                  <li
                    key={index}
                    className="flex items-start gap-3 bg-white rounded-2xl border border-[#E5DEC9] p-3.5 text-xs sm:text-sm text-[#2C3630] leading-relaxed"
                  >
                    <span className="w-6 h-6 rounded-full bg-[#F3EDE2] border border-[#E5DEC9] text-[#143628] font-serif font-semibold text-xs flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        {/* Sticky Modal Footer CTA */}
        <div className="border-t border-[#E5DEC9] bg-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {selectedMissingProducts.length > 0 ? (
            <>
              <div className="text-xs text-[#5C665F] tabular-nums">
                Выбрано к добавлению:{' '}
                <span className="font-semibold text-[#143628]">
                  {selectedMissingProducts.length} поз. · {formatPrice(selectedMissingTotal)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onAddIngredients(selectedMissingProducts, recipe.title)}
                className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
              >
                <ShoppingBag className="w-4 h-4 text-[#E59220]" />
                <span className="tabular-nums">
                  Добавить выбранные ({selectedMissingProducts.length}) ·{' '}
                  {formatPrice(selectedMissingTotal)}
                </span>
              </button>
            </>
          ) : allAvailableInCart ? (
            <>
              <div className="text-xs font-semibold text-[#1D4D39]">
                Все продукты рецепта уже в вашей корзине
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCart();
                }}
                className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
              >
                <ShoppingBag className="w-4 h-4 text-[#E59220]" />
                <span>Перейти в корзину</span>
              </button>
            </>
          ) : (
            <>
              <div className="text-xs text-[#5C665F]">
                Отметьте нужные продукты галочкой или добавьте их поштучно выше.
              </div>
              {missingAvailableIngredients.length > 0 && (
                <button
                  type="button"
                  onClick={toggleAllMissing}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-[#143628] text-[#143628] hover:bg-[#FAF8F4] text-xs font-semibold transition whitespace-nowrap"
                >
                  Выбрать все недостающие ({missingAvailableIngredients.length})
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
