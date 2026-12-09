import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  MessageSquare,
  X,
  Send,
  RotateCcw,
  Plus,
  Minus,
  ShoppingBag,
  Navigation,
  RefreshCw,
  AlertCircle,
  Bot,
} from 'lucide-react';
import { CartItem, ChatMessage, Order, OrderStatus, Product } from '../types';
import { PRODUCTS } from '../data/products';
import { useCurrency } from '../context/CurrencyContext';
import { ProductArtwork } from './ProductArtwork';

interface AssistantChatWidgetProps {
  products?: Product[];
  cartItems: CartItem[];
  orders: Order[];
  promoCode: string;
  promoDiscount: number;
  hasMobileCartBar?: boolean;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onOpenProductDetail: (product: Product) => void;
  onOpenCart: () => void;
  onOpenTracking: () => void;
}

const STARTER_PROMPTS = [
  'Где сейчас мой заказ?',
  'Что приготовить на ужин?',
  'Покажи товары со скидкой',
  'Условия бесплатной доставки',
];

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  accepted: 'Заказ принят',
  assembling: 'Сборка заказа',
  picked_up: 'Передан курьеру',
  on_the_way: 'Курьер в пути',
  delivered: 'Доставлен',
};

const ChatProductMiniCard: React.FC<{
  product: Product;
  cartQuantity: number;
  onAddToCart: (product: Product) => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onOpenDetail: (product: Product) => void;
}> = ({ product, cartQuantity, onAddToCart, onUpdateQuantity, onOpenDetail }) => {
  const { formatPrice } = useCurrency();
  const stockLimit =
    typeof product.stockQuantity === 'number' ? product.stockQuantity : undefined;
  const isOutOfStock =
    !product.inStock || (stockLimit !== undefined && stockLimit <= 0);
  const isAtMaxStock =
    stockLimit !== undefined && cartQuantity >= stockLimit;

  return (
    <div className="flex items-center gap-3 p-2.5 bg-white rounded-xl border border-[#E5DEC9] hover:border-[#143628]/40 transition-colors">
      <button
        type="button"
        onClick={() => onOpenDetail(product)}
        className="w-14 h-14 rounded-lg overflow-hidden bg-[#F3EDE2] shrink-0 focus-visible:outline-2 focus-visible:outline-[#143628]"
        title={product.name}
      >
        <ProductArtwork product={product} variant="thumb" />
      </button>

      <div className="flex-1 min-w-0">
        <button
          type="button"
          onClick={() => onOpenDetail(product)}
          className="text-left text-xs font-semibold text-[#1C241E] hover:text-[#143628] transition-colors line-clamp-1 block w-full"
        >
          {product.name}
        </button>
        <div className="text-[11px] text-[#5C665F] mt-0.5 truncate tabular-nums">
          {product.weight} · {product.origin}
          {stockLimit !== undefined ? ` · На складе: ${stockLimit} ${product.unit}` : ''}
        </div>
        <div className="flex items-baseline gap-1.5 mt-1">
          <span className="text-xs font-bold text-[#143628] tabular-nums">
            {formatPrice(product.price)}
          </span>
          {product.oldPrice && (
            <span className="text-[11px] text-[#8D948E] line-through tabular-nums">
              {formatPrice(product.oldPrice)}
            </span>
          )}
        </div>
      </div>

      <div className="shrink-0">
        {isOutOfStock ? (
          <span className="inline-flex items-center h-9 px-2.5 rounded-lg bg-[#F3EDE2] text-[#7A837C] text-[11px] font-semibold whitespace-nowrap">
            Нет в наличии
          </span>
        ) : cartQuantity === 0 ? (
          <button
            type="button"
            onClick={() => onAddToCart(product)}
            className="h-9 px-3 rounded-lg bg-[#143628] hover:bg-[#1D4D39] active:scale-95 text-[#FAF8F4] text-xs font-semibold transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#143628]"
          >
            В корзину
          </button>
        ) : (
          <div className="flex items-center bg-[#F3EDE2] border border-[#DDD4C1] rounded-lg h-9">
            <button
              type="button"
              onClick={() => onUpdateQuantity(product.id, cartQuantity - 1)}
              aria-label="Уменьшить количество"
              className="w-7 h-full flex items-center justify-center text-[#143628] hover:bg-[#E5DEC9] rounded-l-lg transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-xs font-bold text-[#143628] tabular-nums min-w-[20px] text-center">
              {cartQuantity}
            </span>
            <button
              type="button"
              disabled={isAtMaxStock}
              onClick={() => onUpdateQuantity(product.id, cartQuantity + 1)}
              aria-label="Увеличить количество"
              className="w-7 h-full flex items-center justify-center text-[#143628] hover:bg-[#E5DEC9] disabled:opacity-40 disabled:cursor-not-allowed rounded-r-lg transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const AssistantChatWidget: React.FC<AssistantChatWidgetProps> = ({
  products = PRODUCTS,
  cartItems,
  orders,
  promoCode,
  promoDiscount,
  hasMobileCartBar = false,
  onAddToCart,
  onUpdateQuantity,
  onOpenProductDetail,
  onOpenCart,
  onOpenTracking,
}) => {
  const { currency, currencyConfig } = useCurrency();
  const productMap = useMemo(
    () => new Map<string, Product>(products.map((p) => [p.id, p])),
    [products]
  );
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = sessionStorage.getItem('gm_ai_chat');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  useEffect(() => {
    try {
      sessionStorage.setItem('gm_ai_chat', JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore storage errors
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen, messages, isLoading]);

  const formatNowTime = () =>
    new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  const buildStoreContext = () => {
    const subtotalRub = cartItems.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
    return {
      currency,
      currencySymbol: currencyConfig.symbol,
      currencyRate: currencyConfig.rate,
      freeDeliveryThresholdRub: 1200,
      deliveryFeeRub: 199,
      cartItems: cartItems.map((i) => ({
        id: i.product.id,
        name: i.product.name,
        quantity: i.quantity,
        priceRub: i.product.price,
      })),
      cartSubtotalRub: subtotalRub,
      promoCode: promoCode || undefined,
      promoDiscountRub: promoDiscount || 0,
      orders: orders.slice(0, 5).map((o) => ({
        orderNumber: o.orderNumber,
        status: o.status,
        statusLabel: ORDER_STATUS_LABELS[o.status] || o.status,
        estimatedDeliveryTime: o.estimatedDeliveryTime,
        estimatedMinutesLeft: o.estimatedMinutesLeft,
        totalRub: o.total,
        courierName: o.courier.name,
        courierVehicle: o.courier.vehicle,
        courierPhone: o.courier.phone,
        addressText: `${o.address.city}, ${o.address.street} ${o.address.house}, кв. ${o.address.apartment}`,
        itemsSummary: o.items.map((it) => `${it.product.name} × ${it.quantity}`),
      })),
    };
  };

  const sendQuestion = async (rawText: string, isRetry = false) => {
    const text = rawText.trim();
    if (!text || isLoading || cooldownSeconds > 0) return;

    let nextHistory: ChatMessage[];
    if (isRetry) {
      // Drop the failed error message before retrying
      nextHistory = messages.filter((m) => !m.isError);
    } else {
      const userMsg: ChatMessage = {
        id: `usr-${Date.now()}`,
        role: 'user',
        text,
        timestamp: formatNowTime(),
      };
      nextHistory = [...messages.filter((m) => !m.isError), userMsg];
    }

    setMessages(nextHistory);
    if (!isRetry) setInputValue('');
    setIsLoading(true);

    try {
      const apiMessages = nextHistory.map((m) => ({
        role: m.role,
        text: m.text,
      }));

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          storeContext: buildStoreContext(),
        }),
      });

      const data = (await response.json()) as {
        reply?: string;
        recommendedProductIds?: string[];
        suggestedPrompts?: string[];
        suggestedNavigation?: 'none' | 'tracking' | 'cart';
        retryAfterSeconds?: number;
        error?: string;
      };

      if (!response.ok) {
        if (response.status === 429 && typeof data.retryAfterSeconds === 'number' && data.retryAfterSeconds > 0) {
          setCooldownSeconds(data.retryAfterSeconds);
        }
        throw new Error(data.error || 'Не удалось получить ответ от сервера.');
      }

      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}`,
        role: 'model',
        text: data.reply || 'Готово! Подскажите, чем ещё помочь?',
        timestamp: formatNowTime(),
        recommendedProductIds: Array.isArray(data.recommendedProductIds)
          ? data.recommendedProductIds
          : [],
        suggestedPrompts: Array.isArray(data.suggestedPrompts) ? data.suggestedPrompts : [],
        suggestedNavigation: data.suggestedNavigation || 'none',
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      const errText =
        err instanceof Error ? err.message : 'Произошла ошибка соединения с сервером.';
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'model',
        text: errText,
        timestamp: formatNowTime(),
        isError: true,
        retryPrompt: text,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(inputValue);
  };

  const handleResetChat = () => {
    setMessages([]);
    setInputValue('');
    try {
      sessionStorage.removeItem('gm_ai_chat');
    } catch {
      // ignore
    }
  };

  const getCartQty = (productId: string) =>
    cartItems.find((item) => item.product.id === productId)?.quantity || 0;

  return (
    <div
      className={`fixed right-4 sm:bottom-5 sm:right-5 z-[45] transition-all duration-200 ${
        hasMobileCartBar && !isOpen ? 'bottom-20' : 'bottom-4'
      }`}
    >
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Открыть чат с AI-консультантом"
          className="h-12 px-4 rounded-2xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] border border-[#26644B] shadow-lg flex items-center gap-2.5 transition-transform duration-150 hover:-translate-y-0.5 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#143628]"
        >
          <MessageSquare className="w-5 h-5 text-[#E59220] shrink-0" />
          <span className="text-sm font-semibold whitespace-nowrap shrink-0">
            Помощник
          </span>
        </button>
      ) : (
        <section
          aria-label="Чат с консультантом ГастроМаркет"
          className="w-[calc(100vw-2rem)] sm:w-[410px] h-[580px] max-h-[82vh] bg-[#FAF8F4] rounded-2xl border border-[#E5DEC9] shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-150"
        >
          {/* Chat Header */}
          <div className="px-4 py-3.5 bg-white border-b border-[#E5DEC9] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#143628] text-[#E59220] flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#143628] truncate">
                  Консультант ГастроМаркет
                </h2>
                <p className="text-xs text-[#5C665F] truncate">
                  Товары · рецепты · статус доставки
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleResetChat}
                  title="Новый диалог"
                  aria-label="Начать новый диалог"
                  className="w-9 h-9 rounded-xl text-[#5C665F] hover:text-[#143628] hover:bg-[#F3EDE2] flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-[#143628]"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Свернуть чат"
                aria-label="Закрыть окно чата"
                className="w-9 h-9 rounded-xl text-[#5C665F] hover:text-[#143628] hover:bg-[#F3EDE2] flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-[#143628]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FAF8F4]">
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="bg-white border border-[#E5DEC9] rounded-2xl p-4 text-sm text-[#2C3630] leading-relaxed">
                  <p className="font-serif text-base font-semibold text-[#143628] mb-1">
                    Здравствуйте! Я умный помощник «ГастроМаркета».
                  </p>
                  <p className="text-xs text-[#5C665F] leading-relaxed">
                    Помогу подобрать свежие продукты, предложу идеи блюд из нашего ассортимента, подскажу по промокодам и проверю статус вашего заказа.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-medium text-[#5C665F] px-1">
                    Популярные вопросы
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendQuestion(prompt)}
                        className="text-left text-xs font-medium text-[#143628] bg-white hover:bg-[#F3EDE2] hover:border-[#143628]/40 border border-[#E5DEC9] rounded-xl px-3 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#143628]"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => {
                const isLastMessage = idx === messages.length - 1;
                const recommendedProducts = (msg.recommendedProductIds || [])
                  .map((id) => productMap.get(id))
                  .filter((p): p is Product => Boolean(p));

                if (msg.role === 'user') {
                  return (
                    <div key={msg.id} className="flex flex-col items-end">
                      <div className="max-w-[85%] bg-[#143628] text-[#FAF8F4] px-3.5 py-2.5 rounded-2xl rounded-br-sm text-sm leading-relaxed whitespace-pre-line">
                        {msg.text}
                      </div>
                      <span className="text-[11px] text-[#7A837C] mt-1 tabular-nums px-1">
                        {msg.timestamp}
                      </span>
                    </div>
                  );
                }

                if (msg.isError) {
                  return (
                    <div key={msg.id} className="flex flex-col items-start">
                      <div className="max-w-[92%] bg-rose-50 border border-rose-200 text-rose-900 px-3.5 py-3 rounded-2xl rounded-bl-sm text-xs space-y-2">
                        <div className="flex items-start gap-2">
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{msg.text}</span>
                        </div>
                        {msg.retryPrompt && (
                          <button
                            type="button"
                            disabled={cooldownSeconds > 0 || isLoading}
                            onClick={() => sendQuestion(msg.retryPrompt!, true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-100 disabled:opacity-60 font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>
                              {cooldownSeconds > 0
                                ? `Повторить через ${cooldownSeconds} с`
                                : 'Повторить'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={msg.id} className="flex flex-col items-start space-y-2.5">
                    <div className="max-w-[92%] bg-white border border-[#E5DEC9] text-[#1C241E] px-3.5 py-2.5 rounded-2xl rounded-bl-sm text-sm leading-relaxed whitespace-pre-line">
                      {msg.text}
                    </div>

                    {/* Embedded buyable product cards */}
                    {recommendedProducts.length > 0 && (
                      <div className="w-full space-y-2">
                        {recommendedProducts.map((product) => (
                          <ChatProductMiniCard
                            key={product.id}
                            product={product}
                            cartQuantity={getCartQty(product.id)}
                            onAddToCart={onAddToCart}
                            onUpdateQuantity={onUpdateQuantity}
                            onOpenDetail={onOpenProductDetail}
                          />
                        ))}
                      </div>
                    )}

                    {/* Contextual navigation shortcut */}
                    {msg.suggestedNavigation === 'tracking' && orders.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenTracking();
                          setIsOpen(false);
                        }}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        <Navigation className="w-3.5 h-3.5 text-[#E59220]" />
                        <span>Открыть отслеживание доставки</span>
                      </button>
                    )}

                    {msg.suggestedNavigation === 'cart' && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenCart();
                          setIsOpen(false);
                        }}
                        className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                      >
                        <ShoppingBag className="w-3.5 h-3.5 text-[#E59220]" />
                        <span>Перейти в корзину</span>
                      </button>
                    )}

                    {/* Follow-up quick suggestions on the latest message */}
                    {isLastMessage &&
                      !isLoading &&
                      msg.suggestedPrompts &&
                      msg.suggestedPrompts.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {msg.suggestedPrompts.map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              onClick={() => sendQuestion(prompt)}
                              className="text-left text-xs font-medium text-[#143628] bg-[#F3EDE2] hover:bg-[#E8DFCE] border border-[#DDD4C1] rounded-xl px-2.5 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#143628]"
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      )}

                    <span className="text-[11px] text-[#7A837C] tabular-nums px-1">
                      {msg.timestamp}
                    </span>
                  </div>
                );
              })
            )}

            {isLoading && (
              <div className="flex items-start">
                <div className="bg-white border border-[#E5DEC9] px-3.5 py-2.5 rounded-2xl rounded-bl-sm flex items-center gap-2 text-xs text-[#5C665F]">
                  <span className="flex gap-1" aria-hidden="true">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#143628] animate-bounce [animation-delay:-0.2s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D97706] animate-bounce [animation-delay:-0.1s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#143628] animate-bounce" />
                  </span>
                  <span>Подбираю ответ...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-[#E5DEC9] flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={
                cooldownSeconds > 0
                  ? `Подождите ${cooldownSeconds} сек. перед следующим запросом...`
                  : 'Спросите о товарах, рецепте или заказе...'
              }
              disabled={isLoading || cooldownSeconds > 0}
              aria-label="Сообщение для AI-консультанта"
              className="flex-1 h-10 px-3.5 rounded-xl bg-[#FAF8F4] border border-[#E5DEC9] text-sm text-[#1C241E] placeholder:text-[#7A837C] focus:outline-none focus:border-[#143628] focus:bg-white transition-colors disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || isLoading || cooldownSeconds > 0}
              aria-label="Отправить сообщение"
              className="w-10 h-10 rounded-xl bg-[#143628] hover:bg-[#1D4D39] disabled:bg-[#E5DEC9] disabled:text-[#7A837C] text-[#FAF8F4] flex items-center justify-center transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#143628]"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>
      )}
    </div>
  );
};
