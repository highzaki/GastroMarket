import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { CATEGORIES, CATALOG_PRODUCTS } from './src/data/catalogData.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  InsufficientStockError,
  clearUserCart,
  createUserOrder,
  getCatalogProducts,
  getOrCreateUser,
  getUserCartItems,
  getUserOrders,
  getWeeklySalesAnalytics,
  mergeUserCartItems,
  setUserCartItemQuantity,
  updateProductStock,
  updateUserOrderStatus,
} from './src/db/repository.ts';
import type { Order, OrderStatus, Product } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL_NAME = 'gemini-4-hydrogen';
const FALLBACK_MODEL_NAME = 'gemini-3.1-flash-lite';

interface CatalogSummaryItem {
  id: string;
  name: string;
  category: string;
  priceRub: number;
  oldPriceRub?: number;
  unit: string;
  weight: string;
  origin: string;
  calories: number;
  proteins: number;
  fats: number;
  carbs: number;
  description: string;
  badge?: string;
}

const CATEGORY_LABELS = new Map<string, string>(CATEGORIES.map((c) => [c.id, c.label]));

const STORE_CATALOG: CatalogSummaryItem[] = CATALOG_PRODUCTS.map((p) => ({
  id: p.id,
  name: p.name,
  category: CATEGORY_LABELS.get(p.category) ?? p.category,
  priceRub: p.price,
  oldPriceRub: p.oldPrice,
  unit: p.unit,
  weight: p.weight,
  origin: p.origin,
  calories: p.nutrition.calories,
  proteins: p.nutrition.proteins,
  fats: p.nutrition.fats,
  carbs: p.nutrition.carbs,
  description: p.description,
  badge: p.badge,
}));

const VALID_PRODUCT_IDS = new Set(STORE_CATALOG.map((p) => p.id));

interface ChatHistoryMessage {
  role: 'user' | 'model';
  text: string;
}

interface StoreContextPayload {
  currency: 'RUB' | 'KZT' | 'USD';
  currencySymbol: string;
  currencyRate: number;
  freeDeliveryThresholdRub: number;
  deliveryFeeRub: number;
  cartItems: Array<{ id: string; name: string; quantity: number; priceRub: number }>;
  cartSubtotalRub: number;
  promoCode?: string;
  promoDiscountRub?: number;
  orders: Array<{
    orderNumber: string;
    status: string;
    statusLabel: string;
    estimatedDeliveryTime: string;
    estimatedMinutesLeft: number;
    totalRub: number;
    courierName: string;
    courierVehicle: string;
    courierPhone: string;
    addressText: string;
    itemsSummary: string[];
  }>;
}

function mapProductsToCatalogSummary(list: Product[]): CatalogSummaryItem[] {
  return list.map((p) => ({
    id: p.id,
    name: p.name,
    category: CATEGORY_LABELS.get(p.category) ?? p.category,
    priceRub: p.price,
    oldPriceRub: p.oldPrice,
    unit: p.unit,
    weight: p.weight,
    origin: p.origin,
    calories: p.nutrition.calories,
    proteins: p.nutrition.proteins,
    fats: p.nutrition.fats,
    carbs: p.nutrition.carbs,
    description: p.description,
    badge: p.badge,
  }));
}

async function getLiveCatalogData(): Promise<{
  catalog: CatalogSummaryItem[];
  validIds: Set<string>;
}> {
  try {
    const dbProducts = await getCatalogProducts();
    if (dbProducts.length > 0) {
      const catalog = mapProductsToCatalogSummary(dbProducts);
      return {
        catalog,
        validIds: new Set(catalog.map((p) => p.id)),
      };
    }
  } catch (err) {
    console.warn('[api/chat] Falling back to static catalog summary:', err);
  }
  return {
    catalog: STORE_CATALOG,
    validIds: VALID_PRODUCT_IDS,
  };
}

