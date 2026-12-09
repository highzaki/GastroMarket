import { and, asc, desc, eq, gte, ilike, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { cartItems, orderItems, orders, products, users } from './schema.ts';
import { CATEGORIES, CATALOG_PRODUCTS } from '../data/catalogData.ts';
import type {
  CartItem,
  Order,
  OrderStatus,
  Product,
  WeeklyAnalyticsPayload,
  WeeklyBucketSummary,
  WeeklyCategoryStat,
  WeeklyTopProductStat,
} from '../types.ts';

export class InsufficientStockError extends Error {
  productId: string;
  availableStock: number;

  constructor(message: string, productId: string, availableStock: number) {
    super(message);
    this.name = 'InsufficientStockError';
    this.productId = productId;
    this.availableStock = availableStock;
  }
}

const CATEGORY_LABEL_MAP = new Map<string, string>(
  CATEGORIES.map((c) => [c.id, c.label])
);

const SHORT_MONTHS_RU = [
  'янв',
  'фев',
  'мар',
  'апр',
  'май',
  'июн',
  'июл',
  'авг',
  'сен',
  'окт',
  'ноя',
  'дек',
];

function getIsoWeekStart(date: Date): string {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const day = d.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diffToMonday);
  return d.toISOString().slice(0, 10);
}

function formatWeekRangeLabel(weekStartIso: string): string {
  const start = new Date(`${weekStartIso}T00:00:00Z`);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);

  const startDay = start.getUTCDate();
  const startMonth = SHORT_MONTHS_RU[start.getUTCMonth()];
  const endDay = end.getUTCDate();
  const endMonth = SHORT_MONTHS_RU[end.getUTCMonth()];

  if (startMonth === endMonth) {
    return `${startDay}–${endDay} ${endMonth}`;
  }
  return `${startDay} ${startMonth} – ${endDay} ${endMonth}`;
}

function getInitialStockForIndex(index: number): number {
  const pattern = [28, 34, 22, 18, 40, 15, 24, 5, 30, 19, 12, 36, 4, 26];
  return pattern[index % pattern.length];
}

function mapDbProductToProduct(row: typeof products.$inferSelect): Product {
  return {
    id: row.id,
    name: row.name,
    category: row.category as Product['category'],
    price: row.price,
    oldPrice: row.oldPrice ?? undefined,
    unit: row.unit,
    weight: row.weight,
    image: row.imageUrl,
    badge: (row.badge as Product['badge']) ?? undefined,
    description: row.description,
    nutrition: {
      calories: row.calories,
      proteins: row.proteins,
      fats: row.fats,
      carbs: row.carbs,
    },
    origin: row.origin,
    shelfLife: row.shelfLife,
    inStock: row.inStock && row.stockQuantity > 0,
    stockQuantity: row.stockQuantity,
    soldCount: row.soldCount,
  };
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null
) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed (getOrCreateUser):', error);
    throw new Error(
      'Не удалось синхронизировать профиль пользователя в базе данных.',
      {
        cause: error,
      }
    );
  }
}

let seedPromise: Promise<void> | null = null;

