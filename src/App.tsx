import React, { useState, useEffect, useMemo, useRef } from 'react';
import type { User } from 'firebase/auth';
import {
  ShoppingBag,
  ArrowUpDown,
  Search,
  CheckCircle,
  Coins,
} from 'lucide-react';
import { Product, ProductCategory, CartItem, Order, OrderStatus, Recipe } from './types';
import { PRODUCTS, INITIAL_ORDERS } from './data/products';
import {
  subscribeAuthUser,
  signInWithGoogleProfile,
  logout,
} from './services/firebaseAuth';
import {
  clearCartInDb,
  createOrderInDb,
  fetchProductsFromDb,
  fetchUserStoreData,
  syncCartToDb,
  updateCartItemInDb,
  updateOrderStatusInDb,
  updateProductStockInDb,
} from './services/storeApi';
import { Header } from './components/Header';
import { CategoryFilter } from './components/CategoryFilter';
import { PromoBanner } from './components/PromoBanner';
import { ProductCard } from './components/ProductCard';
import { ProductDetailModal } from './components/ProductDetailModal';
import { RecipeRecommendationFeed } from './components/RecipeRecommendationFeed';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { DeliveryTrackingView } from './components/DeliveryTrackingView';
import { OwnerAnalyticsView } from './components/OwnerAnalyticsView';
import { CurrencyProvider, useCurrency } from './context/CurrencyContext';
import { CurrencySwitcher } from './components/CurrencySwitcher';
import { GoogleDriveProvider } from './context/GoogleDriveContext';
import { GoogleDriveModal } from './components/GoogleDriveModal';
import { AssistantChatWidget } from './components/AssistantChatWidget';

