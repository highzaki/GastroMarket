import React, { useMemo, useState } from 'react';
import {
  ChefHat,
  Check,
  Minus,
  Plus,
  ShoppingBag,
  UtensilsCrossed,
  BookOpen,
} from 'lucide-react';
import type { CartItem, Product, RecipeFilter } from '../types';
import {
  RECIPES,
  RECIPE_FILTERS,
  RECIPE_TAG_LABELS,
  buildEnrichedRecipes,
  type EnrichedRecipe,
} from '../data/recipes';
import { useCurrency } from '../context/CurrencyContext';

interface RecipeRecommendationFeedProps {
  catalogProducts: Product[];
  cartItems: CartItem[];
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onAddMissingIngredients: (products: Product[], recipeTitle: string) => void;
  onOpenRecipe: (enrichedRecipe: EnrichedRecipe) => void;
  onOpenCart: () => void;
}

const RecipePhoto: React.FC<{ src: string; alt: string }> = ({ src, alt }) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-full bg-[#F3EDE2] flex flex-col items-center justify-center p-6 text-center text-[#5C665F]">
        <UtensilsCrossed className="w-8 h-8 text-[#1D4D39]/50 mb-2" />
        <span className="font-serif text-sm text-[#143628] font-medium line-clamp-2">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
    />
  );
};