async function seedInitialWeeklyHistory() {
  const [{ count: existingOrdersCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(orders);

  if (existingOrdersCount > 0) return;

  const historyUser = await getOrCreateUser(
    'store-demo-history',
    'analytics@gastromarket.local',
    'Архив заказов магазина'
  );

  const productById = new Map(CATALOG_PRODUCTS.map((p) => [p.id, p]));
  const now = new Date();
  const currentMonday = new Date(`${getIsoWeekStart(now)}T12:00:00Z`);

  const sampleWeeksSpec: Array<{
    weeksAgo: number;
    dayOffset: number;
    orderNumber: string;
    items: Array<{ id: string; qty: number }>;
  }> = [
    { weeksAgo: 5, dayOffset: 1, orderNumber: 'GM-7102', items: [{ id: 'prod-1', qty: 3 }, { id: 'prod-7', qty: 2 }, { id: 'prod-22', qty: 2 }] },
    { weeksAgo: 5, dayOffset: 4, orderNumber: 'GM-7145', items: [{ id: 'prod-28', qty: 2 }, { id: 'prod-10', qty: 3 }, { id: 'prod-42', qty: 2 }] },
    { weeksAgo: 4, dayOffset: 0, orderNumber: 'GM-7218', items: [{ id: 'prod-2', qty: 4 }, { id: 'prod-6', qty: 2 }, { id: 'prod-38', qty: 1 }] },
    { weeksAgo: 4, dayOffset: 3, orderNumber: 'GM-7260', items: [{ id: 'prod-11', qty: 3 }, { id: 'prod-21', qty: 2 }, { id: 'prod-48', qty: 2 }] },
    { weeksAgo: 4, dayOffset: 5, orderNumber: 'GM-7294', items: [{ id: 'prod-3', qty: 5 }, { id: 'prod-16', qty: 2 }, { id: 'prod-45', qty: 2 }] },
    { weeksAgo: 3, dayOffset: 1, orderNumber: 'GM-7411', items: [{ id: 'prod-28', qty: 3 }, { id: 'prod-1', qty: 4 }, { id: 'prod-35', qty: 2 }] },
    { weeksAgo: 3, dayOffset: 4, orderNumber: 'GM-7482', items: [{ id: 'prod-31', qty: 3 }, { id: 'prod-22', qty: 4 }, { id: 'prod-7', qty: 3 }] },
    { weeksAgo: 2, dayOffset: 0, orderNumber: 'GM-7605', items: [{ id: 'prod-1', qty: 5 }, { id: 'prod-12', qty: 2 }, { id: 'prod-38', qty: 2 }] },
    { weeksAgo: 2, dayOffset: 2, orderNumber: 'GM-7639', items: [{ id: 'prod-29', qty: 2 }, { id: 'prod-10', qty: 4 }, { id: 'prod-42', qty: 3 }] },
    { weeksAgo: 2, dayOffset: 5, orderNumber: 'GM-7691', items: [{ id: 'prod-18', qty: 3 }, { id: 'prod-25', qty: 2 }, { id: 'prod-49', qty: 2 }] },
    { weeksAgo: 1, dayOffset: 1, orderNumber: 'GM-8104', items: [{ id: 'prod-28', qty: 4 }, { id: 'prod-2', qty: 5 }, { id: 'prod-22', qty: 3 }] },
    { weeksAgo: 1, dayOffset: 3, orderNumber: 'GM-8148', items: [{ id: 'prod-31', qty: 4 }, { id: 'prod-38', qty: 2 }, { id: 'prod-7', qty: 4 }] },
    { weeksAgo: 1, dayOffset: 6, orderNumber: 'GM-8192', items: [{ id: 'prod-1', qty: 4 }, { id: 'prod-42', qty: 3 }, { id: 'prod-46', qty: 2 }] },
    { weeksAgo: 0, dayOffset: 0, orderNumber: 'GM-8910', items: [{ id: 'prod-1', qty: 3 }, { id: 'prod-22', qty: 3 }, { id: 'prod-28', qty: 2 }] },
    { weeksAgo: 0, dayOffset: 1, orderNumber: 'GM-8924', items: [{ id: 'prod-2', qty: 4 }, { id: 'prod-7', qty: 3 }, { id: 'prod-10', qty: 3 }, { id: 'prod-38', qty: 1 }] },
  ];

  const soldTotals = new Map<string, number>();

  await db.transaction(async (tx) => {
    for (const spec of sampleWeeksSpec) {
      const orderDate = new Date(currentMonday);
      orderDate.setUTCDate(
        orderDate.getUTCDate() - spec.weeksAgo * 7 + spec.dayOffset
      );
      if (orderDate > now) {
        orderDate.setTime(now.getTime() - 2 * 60 * 60 * 1000);
      }

      const resolvedItems = spec.items
        .map((it) => {
          const prod = productById.get(it.id);
          return prod ? { prod, qty: it.qty } : null;
        })
        .filter((x): x is { prod: (typeof CATALOG_PRODUCTS)[number]; qty: number } => Boolean(x));

      if (resolvedItems.length === 0) continue;

      const subtotal = resolvedItems.reduce(
        (sum, it) => sum + it.prod.price * it.qty,
        0
      );
      const deliveryFee = subtotal >= 1200 ? 0 : 199;
      const total = subtotal + deliveryFee;
      const orderId = `ord-hist-${spec.orderNumber.toLowerCase()}`;

      await tx
        .insert(orders)
        .values({
          id: orderId,
          userId: historyUser.id,
          orderNumber: spec.orderNumber,
          status: 'delivered',
          subtotal,
          deliveryFee,
          discount: 0,
          total,
          estimatedDeliveryTime: 'Доставлен',
          estimatedMinutesLeft: 0,
          addressJson: {
            city: 'Атырау',
            street: 'просп. Сатпаева',
            house: '24',
            apartment: '42',
          },
          recipientName: 'Покупатель магазина',
          recipientPhone: '+7 (701) 000-00-00',
          paymentMethodJson: {
            type: 'card',
            cardLast4: '4242',
            cardType: 'visa',
          },
          courierJson: {
            name: 'Алексей Смирнов',
            phone: '+7 (701) 880-12-34',
            rating: 4.96,
            reviewsCount: 428,
            vehicle: 'Электровелосипед',
            photo: '',
            completedDeliveries: 1240,
          },
          stagesJson: [],
          ecoPackage: true,
          createdAt: orderDate,
        })
        .onConflictDoNothing({ target: orders.id });

      await tx.insert(orderItems).values(
        resolvedItems.map((it) => {
          soldTotals.set(it.prod.id, (soldTotals.get(it.prod.id) ?? 0) + it.qty);
          return {
            orderId,
            productId: it.prod.id,
            productSnapshotJson: it.prod,
            quantity: it.qty,
            unitPrice: it.prod.price,
          };
        })
      );
    }

    for (const [prodId, qty] of soldTotals.entries()) {
      await tx
        .update(products)
        .set({
          soldCount: sql`GREATEST(${products.soldCount}, ${qty})`,
        })
        .where(eq(products.id, prodId));
    }
  });
}

export async function ensureProductsSeeded() {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const [{ count }] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(products);

        if (count < CATALOG_PRODUCTS.length) {
          const rows = CATALOG_PRODUCTS.map((p, index) => {
            const initialStock = getInitialStockForIndex(index);
            return {
              id: p.id,
              name: p.name,
              category: p.category,
              price: p.price,
              oldPrice: p.oldPrice ?? null,
              unit: p.unit,
              weight: p.weight,
              imageUrl: p.image,
              badge: p.badge ?? null,
              description: p.description,
              calories: p.nutrition.calories,
              proteins: p.nutrition.proteins,
              fats: p.nutrition.fats,
              carbs: p.nutrition.carbs,
              origin: p.origin,
              shelfLife: p.shelfLife,
              inStock: initialStock > 0,
              stockQuantity: initialStock,
              soldCount: 0,
              sortOrder: index + 1,
            };
          });

          await db.insert(products).values(rows).onConflictDoNothing({
            target: products.id,
          });
        }

        await seedInitialWeeklyHistory();
      } catch (error) {
        seedPromise = null;
        console.error('Database query failed (ensureProductsSeeded):', error);
        throw new Error('Не удалось загрузить каталог товаров из базы данных.', {
          cause: error,
        });
      }
    })();
  }
  return seedPromise;
}