function GroceryApp() {
  const { formatPrice, currencyConfig } = useCurrency();
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(PRODUCTS);
  const syncedUidRef = useRef<string | null>(null);

  // 1. Cart State with LocalStorage persistence
  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('gm_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // 2. Orders State with LocalStorage persistence (auto-migrate legacy Moscow demo order to Atyrau)
  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem('gm_orders');
      if (!saved) return INITIAL_ORDERS;
      const parsed = JSON.parse(saved) as Order[];
      if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_ORDERS;
      return parsed.map((ord) =>
        ord.address?.city === 'Москва'
          ? {
              ...ord,
              address: INITIAL_ORDERS[0].address,
              recipientPhone:
                ord.recipientPhone === '+7 (999) 456-78-90'
                  ? INITIAL_ORDERS[0].recipientPhone
                  : ord.recipientPhone,
            }
          : ord
      );
    } catch {
      return INITIAL_ORDERS;
    }
  });

  const [activeOrderId, setActiveOrderId] = useState<string>(() => {
    return orders[0]?.id || '';
  });

  // 3. Navigation & Modals State
  const [currentView, setCurrentView] = useState<'catalog' | 'tracking' | 'analytics'>('catalog');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc' | 'price_desc' | 'discount'>('popular');

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [detailRecipe, setDetailRecipe] = useState<Recipe | null>(null);

  // Promo and Package states
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [ecoPackage, setEcoPackage] = useState(true);

  // Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Google Maps Platform quota banner state (Case A)
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 2400);
  };

  // Load dynamic catalog from PostgreSQL
  useEffect(() => {
    let cancelled = false;
    fetchProductsFromDb()
      .then((dbProducts) => {
        if (!cancelled && dbProducts.length > 0) {
          setCatalogProducts(dbProducts);
        }
      })
      .catch((err) => {
        console.warn('Не удалось обновить каталог с сервера:', err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Subscribe to Firebase Auth state & sync authenticated user's cart/orders with PostgreSQL
  useEffect(() => {
    const unsubscribe = subscribeAuthUser(async (user) => {
      setAuthUser(user);
      if (!user) {
        syncedUidRef.current = null;
        return;
      }
      if (syncedUidRef.current === user.uid) return;
      syncedUidRef.current = user.uid;

      try {
        const localGuestCart = cartItemsRef.current;
        if (localGuestCart.length > 0) {
          await syncCartToDb(
            localGuestCart.map((i) => ({ productId: i.product.id, quantity: i.quantity }))
          );
        }
        const userData = await fetchUserStoreData();
        setCartItems(userData.cart);
        if (userData.orders.length > 0) {
          setOrders(userData.orders);
          setActiveOrderId(userData.orders[0].id);
        }
      } catch (err) {
        console.warn('Не удалось синхронизировать профиль с сервером:', err);
      }
    });
    return () => unsubscribe();
  }, []);

  const cartItemsRef = useRef<CartItem[]>(cartItems);
  cartItemsRef.current = cartItems;

  // Persist cart in localStorage for offline/guest resilience
  useEffect(() => {
    try {
      localStorage.setItem('gm_cart', JSON.stringify(cartItems));
    } catch (e) {
      console.error(e);
    }
  }, [cartItems]);

  // Persist orders in localStorage for offline/guest resilience
  useEffect(() => {
    try {
      localStorage.setItem('gm_orders', JSON.stringify(orders));
    } catch (e) {
      console.error(e);
    }
  }, [orders]);

  // Account sign-in / sign-out handlers
  const handleSignInAccount = async () => {
    try {
      const user = await signInWithGoogleProfile();
      if (user) {
        showToast(`Вы вошли как ${user.displayName || user.email || 'покупатель'}`);
      }
    } catch {
      showToast('Вход отменён или не завершён');
    }
  };

  const handleSignOutAccount = async () => {
    await logout();
    showToast('Вы вышли из аккаунта');
  };

  // Cart operations (optimistic UI + stock clamp + PostgreSQL persistence)
  const handleAddToCart = (product: Product) => {
    const stockLimit =
      typeof product.stockQuantity === 'number' ? product.stockQuantity : undefined;
    if (!product.inStock || (stockLimit !== undefined && stockLimit <= 0)) {
      showToast(`«${product.name}» сейчас нет в наличии`);
      return;
    }

    const existing = cartItems.find((item) => item.product.id === product.id);
    const nextQuantity = existing ? existing.quantity + 1 : 1;
    if (stockLimit !== undefined && nextQuantity > stockLimit) {
      showToast(`На складе осталось только ${stockLimit} ${product.unit}`);
      return;
    }

    setCartItems((prev) => {
      const found = prev.find((item) => item.product.id === product.id);
      if (found) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    showToast(`«${product.name}» добавлен в корзину`);

    if (authUser) {
      updateCartItemInDb(product.id, nextQuantity).catch((err) => {
        console.warn('Ошибка сохранения товара в корзину:', err);
      });
    }
  };

  const handleAddRecipeIngredients = (productsToAdd: Product[], recipeTitle?: string) => {
    if (productsToAdd.length === 0) return;

    const uniqueProducts = Array.from(
      new Map(productsToAdd.map((p) => [p.id, p])).values()
    );

    const dbUpdates: Array<{ productId: string; quantity: number }> = [];
    const nextCart = [...cartItemsRef.current];
    let addedCount = 0;

    uniqueProducts.forEach((product) => {
      const stockLimit =
        typeof product.stockQuantity === 'number' ? product.stockQuantity : undefined;
      if (!product.inStock || (stockLimit !== undefined && stockLimit <= 0)) {
        return;
      }
      const idx = nextCart.findIndex((item) => item.product.id === product.id);
      if (idx >= 0) {
        const currentQty = nextCart[idx].quantity;
        if (stockLimit !== undefined && currentQty >= stockLimit) {
          return;
        }
        const updatedQty = currentQty + 1;
        nextCart[idx] = { ...nextCart[idx], quantity: updatedQty };
        dbUpdates.push({ productId: product.id, quantity: updatedQty });
        addedCount += 1;
      } else {
        nextCart.push({ product, quantity: 1 });
        dbUpdates.push({ productId: product.id, quantity: 1 });
        addedCount += 1;
      }
    });

    if (addedCount === 0) {
      showToast('Доступные ингредиенты уже в корзине в максимальном количестве');
      return;
    }

    setCartItems(nextCart);
    showToast(
      recipeTitle
        ? `Добавлено ${addedCount} поз. для «${recipeTitle}»`
        : `Добавлено ${addedCount} ингредиентов в корзину`
    );

    if (authUser && dbUpdates.length > 0) {
      dbUpdates.forEach((u) => {
        updateCartItemInDb(u.productId, u.quantity).catch((err) => {
          console.warn('Ошибка сохранения ингредиента в корзину:', err);
        });
      });
    }
  };

  const handleUpdateQuantity = (productId: string, quantity: number) => {
    const prod = catalogProducts.find((p) => p.id === productId);
    const stockLimit =
      prod && typeof prod.stockQuantity === 'number' ? prod.stockQuantity : undefined;
    const clampedQty =
      stockLimit !== undefined ? Math.min(quantity, stockLimit) : quantity;

    if (stockLimit !== undefined && quantity > stockLimit) {
      showToast(`Максимальный остаток на складе: ${stockLimit} шт.`);
    }

    setCartItems((prev) => {
      if (clampedQty <= 0) {
        return prev.filter((item) => item.product.id !== productId);
      }
      return prev.map((item) =>
        item.product.id === productId ? { ...item, quantity: clampedQty } : item
      );
    });

    if (authUser) {
      updateCartItemInDb(productId, Math.max(0, clampedQty)).catch((err) => {
        console.warn('Ошибка обновления количества в корзине:', err);
      });
    }
  };

  const handleClearCart = (skipDbClear = false) => {
    setCartItems([]);
    setPromoDiscount(0);
    setPromoCode('');
    if (authUser && !skipDbClear) {
      clearCartInDb().catch((err) => {
        console.warn('Ошибка очистки корзины:', err);
      });
    }
  };

  const handleApplyPromo = (code: string) => {
    const cleaned = code.trim().toUpperCase();
    if (cleaned === 'СВЕЖО' || cleaned === 'ДОСТАВКА' || cleaned === 'WELCOME') {
      const sub = cartItems.reduce((acc, i) => acc + i.product.price * i.quantity, 0);
      setPromoCode(cleaned);
      setPromoDiscount(Math.round(sub * 0.15));
      return true;
    }
    return false;
  };

  // Order creation from checkout — transactionally updates DB stock & sales stats for all buyers
  const handleOrderCreated = async (newOrder: Order) => {
    await createOrderInDb(newOrder);

    setOrders((prev) => [newOrder, ...prev]);
    setActiveOrderId(newOrder.id);
    handleClearCart(true);
    setIsCartOpen(false);
    setCurrentView('tracking');
    showToast(`Заказ ${newOrder.orderNumber} оплачен! Курьер уже готовится.`);

    // Reload catalog so updated stockQuantity, soldCount, and inStock appear immediately
    fetchProductsFromDb()
      .then((fresh) => {
        if (fresh.length > 0) setCatalogProducts(fresh);
      })
      .catch((err) => {
        console.warn('Не удалось обновить остатки каталога после заказа:', err);
      });
  };

  // Owner stock restock / update handler
  const handleUpdateProductStock = async (
    productId: string,
    stockQuantity: number
  ) => {
    const updatedProduct = await updateProductStockInDb(productId, stockQuantity);
    setCatalogProducts((prev) =>
      prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p))
    );
    showToast(`Остаток «${updatedProduct.name}» обновлён: ${updatedProduct.stockQuantity} ${updatedProduct.unit}`);
  };

  // Update order status (for simulator/testing delivery stages)
  const handleUpdateOrderStatus = (orderId: string, newStatus: OrderStatus) => {
    let nextMinutesLeft = 28;
    let nextStages: Order['stages'] | null = null;

    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id !== orderId) return ord;

        const updatedStages = ord.stages.map((stage) => {
          if (stage.status === newStatus) {
            return { ...stage, isCompleted: true, isCurrent: true, time: 'Сейчас' };
          }
          const statusRank: Record<OrderStatus, number> = {
            accepted: 0,
            assembling: 1,
            picked_up: 2,
            on_the_way: 3,
            delivered: 4,
          };
          const isPast = statusRank[stage.status] < statusRank[newStatus];
          return {
            ...stage,
            isCompleted: isPast,
            isCurrent: false,
            time: isPast ? stage.time : 'Ожидание',
          };
        });

        const minutesLeft =
          newStatus === 'delivered'
            ? 0
            : newStatus === 'on_the_way'
            ? 8
            : newStatus === 'picked_up'
            ? 16
            : newStatus === 'assembling'
            ? 22
            : 28;

        nextMinutesLeft = minutesLeft;
        nextStages = updatedStages;

        return {
          ...ord,
          status: newStatus,
          estimatedMinutesLeft: minutesLeft,
          stages: updatedStages,
        };
      })
    );

    if (authUser && nextStages) {
      updateOrderStatusInDb(orderId, newStatus, nextMinutesLeft, nextStages).catch((err) => {
        console.warn('Ошибка обновления статуса заказа:', err);
      });
    }
  };

  // Filtered & sorted products from live PostgreSQL catalog
  const filteredProducts = useMemo(() => {
    let result = [...catalogProducts];

    if (selectedCategory !== 'all') {
      result = result.filter((p) => p.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.origin.toLowerCase().includes(q)
      );
    }

    if (sortBy === 'price_asc') {
      result.sort((a, b) => a.price - b.price);
    } else if (sortBy === 'price_desc') {
      result.sort((a, b) => b.price - a.price);
    } else if (sortBy === 'discount') {
      result.sort((a, b) => {
        const discA = a.oldPrice ? a.oldPrice - a.price : 0;
        const discB = b.oldPrice ? b.oldPrice - b.price : 0;
        return discB - discA;
      });
    }

    return result;
  }, [catalogProducts, selectedCategory, searchQuery, sortBy]);

  // Product counts by category
  const activeCountByCategory = useMemo(() => {
    const counts: Record<string, number> = { all: catalogProducts.length };
    catalogProducts.forEach((p) => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return counts;
  }, [catalogProducts]);

  // Cart totals
  const cartSubtotal = cartItems.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
  const cartItemCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  const deliveryFee = cartItems.length === 0 ? 0 : cartSubtotal >= 1200 ? 0 : 199;
  const cartTotal = Math.max(0, cartSubtotal + deliveryFee - promoDiscount);

  // Active uncompleted orders count
  const activeOrdersCount = orders.filter((o) => o.status !== 'delivered').length;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F4] text-[#1C241E] font-sans">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Toast popup */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#143628] text-[#FAF8F4] text-xs font-semibold px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 border border-[#26644B] animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CheckCircle className="w-4 h-4 text-[#E59220] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main App Header */}
      <Header
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        cartItemCount={cartItemCount}
        cartTotal={cartTotal}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenDrive={() => setIsDriveModalOpen(true)}
        activeOrdersCount={activeOrdersCount}
        currentView={currentView}
        onNavigateToTracking={() => setCurrentView('tracking')}
        onNavigateToCatalog={() => setCurrentView('catalog')}
        onNavigateToAnalytics={() => setCurrentView('analytics')}
        deliveryAddress="Атырау, просп. Сатпаева, 24"
        authUser={authUser}
        onSignInAccount={handleSignInAccount}
        onSignOutAccount={handleSignOutAccount}
      />

      {/* Main Body Content */}
      <main className="flex-1">
        {currentView === 'analytics' ? (
          /* Store Owner Weekly Sales Analytics & Inventory Screen */
          <OwnerAnalyticsView
            authUser={authUser}
            products={catalogProducts}
            onSignInAccount={handleSignInAccount}
            onBackToCatalog={() => setCurrentView('catalog')}
            onUpdateProductStock={handleUpdateProductStock}
          />
        ) : currentView === 'tracking' ? (
          /* Delivery Tracking Screen */
          <DeliveryTrackingView
            orders={orders}
            activeOrderId={activeOrderId}
            onSelectOrder={setActiveOrderId}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onBackToCatalog={() => setCurrentView('catalog')}
          />
        ) : (
          /* Catalog & Storefront Screen */
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
            {/* Editorial Art Hero Banner */}
            <PromoBanner
              onExploreCatalog={() => {
                document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
              }}
              onShowDiscounts={() => {
                setSelectedCategory('all');
                setSortBy('discount');
                document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            {/* Cart-Aware Editorial Recipe Recommendation Feed */}
            <RecipeRecommendationFeed
              catalogProducts={catalogProducts}
              cartItems={cartItems}
              onAddToCart={handleAddToCart}
              onUpdateQuantity={handleUpdateQuantity}
              onAddMissingIngredients={handleAddRecipeIngredients}
              onOpenRecipe={(enriched) => setDetailRecipe(enriched.recipe)}
              onOpenCart={() => setIsCartOpen(true)}
            />

            {/* Category Filter & Currency / Sort Toolbar */}
            <div id="catalog-section" className="space-y-4 scroll-mt-20">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-2 border-b border-[#E5DEC9]">
                <div className="flex items-baseline gap-3 flex-wrap">
                  <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#143628] tracking-tight">
                    Витрина продуктов
                  </h2>
                  <span className="text-xs font-medium text-[#5C665F] tabular-nums">
                    {filteredProducts.length} позиций · {currencyConfig.label} ({currencyConfig.symbol})
                  </span>
                </div>

                <div className="flex items-center flex-wrap gap-2.5">
                  {/* Currency switcher right above the products */}
                  <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-[#E5DEC9]">
                    <Coins className="w-3.5 h-3.5 text-[#D97706]" />
                    <span className="text-[11px] font-semibold text-[#5C665F]">Валюта:</span>
                    <CurrencySwitcher variant="segmented" />
                  </div>

                  {/* Sort selector */}
                  <div className="flex items-center gap-1.5 bg-white px-3 py-2 rounded-xl border border-[#E5DEC9] text-xs text-[#5C665F]">
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#1D4D39]" />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as any)}
                      className="bg-transparent font-semibold text-[#143628] focus:outline-none cursor-pointer text-xs"
                    >
                      <option value="popular">По популярности</option>
                      <option value="price_asc">Сначала недорогие</option>
                      <option value="price_desc">Сначала премиум</option>
                      <option value="discount">По скидкам</option>
                    </select>
                  </div>
                </div>
              </div>

              <CategoryFilter
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                activeCountByCategory={activeCountByCategory}
              />
            </div>

            {/* Products Grid */}
            {filteredProducts.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-[#E5DEC9]">
                <Search className="w-10 h-10 text-[#B8B09E] mx-auto mb-3" />
                <h3 className="font-serif text-xl font-semibold text-[#143628]">Товары не найдены</h3>
                <p className="text-xs text-[#5C665F] mt-1.5 max-w-sm mx-auto">
                  По запросу «{searchQuery}» ничего не найдено. Попробуйте изменить формулировку или сбросить фильтры.
                </p>
                <button
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('all');
                  }}
                  className="mt-4 px-5 py-2.5 rounded-xl bg-[#143628] text-[#FAF8F4] text-xs font-semibold hover:bg-[#1D4D39] transition"
                >
                  Сбросить фильтры
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 sm:gap-5">
                {filteredProducts.map((product) => {
                  const inCartItem = cartItems.find((i) => i.product.id === product.id);
                  const quantity = inCartItem ? inCartItem.quantity : 0;

                  return (
                    <ProductCard
                      key={product.id}
                      product={product}
                      quantity={quantity}
                      onAddToCart={handleAddToCart}
                      onUpdateQuantity={handleUpdateQuantity}
                      onOpenDetails={(p) => setDetailProduct(p)}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Floating Bottom Cart Bar (on Mobile when items exist and in catalog) */}
      {cartItemCount > 0 && currentView === 'catalog' && (
        <div className="fixed bottom-4 inset-x-4 sm:hidden z-30">
          <button
            onClick={() => setIsCartOpen(true)}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] font-bold text-sm shadow-xl flex items-center justify-between transition"
          >
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#E59220]" />
              <span>Корзина ({cartItemCount})</span>
            </div>
            <span className="font-extrabold tabular-nums">{formatPrice(cartTotal)}</span>
          </button>
        </div>
      )}

      {/* Slide-over Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        onUpdateQuantity={handleUpdateQuantity}
        onClearCart={handleClearCart}
        onProceedToCheckout={() => {
          setIsCartOpen(false);
          setIsCheckoutOpen(true);
        }}
        promoCode={promoCode}
        setPromoCode={setPromoCode}
        promoDiscount={promoDiscount}
        onApplyPromo={handleApplyPromo}
        ecoPackage={ecoPackage}
        setEcoPackage={setEcoPackage}
      />

      {/* Checkout Modal with Card Payment */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        items={cartItems}
        subtotal={cartSubtotal}
        deliveryFee={deliveryFee}
        discount={promoDiscount}
        total={cartTotal}
        ecoPackage={ecoPackage}
        onOrderCreated={handleOrderCreated}
      />

      {/* Product Detail Modal */}
      <ProductDetailModal
        product={detailProduct}
        onClose={() => setDetailProduct(null)}
        cartQuantity={
          detailProduct
            ? cartItems.find((i) => i.product.id === detailProduct.id)?.quantity || 0
            : 0
        }
        onAddToCart={handleAddToCart}
        onUpdateQuantity={handleUpdateQuantity}
      />

      {/* Recipe Detail & Ingredient Selector Modal */}
      <RecipeDetailModal
        recipe={detailRecipe}
        catalogProducts={catalogProducts}
        cartItems={cartItems}
        onClose={() => setDetailRecipe(null)}
        onAddToCart={handleAddToCart}
        onUpdateQuantity={handleUpdateQuantity}
        onAddIngredients={handleAddRecipeIngredients}
        onOpenCart={() => setIsCartOpen(true)}
      />

      {/* Google Drive Files & Settings Modal */}
      <GoogleDriveModal
        isOpen={isDriveModalOpen}
        onClose={() => setIsDriveModalOpen(false)}
      />

      {/* Autonomous AI Assistant Chatbot */}
      <AssistantChatWidget
        products={catalogProducts}
        cartItems={cartItems}
        orders={orders}
        promoCode={promoCode}
        promoDiscount={promoDiscount}
        hasMobileCartBar={cartItemCount > 0 && currentView === 'catalog'}
        onAddToCart={handleAddToCart}
        onUpdateQuantity={handleUpdateQuantity}
        onOpenProductDetail={(product) => setDetailProduct(product)}
        onOpenCart={() => setIsCartOpen(true)}
        onOpenTracking={() => setCurrentView('tracking')}
      />

      {/* Footer */}
      <footer className="bg-[#F3EDE2]/70 border-t border-[#E5DEC9] mt-14 text-[#4A554E] text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-9">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 pb-6 border-b border-[#E5DEC9]">
            <div>
              <div className="font-serif text-lg font-semibold text-[#143628] mb-2">
                Гастро<span className="italic text-[#D97706]">Маркет</span>
              </div>
              <p className="text-[#5C665F] text-[11px] leading-relaxed">
                Экспресс-доставка свежих фермерских продуктов и кулинарии по г. Атырау до вашей двери за 15–30 минут.
              </p>
            </div>

            <div>
              <div className="font-bold text-[#143628] mb-2">Безопасная оплата</div>
              <p className="text-[#5C665F] text-[11px] leading-relaxed">
                Принимаем банковские карты Visa, Mastercard и Kaspi через протокол 3D-Secure 2.0. Электронный фискальный чек ОФД РК.
              </p>
            </div>

            <div>
              <div className="font-bold text-[#143628] mb-2">Контроль качества</div>
              <p className="text-[#5C665F] text-[11px] leading-relaxed">
                100% гарантия свежести: если продукт не понравился, вернём деньги без лишних вопросов в день обращения.
              </p>
            </div>

            <div>
              <div className="font-bold text-[#143628] mb-2">Служба заботы</div>
              <p className="text-[#5C665F] text-[11px] leading-relaxed">
                Поддержка покупателей в онлайн-чате и по телефону 8 (800) 555-35-35 ежедневно с 08:00 до 23:00.
              </p>
            </div>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between text-[11px] text-[#6B746E] gap-2">
            <div>© 2026 ГастроМаркет. Все права защищены.</div>
            <div className="flex gap-4">
              <span>Политика конфиденциальности</span>
              <span>Пользовательское соглашение</span>
              <span>Оферта</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <CurrencyProvider>
      <GoogleDriveProvider>
        <GroceryApp />
      </GoogleDriveProvider>
    </CurrencyProvider>
  );
}