function formatAmount(amountRub: number, currency: 'RUB' | 'KZT' | 'USD', rate: number, symbol: string): string {
  const converted = amountRub * rate;
  if (currency === 'USD') {
    return `$${converted.toFixed(2)}`;
  }
  return `${Math.round(converted)} ${symbol}`;
}

function buildSystemInstruction(catalog: CatalogSummaryItem[], ctx?: StoreContextPayload): string {
  const currency = ctx?.currency ?? 'KZT';
  const rate = typeof ctx?.currencyRate === 'number' && ctx.currencyRate > 0 ? ctx.currencyRate : 5.3;
  const symbol = ctx?.currencySymbol ?? '₸';
  const freeThresholdRub = ctx?.freeDeliveryThresholdRub ?? 1200;
  const deliveryFeeRub = ctx?.deliveryFeeRub ?? 199;

  const catalogLines = catalog.map((item) => {
    const priceStr = formatAmount(item.priceRub, currency, rate, symbol);
    const oldPriceStr = item.oldPriceRub ? ` (старая цена ${formatAmount(item.oldPriceRub, currency, rate, symbol)})` : '';
    const badgeStr = item.badge ? ` [${item.badge}]` : '';
    return `- ${item.id}: ${item.name} | ${item.category} | ${priceStr}${oldPriceStr} за ${item.weight} (${item.unit})${badgeStr} | ${item.origin} | ${item.calories} ккал, Б:${item.proteins}г Ж:${item.fats}г У:${item.carbs}г | ${item.description}`;
  }).join('\n');

  const cartLines =
    ctx?.cartItems && ctx.cartItems.length > 0
      ? ctx.cartItems
          .map((i) => `  • ${i.name} (${i.id}) × ${i.quantity} = ${formatAmount(i.priceRub * i.quantity, currency, rate, symbol)}`)
          .join('\n')
      : '  Корзина сейчас пуста.';

  const subtotalRub = ctx?.cartSubtotalRub ?? 0;
  const remainingForFreeRub = Math.max(0, freeThresholdRub - subtotalRub);

  const ordersLines =
    ctx?.orders && ctx.orders.length > 0
      ? ctx.orders
          .map(
            (o) =>
              `  • Заказ ${o.orderNumber}: статус «${o.statusLabel}» (${o.status}), прибудет ${o.estimatedDeliveryTime} (~${o.estimatedMinutesLeft} мин), сумма ${formatAmount(o.totalRub, currency, rate, symbol)}, курьер: ${o.courierName} (${o.courierVehicle}, тел. ${o.courierPhone}), адрес: ${o.addressText}, состав: ${o.itemsSummary.join(', ')}`
          )
          .join('\n')
      : '  Активных и прошлых заказов пока нет.';

  return [
    'Ты — дружелюбный, компетентный автономный AI-консультант онлайн-супермаркета «ГастроМаркет».',
    'Твоя задача — понимать любые вопросы покупателя и самостоятельно давать точные, полезные и лаконичные ответы на языке пользователя (обычно на русском, либо на казахском/английском, если пользователь пишет на нем).',
    '',
    'ПРАВИЛА МАГАЗИНА:',
    `- Активная валюта пользователя: ${currency} (${symbol}). Все цены в ответах указывай именно в ${currency} (${symbol}).`,
    `- Экспресс-доставка по г. Атырау: 15–30 минут до двери. Бесплатная доставка при заказе от ${formatAmount(freeThresholdRub, currency, rate, symbol)}, иначе стоимость доставки — ${formatAmount(deliveryFeeRub, currency, rate, symbol)}.`,
    '- Оплата: банковскими картами Visa, Mastercard, Kaspi онлайн с защитой 3D-Secure 2.0 и выдачей электронного фискального чека ОФД РК.',
    '- Промокоды (скидка 15% на заказ в корзине): СВЕЖО, ДОСТАВКА, WELCOME.',
    '- Google Диск: покупатель может привязать Google Диск в шапке сайта и сохранять туда электронные кассовые чеки (включая автосохранение при оплате) и списки покупок из корзины.',
    '- Гарантия качества: 100% возврат средств в день обращения, если продукт не понравился.',
    '',
    'АКТУАЛЬНЫЙ КАТАЛОГ ТОВАРОВ (используй строго эти ID в recommendedProductIds):',
    catalogLines,
    '',
    'ТЕКУЩАЯ КОРЗИНА ПОКУПАТЕЛЯ:',
    cartLines,
    `  Подытог корзины: ${formatAmount(subtotalRub, currency, rate, symbol)}. ${
      subtotalRub === 0
        ? `Для бесплатной доставки нужно набрать товаров на ${formatAmount(freeThresholdRub, currency, rate, symbol)}.`
        : remainingForFreeRub > 0
        ? `До бесплатной доставки не хватает ${formatAmount(remainingForFreeRub, currency, rate, symbol)}.`
        : 'Бесплатная доставка уже активирована!'
    }`,
    ctx?.promoCode ? `  Применен промокод: ${ctx.promoCode} (скидка ${formatAmount(ctx.promoDiscountRub ?? 0, currency, rate, symbol)}).` : '',
    '',
    'ЗАКАЗЫ И ДОСТАВКА ПОКУПАТЕЛЯ:',
    ordersLines,
    '',
    'ИНСТРУКЦИИ ПО ФОРМАТУ ОТВЕТА:',
    '1. Отвечай живо, по делу и структурированно (можно короткими абзацами или маркированным списком без лишнего канцелярита). Не используй сложный Markdown вроде таблиц.',
    '2. Если рекомендуешь конкретные товары, блюда/рецепты из нашего ассортимента или подборку по бюджету/скидкам — обязательно верни их точные ID (от 1 до 4 штук) в массиве recommendedProductIds, чтобы пользователь увидел карточки с кнопкой «В корзину». Не выдумывай несуществующие ID.',
    '3. Если пользователь спрашивает про статус своего заказа или доставку конкретного заказа — опирайся строго на данные из блока «ЗАКАЗЫ И ДОСТАВКА ПОКУПАТЕЛЯ» и укажи номер заказа, этап, имя курьера и ориентировочное время; можешь выставить suggestedNavigation = "tracking".',
    '4. Если пользователь готов к покупке или просит проверить корзину — можешь выставить suggestedNavigation = "cart". В остальных случаях ставь "none".',
    '5. В suggestedPrompts всегда предлагай 2–3 коротких естественных вопроса-продолжения (до 42 символов каждый), логичных после твоего ответа.',
  ]
    .filter(Boolean)
    .join('\n');
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractStatusCode(error: unknown): number {
  if (typeof error === 'object' && error !== null) {
    const errObj = error as { status?: number; code?: number; statusCode?: number };
    if (typeof errObj.status === 'number') return errObj.status;
    if (typeof errObj.statusCode === 'number') return errObj.statusCode;
    if (typeof errObj.code === 'number') return errObj.code;
  }
  return 500;
}

function isQuotaExceededError(error: unknown): boolean {
  const status = extractStatusCode(error);
  if (status === 429) return true;
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return msg.includes('RESOURCE_EXHAUSTED') || msg.includes('"code":429');
}

function extractRetryAfterSeconds(error: unknown): number | undefined {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  const retryInMatch = msg.match(/retry in (\d+(?:\.\d+)?)s/i);
  if (retryInMatch) {
    return Math.max(1, Math.ceil(Number(retryInMatch[1])));
  }
  const retryDelayMatch = msg.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
  if (retryDelayMatch) {
    return Math.max(1, Number(retryDelayMatch[1]));
  }
  return undefined;
}

const CHAT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    reply: {
      type: Type.STRING,
      description: 'Natural helpful reply to the user.',
    },
    recommendedProductIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Valid product IDs (prod-1..prod-16) to show as buyable cards.',
    },
    suggestedPrompts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2-3 short follow-up questions under 42 chars each.',
    },
    suggestedNavigation: {
      type: Type.STRING,
      description: 'Navigation hint: "none", "tracking", or "cart".',
    },
  },
  required: ['reply', 'recommendedProductIds', 'suggestedPrompts', 'suggestedNavigation'],
};