export async function getCatalogProducts(options?: {
  category?: string;
  search?: string;
  sortBy?: 'popular' | 'price_asc' | 'price_desc' | 'discount';
}): Promise<Product[]> {
  try {
    await ensureProductsSeeded();

    const conditions = [];
    if (options?.category && options.category !== 'all') {
      conditions.push(eq(products.category, options.category));
    }

    if (options?.search && options.search.trim()) {
      const pattern = `%${options.search.trim()}%`;
      conditions.push(
        or(
          ilike(products.name, pattern),
          ilike(products.description, pattern),
          ilike(products.origin, pattern)
        )
      );
    }

    const orderByClause =
      options?.sortBy === 'price_asc'
        ? asc(products.price)
        : options?.sortBy === 'price_desc'
        ? desc(products.price)
        : asc(products.sortOrder);

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(products)
            .where(and(...conditions))
            .orderBy(orderByClause)
        : await db.select().from(products).orderBy(orderByClause);

    const mapped = rows.map(mapDbProductToProduct);
    if (options?.sortBy === 'discount') {
      mapped.sort((a, b) => {
        const discA = a.oldPrice ? a.oldPrice - a.price : 0;
        const discB = b.oldPrice ? b.oldPrice - b.price : 0;
        return discB - discA;
      });
    }

    return mapped;
  } catch (error) {
    console.error('Database query failed (getCatalogProducts):', error);
    throw new Error('Не удалось получить список товаров из базы данных.', {
      cause: error,
    });
  }
}

