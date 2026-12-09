import type {
  CartItem,
  Order,
  OrderStatus,
  Product,
  WeeklyAnalyticsPayload,
} from '../types';
import { GENERATED_PRODUCT_IMAGES } from '../data/productImages';
import { getFirebaseIdToken } from './firebaseAuth';

function hydrateProduct(product: Product): Product {
  return {
    ...product,
    image: GENERATED_PRODUCT_IMAGES[product.id] ?? product.image,
  };
}

function hydrateCartItems(items: CartItem[]): CartItem[] {
  return items.map((item) => ({
    ...item,
    product: hydrateProduct(item.product),
  }));
}

function hydrateOrders(orders: Order[]): Order[] {
  return orders.map((order) => ({
    ...order,
    items: hydrateCartItems(order.items),
  }));
}

async function fetchWithAuth(input: string, init?: RequestInit): Promise<Response> {
  const token = await getFirebaseIdToken();
  if (!token) {
    throw new Error('Требуется авторизация');
  }

  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(input, {
    ...init,
    headers,
  });
}

export async function fetchProductsFromDb(params?: {
  category?: string;
  search?: string;
  sortBy?: 'popular' | 'price_asc' | 'price_desc' | 'discount';
}): Promise<Product[]> {
  const query = new URLSearchParams();
  if (params?.category && params.category !== 'all') {
    query.set('category', params.category);
  }
  if (params?.search?.trim()) {
    query.set('search', params.search.trim());
  }
  if (params?.sortBy) {
    query.set('sortBy', params.sortBy);
  }

  const qs = query.toString();
  const res = await fetch(`/api/products${qs ? `?${qs}` : ''}`);
  if (!res.ok) {
    throw new Error('Не удалось загрузить каталог');
  }
  const data = (await res.json()) as { products: Product[] };
  return data.products.map(hydrateProduct);
}

export async function fetchUserStoreData(): Promise<{
  cart: CartItem[];
  orders: Order[];
}> {
  const res = await fetchWithAuth('/api/me');
  if (!res.ok) {
    throw new Error('Не удалось загрузить данные аккаунта');
  }
  const data = (await res.json()) as { cart: CartItem[]; orders: Order[] };
  return {
    cart: hydrateCartItems(data.cart ?? []),
    orders: hydrateOrders(data.orders ?? []),
  };
}

export async function syncCartToDb(
  items: Array<{ productId: string; quantity: number }>
): Promise<CartItem[]> {
  const res = await fetchWithAuth('/api/cart/sync', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
  if (!res.ok) {
    throw new Error('Не удалось синхронизировать корзину');
  }
  const data = (await res.json()) as { items: CartItem[] };
  return hydrateCartItems(data.items ?? []);
}

export async function updateCartItemInDb(
  productId: string,
  quantity: number
): Promise<CartItem[]> {
  const res = await fetchWithAuth('/api/cart/item', {
    method: 'PUT',
    body: JSON.stringify({ productId, quantity }),
  });
  if (!res.ok) {
    throw new Error('Не удалось обновить корзину');
  }
  const data = (await res.json()) as { items: CartItem[] };
  return hydrateCartItems(data.items ?? []);
}

export async function clearCartInDb(): Promise<void> {
  const res = await fetchWithAuth('/api/cart', {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error('Не удалось очистить корзину');
  }
}

export async function createOrderInDb(order: Order): Promise<Order> {
  const token = await getFirebaseIdToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch('/api/orders', {
    method: 'POST',
    headers,
    body: JSON.stringify({ order }),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Не удалось оформить заказ');
  }
  const data = (await res.json()) as { order: Order };
  return {
    ...data.order,
    items: hydrateCartItems(data.order.items ?? []),
  };
}

export async function updateOrderStatusInDb(
  orderId: string,
  status: OrderStatus,
  estimatedMinutesLeft: number,
  stages: Order['stages']
): Promise<void> {
  const res = await fetchWithAuth(
    `/api/orders/${encodeURIComponent(orderId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, estimatedMinutesLeft, stages }),
    }
  );
  if (!res.ok) {
    throw new Error('Не удалось обновить статус заказа');
  }
}

export async function fetchWeeklyAnalytics(
  weekStart?: string
): Promise<WeeklyAnalyticsPayload> {
  const query = weekStart ? `?weekStart=${encodeURIComponent(weekStart)}` : '';
  const res = await fetchWithAuth(`/api/analytics/weekly${query}`);
  if (!res.ok) {
    throw new Error('Не удалось загрузить статистику продаж');
  }
  return (await res.json()) as WeeklyAnalyticsPayload;
}

export async function updateProductStockInDb(
  productId: string,
  stockQuantity: number
): Promise<Product> {
  const res = await fetchWithAuth(
    `/api/products/${encodeURIComponent(productId)}/stock`,
    {
      method: 'PATCH',
      body: JSON.stringify({ stockQuantity }),
    }
  );
  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(errBody.error || 'Не удалось обновить остаток товара');
  }
  const data = (await res.json()) as { product: Product };
  return hydrateProduct(data.product);
}