export const RecipeRecommendationFeed: React.FC<RecipeRecommendationFeedProps> = ({
  catalogProducts,
  cartItems,
  onAddToCart,
  onUpdateQuantity,
  onAddMissingIngredients,
  onOpenRecipe,
  onOpenCart,
}) => {
  const { formatPrice } = useCurrency();
  const [activeFilter, setActiveFilter] = useState<RecipeFilter>('all');

  const feedSummary = useMemo(
    () => buildEnrichedRecipes(RECIPES, catalogProducts, cartItems, activeFilter),
    [catalogProducts, cartItems, activeFilter]
  );

  const visibleFilters = useMemo(() => {
    if (feedSummary.hasCartItems) {
      return RECIPE_FILTERS;
    }
    return RECIPE_FILTERS.filter((f) => f.id !== 'cart_match');
  }, [feedSummary.hasCartItems]);

  // If cart was cleared while user was on 'cart_match', fall back to 'all'
  const effectiveFilter: RecipeFilter =
    activeFilter === 'cart_match' && !feedSummary.hasCartItems ? 'all' : activeFilter;

  const displayedRecipes = useMemo(() => {
    if (effectiveFilter === activeFilter) return feedSummary.items;
    return buildEnrichedRecipes(RECIPES, catalogProducts, cartItems, effectiveFilter).items;
  }, [effectiveFilter, activeFilter, feedSummary.items, catalogProducts, cartItems]);

  return (
    <section
      id="recipes-section"
      aria-label="Рекомендательная лента рецептов из продуктов магазина"
      className="space-y-5"
    >
      {/* Editorial Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-3 border-b border-[#E5DEC9]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4D39] mb-1">
            <ChefHat className="w-3.5 h-3.5 text-[#D97706]" />
            <span>Кухня из витрины</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#5C665F] font-medium">
              {feedSummary.cartMatchedCount > 0
                ? `Совпадения с корзиной в ${feedSummary.cartMatchedCount} блюдах`
                : 'Все ингредиенты из свежего каталога'}
            </span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#143628] tracking-tight text-balance">
            Что приготовить из наших продуктов
          </h2>
        </div>

        {/* Interactive Filter Tabs (single-line, zero wrap) */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 no-scrollbar"
          role="tablist"
          aria-label="Фильтры рецептов"
        >
          {visibleFilters.map((tab) => {
            const isActive = effectiveFilter === tab.id;
            const count = feedSummary.countsByFilter[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveFilter(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-[#143628] text-[#FAF8F4]'
                    : 'bg-white text-[#4A554E] border border-[#E5DEC9] hover:border-[#143628]/40 hover:text-[#143628]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    isActive ? 'text-[#E59220]' : 'text-[#8E9690]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty cart-match informational note if cart items don't overlap with any recipe yet */}
      {effectiveFilter === 'cart_match' && feedSummary.cartMatchedCount === 0 && (
        <div className="bg-[#F3EDE2]/70 border border-[#E5DEC9] rounded-2xl px-4 py-3 text-xs text-[#4A554E]">
          Товары в вашей корзине пока не пересекаются с подборкой — показываем блюда с самым быстрым добором ингредиентов.
        </div>
      )}

      {/* Recipe Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {displayedRecipes.map((enriched) => {
          const {
            recipe,
            ingredients,
            inCartCount,
            totalCount,
            missingAvailableIngredients,
            outOfStockIngredients,
            missingPrice,
            totalRecipePrice,
            matchPercent,
          } = enriched;

          const primaryTagLabel = RECIPE_TAG_LABELS[recipe.tags[0]];
          const missingProducts = missingAvailableIngredients
            .map((i) => i.product)
            .filter((p): p is Product => Boolean(p));
          const allAvailableInCart =
            missingAvailableIngredients.length === 0 && outOfStockIngredients.length === 0;

          return (
            <article
              key={recipe.id}
              className="group bg-white rounded-3xl border border-[#E5DEC9] hover:border-[#CBBFA6] overflow-hidden flex flex-col justify-between transition-colors"
            >
              <div>
                {/* 4:3 Editorial Photo */}
                <div
                  onClick={() => onOpenRecipe(enriched)}
                  className="relative aspect-[4/3] w-full bg-[#F3EDE2] overflow-hidden cursor-pointer"
                >
                  <RecipePhoto src={recipe.image} alt={recipe.imageAlt} />
                </div>

                {/* Editorial Copy */}
                <div className="p-5 pb-3">
                  {/* Unboxed inline metadata (Zero-Pill Discipline) */}
                  <div className="text-[11px] font-medium text-[#5C665F] tabular-nums flex items-center gap-1.5 flex-wrap">
                    <span className="text-[#1D4D39] font-semibold">{primaryTagLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{recipe.prepMinutes} мин</span>
                    <span aria-hidden="true">·</span>
                    <span>{recipe.caloriesPerServing} ккал</span>
                    <span aria-hidden="true">·</span>
                    <span>{recipe.servings} порц.</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenRecipe(enriched)}
                    className="text-left mt-1.5 block w-full"
                  >
                    <h3 className="font-serif text-lg sm:text-xl font-semibold text-[#143628] leading-snug text-balance group-hover:text-[#1D4D39] transition-colors">
                      {recipe.title}
                    </h3>
                  </button>

                  <p className="text-xs text-[#5C665F] mt-1.5 line-clamp-2 leading-relaxed">
                    {recipe.subtitle}
                  </p>

                  {/* Cart Match Readiness Line */}
                  <div className="mt-3.5">
                    <div className="flex items-center justify-between text-[11px] tabular-nums mb-1.5">
                      {allAvailableInCart ? (
                        <span className="font-semibold text-[#1D4D39]">
                          Все {totalCount} продуктов уже в корзине ✓
                        </span>
                      ) : inCartCount > 0 ? (
                        <span className="font-semibold text-[#143628]">
                          В корзине {inCartCount} из {totalCount} · не хватает{' '}
                          {missingAvailableIngredients.length}
                        </span>
                      ) : (
                        <span className="font-medium text-[#5C665F]">
                          {totalCount} продуктов из каталога · ~{formatPrice(totalRecipePrice)}
                        </span>
                      )}

                      {inCartCount > 0 && (
                        <span className="font-semibold text-[#1D4D39]">{matchPercent}%</span>
                      )}
                    </div>

                    {inCartCount > 0 && (
                      <div className="h-1 w-full bg-[#F3EDE2] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#1D4D39] transition-all duration-300"
                          style={{ width: `${matchPercent}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Interactive Per-Ingredient Checklist */}
                  <div className="mt-3.5 pt-2.5 border-t border-[#EFE8D6] divide-y divide-[#F4EFE2]">
                    {ingredients.map((item) => {
                      const prod = item.product;
                      if (!prod) return null;
                      const isAtMax =
                        item.stockLimit !== undefined && item.cartQuantity >= item.stockLimit;

                      return (
                        <div
                          key={item.productId}
                          className="py-1.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span
                              className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${
                                item.isInCart
                                  ? 'bg-[#1D4D39] border-[#1D4D39] text-white'
                                  : item.isAvailable
                                  ? 'border-[#D5CCB8] bg-[#FAF8F4]'
                                  : 'border-[#E5DEC9] bg-[#F3EDE2]'
                              }`}
                            >
                              {item.isInCart && <Check className="w-2.5 h-2.5" />}
                            </span>
                            <span
                              className={`truncate ${
                                item.isAvailable
                                  ? 'text-[#1C241E] font-medium'
                                  : 'text-[#8E9690] line-through'
                              }`}
                              title={prod.name}
                            >
                              {prod.name}
                            </span>
                            <span className="text-[11px] text-[#7A837C] shrink-0 tabular-nums">
                              {item.amountLabel}
                            </span>
                          </div>

                          <div className="shrink-0">
                            {!item.isAvailable ? (
                              <span className="text-[11px] text-[#8E9690] whitespace-nowrap">
                                Нет
                              </span>
                            ) : item.isInCart ? (
                              <div className="inline-flex items-center gap-1 bg-[#F3EDE2] rounded-lg px-1 py-0.5 border border-[#E5DEC9]">
                                <button
                                  type="button"
                                  aria-label={`Уменьшить ${prod.name}`}
                                  onClick={() =>
                                    onUpdateQuantity(prod.id, item.cartQuantity - 1)
                                  }
                                  className="w-5 h-5 rounded flex items-center justify-center text-[#143628] hover:bg-white transition"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <span className="text-[11px] font-bold text-[#143628] tabular-nums min-w-[14px] text-center">
                                  {item.cartQuantity}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Добавить ещё ${prod.name}`}
                                  disabled={isAtMax}
                                  onClick={() =>
                                    onUpdateQuantity(prod.id, item.cartQuantity + 1)
                                  }
                                  className="w-5 h-5 rounded flex items-center justify-center text-[#143628] hover:bg-white disabled:opacity-35 disabled:cursor-not-allowed transition"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onAddToCart(prod)}
                                className="px-2 py-1 rounded-lg border border-[#E5DEC9] bg-[#FAF8F4] hover:border-[#143628]/50 hover:bg-[#F3EDE2] text-[#143628] font-semibold text-[11px] tabular-nums inline-flex items-center gap-1 transition whitespace-nowrap"
                              >
                                <Plus className="w-3 h-3 text-[#D97706]" />
                                <span>{formatPrice(prod.price)}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="px-5 pb-5 pt-2 flex items-center gap-2">
                {missingAvailableIngredients.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onAddMissingIngredients(missingProducts, recipe.title)}
                    className="flex-1 min-w-0 py-2.5 px-3.5 rounded-xl bg-[#143628] hover:bg-[#1D4D39] active:scale-[0.99] text-[#FAF8F4] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <ShoppingBag className="w-3.5 h-3.5 text-[#E59220] shrink-0" />
                    <span className="truncate tabular-nums">
                      {inCartCount > 0
                        ? `Недостающие (${missingAvailableIngredients.length}) · ${formatPrice(missingPrice)}`
                        : `Все ингредиенты (${missingAvailableIngredients.length}) · ${formatPrice(missingPrice)}`}
                    </span>
                  </button>
                ) : allAvailableInCart ? (
                  <button
                    type="button"
                    onClick={onOpenCart}
                    className="flex-1 min-w-0 py-2.5 px-3.5 rounded-xl bg-[#EEF4EE] hover:bg-[#E2EDE2] border border-[#C6DBC6] text-[#143628] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <Check className="w-3.5 h-3.5 text-[#1D4D39] shrink-0" />
                    <span className="truncate">В корзине · оформить</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="flex-1 min-w-0 py-2.5 px-3.5 rounded-xl bg-[#F3EDE2] border border-[#E5DEC9] text-[#7A837C] text-xs font-semibold cursor-not-allowed truncate"
                  >
                    Часть позиций закончилась
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenRecipe(enriched)}
                  className="shrink-0 px-3.5 py-2.5 rounded-xl border border-[#DDD4C1] bg-white hover:bg-[#FAF8F4] hover:border-[#143628]/40 text-[#143628] text-xs font-semibold inline-flex items-center gap-1.5 transition whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#D97706]" />
                  <span>Рецепт</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