export async function updateProductStock(
  productId: string,
  stockQuantity: number
): Promise<Product | null> {
  try {
    await ensureProductsSeeded();

    const normalizedQty = Math.max(0, Math.floor(stockQuantity));
    const updated = await db
      .update(products)
      .set({
        stockQuantity: normalizedQty,
        inStock: normalizedQty > 0,
      })
      .where(eq(products.id, productId))
      .returning();

    if (updated.length === 0) return null;
    return mapDbProductToProduct(updated[0]);
  } catch (error) {
    console.error('Database query failed (updateProductStock):', error);
    throw new Error('Не удалось обновить остаток товара в базе данных.', {
      cause: error,
    });
  }
}

export async function getUserCartItems(userId: number): Promise<CartItem[]> {
  try {
    await ensureProductsSeeded();

    const rows = await db
      .select({
        cartItem: cartItems,
        product: products,
      })
      .from(cartItems)
      .innerJoin(products, eq(cartItems.productId, products.id))
      .where(eq(cartItems.userId, userId))
      .orderBy(asc(cartItems.id));

    return rows.map((r) => ({
      product: mapDbProductToProduct(r.product),
      quantity: r.cartItem.quantity,
    }));
  } catch (error) {
    console.error('Database query failed (getUserCartItems):', error);
    throw new Error('Не удалось загрузить корзину из базы данных.', {
      cause: error,
    });
  }
}

export async function setUserCartItemQuantity(
  userId: number,
  productId: string,
  quantity: number
): Promise<CartItem[]> {
  try {
    await ensureProductsSeeded();

    if (quantity <= 0) {
      await db
        .delete(cartItems)
        .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)));
    } else {
      await db
        .insert(cartItems)
        .values({
          userId,
          productId,
          quantity,
        })
        .onConflictDoUpdate({
          target: [cartItems.userId, cartItems.productId],
          set: {
            quantity,
            updatedAt: new Date(),
          },
        });
    }

    return await getUserCartItems(userId);
  } catch (error) {
    console.error('Database query failed (setUserCartItemQuantity):', error);
    throw new Error('Не удалось обновить корзину в базе данных.', {
      cause: error,
    });
  }
}

export async function mergeUserCartItems(
  userId: number,
  itemsToMerge: Array<{ productId: string; quantity: number }>
): Promise<CartItem[]> {
  try {
    await ensureProductsSeeded();

    for (const item of itemsToMerge) {
      if (item.quantity > 0) {
        await db
          .insert(cartItems)
          .values({
            userId,
            productId: item.productId,
            quantity: item.quantity,
          })
          .onConflictDoUpdate({
            target: [cartItems.userId, cartItems.productId],
            set: {
              quantity: sql`${cartItems.quantity} + ${item.quantity}`,
              updatedAt: new Date(),
            },
          });
      }
    }

    return await getUserCartItems(userId);
  } catch (error) {
    console.error('Database query failed (mergeUserCartItems):', error);
    throw new Error('Не удалось синхронизировать корзину с базой данных.', {
      cause: error,
    });
  }
}

export async function clearUserCart(userId: number): Promise<void> {
  try {
    await db.delete(cartItems).where(eq(cartItems.userId, userId));
  } catch (error) {
    console.error('Database query failed (clearUserCart):', error);
    throw new Error('Не удалось очистить корзину в базе данных.', {
      cause: error,
    });
  }
}