async function callModelOnce(
  ai: GoogleGenAI,
  modelName: string,
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  systemInstruction: string,
  validProductIds: Set<string>
) {
  const thinkingLevel =
    modelName === PRIMARY_MODEL_NAME ? ThinkingLevel.LOW : ThinkingLevel.MINIMAL;

  const response = await ai.models.generateContent({
    model: modelName,
    contents,
    config: {
      systemInstruction,
      thinkingConfig: {
        thinkingLevel,
      },
      responseMimeType: 'application/json',
      responseSchema: CHAT_RESPONSE_SCHEMA,
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('Пустой ответ от модели Gemini');
  }

  const parsed = JSON.parse(rawText) as {
    reply?: string;
    recommendedProductIds?: string[];
    suggestedPrompts?: string[];
    suggestedNavigation?: string;
  };

  const recommendedProductIds = Array.isArray(parsed.recommendedProductIds)
    ? Array.from(new Set(parsed.recommendedProductIds.filter((id) => validProductIds.has(id)))).slice(0, 4)
    : [];

  const suggestedPrompts = Array.isArray(parsed.suggestedPrompts)
    ? parsed.suggestedPrompts
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
        .slice(0, 3)
    : [];

  const nav =
    parsed.suggestedNavigation === 'tracking' || parsed.suggestedNavigation === 'cart'
      ? parsed.suggestedNavigation
      : 'none';

  return {
    reply:
      typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : 'Уточните, пожалуйста, ваш вопрос.',
    recommendedProductIds,
    suggestedPrompts,
    suggestedNavigation: nav,
  };
}

async function generateChatReplyWithRetry(
  ai: GoogleGenAI,
  messages: ChatHistoryMessage[],
  storeContext?: StoreContextPayload
) {
  const contents = messages.map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));

  const { catalog, validIds } = await getLiveCatalogData();
  const systemInstruction = buildSystemInstruction(catalog, storeContext);

  // Only retry 5xx transient failures once; NEVER hammer 429 rate-limit errors in a loop.
  const maxTransientAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxTransientAttempts; attempt++) {
    try {
      return await callModelOnce(ai, PRIMARY_MODEL_NAME, contents, systemInstruction, validIds);
    } catch (err) {
      lastError = err;

      // On 429 quota limit for primary model, fall back once to flash-lite instead of retrying primary.
      if (isQuotaExceededError(err)) {
        return await callModelOnce(ai, FALLBACK_MODEL_NAME, contents, systemInstruction, validIds);
      }

      const status = extractStatusCode(err);
      if (status < 500 || attempt === maxTransientAttempts) {
        throw err;
      }
      await sleep(500);
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(500).json({
          error: 'API-ключ Gemini не найден на сервере. Проверьте настройки в Settings > Secrets.',
        });
        return;
      }

      const body = req.body as {
        messages?: unknown;
        storeContext?: StoreContextPayload;
      };

      if (!Array.isArray(body?.messages) || body.messages.length === 0) {
        res.status(400).json({ error: 'Передайте непустой массив сообщений для диалога.' });
        return;
      }

      const sanitizedMessages: ChatHistoryMessage[] = [];
      for (const item of body.messages.slice(-20)) {
        if (
          typeof item === 'object' &&
          item !== null &&
          ('role' in item) &&
          ('text' in item) &&
          (item.role === 'user' || item.role === 'model') &&
          typeof item.text === 'string' &&
          item.text.trim().length > 0
        ) {
          sanitizedMessages.push({
            role: item.role,
            text: item.text.trim().slice(0, 2000),
          });
        }
      }

      if (sanitizedMessages.length === 0 || sanitizedMessages[sanitizedMessages.length - 1].role !== 'user') {
        res.status(400).json({ error: 'Последнее сообщение в диалоге должно быть от пользователя.' });
        return;
      }

      const result = await generateChatReplyWithRetry(ai, sanitizedMessages, body.storeContext);
      res.json(result);
    } catch (err) {
      const status = extractStatusCode(err);
      const rawMessage = err instanceof Error ? err.message : 'Неизвестная ошибка сервера';

      if (status === 400 || status === 403 || rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')) {
        console.warn('[api/chat] Auth/Key error:', status);
        res.status(status === 400 ? 400 : 403).json({
          error: 'Ошибка доступа к Gemini API. Пожалуйста, проверьте ваш ключ в панели Settings > Secrets.',
        });
        return;
      }

      if (isQuotaExceededError(err)) {
        const retryAfterSeconds = extractRetryAfterSeconds(err) ?? 30;
        console.warn(`[api/chat] Rate limit (429), retry after ${retryAfterSeconds}s`);
        res.status(429).json({
          error: `Достигнут лимит бесплатных запросов в минуту. Повторите через ${retryAfterSeconds} сек. или выберите ключ с оплатой в Settings > Secrets.`,
          retryAfterSeconds,
        });
        return;
      }

      console.error('[api/chat] Error:', status, rawMessage);
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: 'Не удалось получить ответ от AI-консультанта. Попробуйте отправить сообщение ещё раз.',
      });
    }
  });

  // Dynamic PostgreSQL catalog endpoint
  app.get('/api/products', async (req: Request, res: Response) => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const rawSort = typeof req.query.sortBy === 'string' ? req.query.sortBy : undefined;
      const sortBy =
        rawSort === 'popular' ||
        rawSort === 'price_asc' ||
        rawSort === 'price_desc' ||
        rawSort === 'discount'
          ? rawSort
          : undefined;

      const products = await getCatalogProducts({ category, search, sortBy });
      res.json({ products });
    } catch (error) {
      console.error('[api/products] Error:', error);
      res.status(500).json({ error: 'Не удалось загрузить каталог товаров.' });
    }
  });

  // Server-side Google Maps Geocoding REST API proxy (avoids client-side CORS restriction)
  app.get('/api/geocode', async (req: Request, res: Response) => {
    const rawAddress = typeof req.query.address === 'string' ? req.query.address.trim() : '';
    if (!rawAddress || rawAddress.length > 300) {
      res.status(400).json({ error: 'Укажите корректный адрес для геокодирования.' });
      return;
    }

    const mapsKey = (
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      ''
    ).trim();

    if (!mapsKey) {
      res.status(503).json({ error: 'API-ключ Google Maps не настроен.' });
      return;
    }

    try {
      const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
      url.searchParams.set('address', rawAddress);
      url.searchParams.set('language', 'ru');
      url.searchParams.set('region', 'kz');
      url.searchParams.set('key', mapsKey);

      const upstream = await fetch(url.toString());
      if (upstream.status === 429) {
        res.status(429).json({
          error: { status: 'RESOURCE_EXHAUSTED', message: 'Google Maps Geocoding quota exceeded.' },
        });
        return;
      }

      const data = (await upstream.json()) as {
        status?: string;
        error_message?: string;
        results?: Array<{
          formatted_address?: string;
          geometry?: { location?: { lat: number; lng: number } };
        }>;
      };

      if (data.status === 'OVER_QUERY_LIMIT' || data.status === 'OVER_DAILY_LIMIT') {
        res.status(429).json({
          error: { status: 'RESOURCE_EXHAUSTED', message: data.error_message || data.status },
        });
        return;
      }

      const first = data.results?.[0];
      const loc = first?.geometry?.location;
      if (data.status !== 'OK' || !loc || typeof loc.lat !== 'number' || typeof loc.lng !== 'number') {
        res.status(404).json({
          error: 'Адрес не найден на карте.',
          geocodeStatus: data.status ?? 'ZERO_RESULTS',
        });
        return;
      }

      res.json({
        lat: loc.lat,
        lng: loc.lng,
        formattedAddress: first?.formatted_address || rawAddress,
      });
    } catch (error) {
      console.error('[api/geocode] Error:', error);
      res.status(500).json({ error: 'Ошибка геокодирования адреса.' });
    }
  });

  // Authenticated profile + cart + orders hydration
  app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const dbUser = await getOrCreateUser(uid, email, req.user!.name ?? null);
      const [cart, orders] = await Promise.all([
        getUserCartItems(dbUser.id),
        getUserOrders(dbUser.id),
      ]);

      res.json({
        user: {
          uid: dbUser.uid,
          email: dbUser.email,
          displayName: dbUser.displayName,
        },
        cart,
        orders,
      });
    } catch (error) {
      console.error('[api/me] Error:', error);
      res.status(500).json({ error: 'Не удалось загрузить данные профиля.' });
    }
  });

  app.get('/api/cart', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dbUser = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        req.user!.name ?? null
      );
      const items = await getUserCartItems(dbUser.id);
      res.json({ items });
    } catch (error) {
      console.error('[api/cart] Error:', error);
      res.status(500).json({ error: 'Не удалось загрузить корзину.' });
    }
  });

  app.put('/api/cart/item', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const { productId, quantity } = req.body as {
        productId?: unknown;
        quantity?: unknown;
      };

      if (
        typeof productId !== 'string' ||
        !productId.trim() ||
        typeof quantity !== 'number' ||
        !Number.isInteger(quantity) ||
        quantity < 0 ||
        quantity > 999
      ) {
        res.status(400).json({ error: 'Некорректные параметры товара или количества.' });
        return;
      }

      const dbUser = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        req.user!.name ?? null
      );
      const items = await setUserCartItemQuantity(dbUser.id, productId.trim(), quantity);
      res.json({ items });
    } catch (error) {
      console.error('[api/cart/item] Error:', error);
      res.status(500).json({ error: 'Не удалось обновить товар в корзине.' });
    }
  });

  app.post('/api/cart/sync', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rawItems = (req.body as { items?: unknown })?.items;
      if (!Array.isArray(rawItems)) {
        res.status(400).json({ error: 'Ожидается массив товаров для синхронизации.' });
        return;
      }

      const validItems: Array<{ productId: string; quantity: number }> = [];
      for (const entry of rawItems.slice(0, 100)) {
        if (
          typeof entry === 'object' &&
          entry !== null &&
          'productId' in entry &&
          'quantity' in entry &&
          typeof entry.productId === 'string' &&
          entry.productId.trim() &&
          typeof entry.quantity === 'number' &&
          Number.isInteger(entry.quantity) &&
          entry.quantity > 0 &&
          entry.quantity <= 999
        ) {
          validItems.push({ productId: entry.productId.trim(), quantity: entry.quantity });
        }
      }

      const dbUser = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        req.user!.name ?? null
      );
      const items = await mergeUserCartItems(dbUser.id, validItems);
      res.json({ items });
    } catch (error) {
      console.error('[api/cart/sync] Error:', error);
      res.status(500).json({ error: 'Не удалось синхронизировать корзину.' });
    }
  });

  app.delete('/api/cart', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dbUser = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        req.user!.name ?? null
      );
      await clearUserCart(dbUser.id);
      res.json({ items: [] });
    } catch (error) {
      console.error('[api/cart DELETE] Error:', error);
      res.status(500).json({ error: 'Не удалось очистить корзину.' });
    }
  });

  app.get('/api/orders', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dbUser = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        req.user!.name ?? null
      );
      const orders = await getUserOrders(dbUser.id);
      res.json({ orders });
    } catch (error) {
      console.error('[api/orders GET] Error:', error);
      res.status(500).json({ error: 'Не удалось загрузить заказы.' });
    }
  });

  app.post('/api/orders', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      const { order } = req.body as { order?: Order };
      if (
        !order ||
        typeof order.id !== 'string' ||
        !order.id.trim() ||
        typeof order.orderNumber !== 'string' ||
        !Array.isArray(order.items) ||
        order.items.length === 0 ||
        typeof order.total !== 'number'
      ) {
        res.status(400).json({ error: 'Некорректные данные заказа.' });
        return;
      }

      const isSignedIn = Boolean(req.user);
      const dbUser = isSignedIn
        ? await getOrCreateUser(
            req.user!.uid,
            req.user!.email ?? '',
            req.user!.name ?? null
          )
        : await getOrCreateUser(
            'guest-store-customer',
            'guest@gastromarket.local',
            'Гостевой покупатель'
          );

      const saved = await createUserOrder(dbUser.id, order, isSignedIn);
      res.status(201).json({ order: saved });
    } catch (error) {
      if (error instanceof InsufficientStockError) {
        res.status(409).json({
          error: error.message,
          productId: error.productId,
          availableStock: error.availableStock,
        });
        return;
      }
      console.error('[api/orders POST] Error:', error);
      res.status(500).json({ error: 'Не удалось оформить заказ.' });
    }
  });

  app.get('/api/analytics/weekly', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const rawWeek = typeof req.query.weekStart === 'string' ? req.query.weekStart.trim() : undefined;
      const weekStart = rawWeek && /^\d{4}-\d{2}-\d{2}$/.test(rawWeek) ? rawWeek : undefined;
      const analytics = await getWeeklySalesAnalytics(weekStart);
      res.json(analytics);
    } catch (error) {
      console.error('[api/analytics/weekly] Error:', error);
      res.status(500).json({ error: 'Не удалось загрузить статистику продаж.' });
    }
  });

  app.patch('/api/products/:id/stock', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const productId = String(req.params.id ?? '').trim();
      const { stockQuantity } = req.body as { stockQuantity?: unknown };

      if (
        !productId ||
        typeof stockQuantity !== 'number' ||
        !Number.isInteger(stockQuantity) ||
        stockQuantity < 0 ||
        stockQuantity > 10000
      ) {
        res.status(400).json({ error: 'Укажите корректное целое количество товара от 0 до 10000.' });
        return;
      }

      const updated = await updateProductStock(productId, stockQuantity);
      if (!updated) {
        res.status(404).json({ error: 'Товар не найден.' });
        return;
      }
      res.json({ product: updated });
    } catch (error) {
      console.error('[api/products/:id/stock PATCH] Error:', error);
      res.status(500).json({ error: 'Не удалось обновить остаток товара.' });
    }
  });

  app.patch('/api/orders/:id/status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const orderId = String(req.params.id ?? '').trim();
      const { status, estimatedMinutesLeft, stages } = req.body as {
        status?: OrderStatus;
        estimatedMinutesLeft?: number;
        stages?: Order['stages'];
      };

      const validStatuses: OrderStatus[] = [
        'accepted',
        'assembling',
        'picked_up',
        'on_the_way',
        'delivered',
      ];
      if (
        !orderId ||
        !status ||
        !validStatuses.includes(status) ||
        typeof estimatedMinutesLeft !== 'number' ||
        !Array.isArray(stages)
      ) {
        res.status(400).json({ error: 'Некорректные параметры обновления статуса заказа.' });
        return;
      }

      const dbUser = await getOrCreateUser(
        req.user!.uid,
        req.user!.email ?? '',
        req.user!.name ?? null
      );
      const updated = await updateUserOrderStatus(
        dbUser.id,
        orderId,
        status,
        estimatedMinutesLeft,
        stages
      );

      if (!updated) {
        res.status(404).json({ error: 'Заказ не найден.' });
        return;
      }
      res.json({ updated: true });
    } catch (error) {
      console.error('[api/orders PATCH] Error:', error);
      res.status(500).json({ error: 'Не удалось обновить статус заказа.' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gastromarket server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
