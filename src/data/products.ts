import { Product } from '../types';
import { CATEGORIES, CATALOG_PRODUCTS } from './catalogData';
import { GENERATED_PRODUCT_IMAGES } from './productImages';

export { CATEGORIES };

export const PRODUCTS: Product[] = CATALOG_PRODUCTS.map((product) => ({
  ...product,
  image: GENERATED_PRODUCT_IMAGES[product.id] ?? product.image,
}));

export const INITIAL_ORDERS: import('../types').Order[] = [
  {
    id: 'ord-demo-1',
    orderNumber: 'GM-8924',
    createdAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
    items: [
      { product: PRODUCTS[0], quantity: 2 }, // Авокадо
      { product: PRODUCTS[1], quantity: 1 }, // Томаты
      { product: PRODUCTS[6], quantity: 1 }, // Багет
      { product: PRODUCTS[10], quantity: 1 }, // Апельсиновый фреш
    ],
    subtotal: 726,
    deliveryFee: 0,
    discount: 0,
    total: 726,
    status: 'on_the_way',
    estimatedDeliveryTime: 'через 12-16 мин',
    estimatedMinutesLeft: 14,
    address: {
      city: 'Атырау',
      street: 'просп. Сатпаева',
      house: '24',
      apartment: '48',
      entrance: '2',
      floor: '6',
      intercom: '48К',
      comment: 'Домофон работает, подняться на лифте'
    },
    recipientName: 'Анна Васильева',
    recipientPhone: '+7 (701) 456-78-90',
    paymentMethod: {
      type: 'card',
      cardLast4: '4242',
      cardType: 'visa'
    },
    courier: {
      name: 'Алексей Смирнов',
      phone: '+7 (701) 880-12-34',
      rating: 4.96,
      reviewsCount: 428,
      vehicle: 'Электровелосипед',
      photo: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
      completedDeliveries: 1240
    },
    stages: [
      {
        status: 'accepted',
        label: 'Заказ принят',
        description: 'Оплата прошла успешно, заказ передан в работу супермаркету',
        time: '18 мин назад',
        isCompleted: true,
        isCurrent: false
      },
      {
        status: 'assembling',
        label: 'Сборка заказа',
        description: 'Сборщик отобрал самые свежие фрукты и теплый хлеб',
        time: '12 мин назад',
        isCompleted: true,
        isCurrent: false
      },
      {
        status: 'picked_up',
        label: 'Передан курьеру',
        description: 'Заказ упакован в термосумку с хладоэлементами',
        time: '7 мин назад',
        isCompleted: true,
        isCurrent: false
      },
      {
        status: 'on_the_way',
        label: 'Курьер мчит к вам',
        description: 'Курьер Алексей на электровелосипеде едет по маршруту',
        time: 'Сейчас',
        isCompleted: false,
        isCurrent: true
      },
      {
        status: 'delivered',
        label: 'Доставлен',
        description: 'Курьер вручит заказ лично или оставит у двери',
        time: 'Ожидается ~14 мин',
        isCompleted: false,
        isCurrent: false
      }
    ],
    ecoPackage: true,
    courierCoordinates: { x: 54, y: 46 }
  }
];