export async function getUserOrders(userId: number): Promise<Order[]> {
  try {
    const orderRows = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt));

    if (orderRows.length === 0) return [];

    const allItems = await db
      .select()
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(eq(orders.userId, userId));

    const itemsByOrder = new Map<string, CartItem[]>();
    for (const row of allItems) {
      const list = itemsByOrder.get(row.order_items.orderId) ?? [];
      list.push({
        product: row.order_items.productSnapshotJson as Product,
        quantity: row.order_items.quantity,
      });
      itemsByOrder.set(row.order_items.orderId, list);
    }

    return orderRows.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      createdAt: o.createdAt.toISOString(),
      items: itemsByOrder.get(o.id) ?? [],
      subtotal: o.subtotal,
      deliveryFee: o.deliveryFee,
      discount: o.discount,
      total: o.total,
      status: o.status as OrderStatus,
      estimatedDeliveryTime: o.estimatedDeliveryTime,
      estimatedMinutesLeft: o.estimatedMinutesLeft,
      address: o.addressJson as Order['address'],
      recipientName: o.recipientName,
      recipientPhone: o.recipientPhone,
      paymentMethod: o.paymentMethodJson as Order['paymentMethod'],
      courier: o.courierJson as Order['courier'],
      stages: o.stagesJson as Order['stages'],
      notes: o.notes ?? undefined,
      ecoPackage: o.ecoPackage,
      courierCoordinates:
        (o.courierCoordinatesJson as Order['courierCoordinates']) ?? undefined,
    }));
  } catch (error) {
    console.error('Database query failed (getUserOrders):', error);
    throw new Error('Не удалось загрузить заказы из базы данных.', {
      cause: error,
    });
  }
}

export async function createUserOrder(
  userId: number,
  order: Order,
  clearCart = true
): Promise<Order> {
  try {
    await ensureProductsSeeded();

    const qtyByProduct = new Map<string, number>();
    for (const item of order.items) {
      if (item.quantity > 0) {
        qtyByProduct.set(
          item.product.id,
          (qtyByProduct.get(item.product.id) ?? 0) + item.quantity
        );
      }
    }

    await db.transaction(async (tx) => {
      const authoritativeProducts = new Map<string, typeof products.$inferSelect>();

      for (const [productId, requiredQty] of qtyByProduct.entries()) {
        const updated = await tx
          .update(products)
          .set({
            stockQuantity: sql`${products.stockQuantity} - ${requiredQty}`,
            soldCount: sql`${products.soldCount} + ${requiredQty}`,
            inStock: sql`(${products.stockQuantity} - ${requiredQty}) > 0`,
          })
          .where(
            and(
              eq(products.id, productId),
              gte(products.stockQuantity, requiredQty)
            )
          )
          .returning();

        if (updated.length === 0) {
          const existing = await tx
            .select({
              name: products.name,
              stockQuantity: products.stockQuantity,
            })
            .from(products)
            .where(eq(products.id, productId));

          if (existing.length === 0) {
            throw new InsufficientStockError(
              'Один из выбранных товаров больше не доступен.',
              productId,
              0
            );
          }

          const avail = existing[0].stockQuantity;
          throw new InsufficientStockError(
            avail <= 0
              ? `Товар «${existing[0].name}» закончился на складе.`
              : `Товара «${existing[0].name}» недостаточно на складе (доступно: ${avail} шт.).`,
            productId,
            avail
          );
        }

        authoritativeProducts.set(productId, updated[0]);
      }

      const computedSubtotal = order.items.reduce((acc, item) => {
        const dbProd = authoritativeProducts.get(item.product.id);
        const price = dbProd ? dbProd.price : item.product.price;
        return acc + price * item.quantity;
      }, 0);
      const deliveryFee = computedSubtotal >= 1200 ? 0 : 199;
      const discount = Math.min(order.discount || 0, computedSubtotal);
      const total = Math.max(0, computedSubtotal + deliveryFee - discount);

      await tx.insert(orders).values({
        id: order.id,
        userId,
        orderNumber: order.orderNumber,
        status: order.status,
        subtotal: computedSubtotal,
        deliveryFee,
        discount,
        total,
        estimatedDeliveryTime: order.estimatedDeliveryTime,
        estimatedMinutesLeft: order.estimatedMinutesLeft,
        addressJson: order.address,
        recipientName: order.recipientName,
        recipientPhone: order.recipientPhone,
        paymentMethodJson: order.paymentMethod,
        courierJson: order.courier,
        stagesJson: order.stages,
        notes: order.notes ?? null,
        ecoPackage: order.ecoPackage,
        courierCoordinatesJson: order.courierCoordinates ?? null,
        createdAt: order.createdAt ? new Date(order.createdAt) : new Date(),
      });

      if (order.items.length > 0) {
        await tx.insert(orderItems).values(
          order.items.map((item) => {
            const dbProd = authoritativeProducts.get(item.product.id);
            const snapshot = dbProd ? mapDbProductToProduct(dbProd) : item.product;
            return {
              orderId: order.id,
              productId: item.product.id,
              productSnapshotJson: snapshot,
              quantity: item.quantity,
              unitPrice: snapshot.price,
            };
          })
        );
      }

      if (clearCart) {
        await tx.delete(cartItems).where(eq(cartItems.userId, userId));
      }
    });

    return order;
  } catch (error) {
    if (error instanceof InsufficientStockError) {
      throw error;
    }
    console.error('Database query failed (createUserOrder):', error);
    throw new Error('Не удалось сохранить заказ в базе данных.', {
      cause: error,
    });
  }
}

export async function updateUserOrderStatus(
  userId: number,
  orderId: string,
  newStatus: OrderStatus,
  estimatedMinutesLeft: number,
  stages: Order['stages']
): Promise<boolean> {
  try {
    const updated = await db
      .update(orders)
      .set({
        status: newStatus,
        estimatedMinutesLeft,
        stagesJson: stages,
      })
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .returning({ id: orders.id });

    return updated.length > 0;
  } catch (error) {
    console.error('Database query failed (updateUserOrderStatus):', error);
    throw new Error('Не удалось обновить статус заказа в базе данных.', {
      cause: error,
    });
  }
}

export async function getWeeklySalesAnalytics(
  requestedWeekStart?: string
): Promise<WeeklyAnalyticsPayload> {
  try {
    await ensureProductsSeeded();

    const [allProducts, allOrders, allOrderItems] = await Promise.all([
      db.select().from(products).orderBy(asc(products.sortOrder)),
      db.select().from(orders).orderBy(asc(orders.createdAt)),
      db.select().from(orderItems),
    ]);

    const productMap = new Map(allProducts.map((p) => [p.id, p]));

    const itemsByOrder = new Map<string, Array<typeof orderItems.$inferSelect>>();
    for (const item of allOrderItems) {
      const list = itemsByOrder.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }

    // Build baseline 6-week calendar window ending on current week
    const currentWeekStart = getIsoWeekStart(new Date());
    const currentMondayDate = new Date(`${currentWeekStart}T00:00:00Z`);
    const weekBuckets = new Map<
      string,
      {
        ordersCount: number;
        unitsSold: number;
        revenue: number;
        productStats: Map<
          string,
          {
            productId: string;
            name: string;
            category: string;
            unitsSold: number;
            revenue: number;
          }
        >;
        categoryStats: Map<
          string,
          {
            category: string;
            unitsSold: number;
            revenue: number;
          }
        >;
      }
    >();

    for (let w = 5; w >= 0; w--) {
      const d = new Date(currentMondayDate);
      d.setUTCDate(d.getUTCDate() - w * 7);
      const key = d.toISOString().slice(0, 10);
      weekBuckets.set(key, {
        ordersCount: 0,
        unitsSold: 0,
        revenue: 0,
        productStats: new Map(),
        categoryStats: new Map(),
      });
    }

    for (const ord of allOrders) {
      const weekKey = getIsoWeekStart(ord.createdAt);
      if (!weekBuckets.has(weekKey)) {
        weekBuckets.set(weekKey, {
          ordersCount: 0,
          unitsSold: 0,
          revenue: 0,
          productStats: new Map(),
          categoryStats: new Map(),
        });
      }

      const bucket = weekBuckets.get(weekKey)!;
      bucket.ordersCount += 1;
      bucket.revenue += ord.total;

      const ordItems = itemsByOrder.get(ord.id) ?? [];
      for (const item of ordItems) {
        bucket.unitsSold += item.quantity;

        const dbProd = productMap.get(item.productId);
        const snap = item.productSnapshotJson as Partial<Product> | null;
        const prodName = dbProd?.name ?? snap?.name ?? item.productId;
        const prodCategory = dbProd?.category ?? snap?.category ?? 'pantry';
        const lineRevenue = item.unitPrice * item.quantity;

        const prevProd = bucket.productStats.get(item.productId) ?? {
          productId: item.productId,
          name: prodName,
          category: prodCategory,
          unitsSold: 0,
          revenue: 0,
        };
        prevProd.unitsSold += item.quantity;
        prevProd.revenue += lineRevenue;
        bucket.productStats.set(item.productId, prevProd);

        const prevCat = bucket.categoryStats.get(prodCategory) ?? {
          category: prodCategory,
          unitsSold: 0,
          revenue: 0,
        };
        prevCat.unitsSold += item.quantity;
        prevCat.revenue += lineRevenue;
        bucket.categoryStats.set(prodCategory, prevCat);
      }
    }

    const sortedWeekKeys = Array.from(weekBuckets.keys()).sort();
    const weeks: WeeklyBucketSummary[] = sortedWeekKeys.map((weekStart) => {
      const b = weekBuckets.get(weekStart)!;
      return {
        weekStart,
        weekLabel: formatWeekRangeLabel(weekStart),
        ordersCount: b.ordersCount,
        unitsSold: b.unitsSold,
        revenue: b.revenue,
        averageOrderValue:
          b.ordersCount > 0 ? Math.round(b.revenue / b.ordersCount) : 0,
      };
    });

    const selectedWeekStart =
      requestedWeekStart && weekBuckets.has(requestedWeekStart)
        ? requestedWeekStart
        : currentWeekStart;

    const selectedIndex = weeks.findIndex(
      (w) => w.weekStart === selectedWeekStart
    );
    const selectedWeekSummary =
      weeks[selectedIndex] ?? weeks[weeks.length - 1];
    const previousWeekSummary =
      selectedIndex > 0 ? weeks[selectedIndex - 1] : null;

    const activeBucket = weekBuckets.get(selectedWeekSummary.weekStart)!;

    const topProducts: WeeklyTopProductStat[] = Array.from(
      activeBucket.productStats.values()
    )
      .sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue)
      .slice(0, 12)
      .map((entry) => {
        const dbProd = productMap.get(entry.productId);
        return {
          productId: entry.productId,
          name: entry.name,
          category: entry.category,
          categoryLabel:
            CATEGORY_LABEL_MAP.get(entry.category) ?? entry.category,
          unitsSold: entry.unitsSold,
          revenue: entry.revenue,
          stockQuantity: dbProd?.stockQuantity ?? 0,
          inStock: Boolean(dbProd && dbProd.inStock && dbProd.stockQuantity > 0),
        };
      });

    const totalCategoryRevenue = Array.from(
      activeBucket.categoryStats.values()
    ).reduce((acc, c) => acc + c.revenue, 0);

    const categoryBreakdown: WeeklyCategoryStat[] = Array.from(
      activeBucket.categoryStats.values()
    )
      .sort((a, b) => b.revenue - a.revenue)
      .map((entry) => ({
        category: entry.category,
        categoryLabel:
          CATEGORY_LABEL_MAP.get(entry.category) ?? entry.category,
        unitsSold: entry.unitsSold,
        revenue: entry.revenue,
        sharePercent:
          totalCategoryRevenue > 0
            ? Math.round((entry.revenue / totalCategoryRevenue) * 100)
            : 0,
      }));

    const lowStockCount = allProducts.filter(
      (p) => p.stockQuantity > 0 && p.stockQuantity <= 5
    ).length;
    const outOfStockCount = allProducts.filter(
      (p) => p.stockQuantity <= 0 || !p.inStock
    ).length;

    return {
      weeks,
      selectedWeekStart: selectedWeekSummary.weekStart,
      selectedWeekSummary,
      previousWeekSummary,
      topProducts,
      categoryBreakdown,
      lowStockCount,
      outOfStockCount,
    };
  } catch (error) {
    console.error('Database query failed (getWeeklySalesAnalytics):', error);
    throw new Error(
      'Не удалось сформировать недельную статистику продаж.',
      {
        cause: error,
      }
    );
  }
}
