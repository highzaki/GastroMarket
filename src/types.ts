export type ProductCategory = 
  | 'all'
  | 'vegetables'
  | 'dairy'
  | 'bakery'
  | 'meat'
  | 'frozen'
  | 'drinks'
  | 'pantry'
  | 'sweets'
  | 'prepared'
  | 'household';

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  price: number;
  oldPrice?: number;
  unit: string;
  weight: string;
  image: string;
  badge?: 'Скидка' | 'Хит' | 'Новинка' | 'Фермерское' | 'Эко';
  description: string;
  nutrition: {
    calories: number; // ккал
    proteins: number; // г
    fats: number;     // г
    carbs: number;    // г
  };
  origin: string;
  shelfLife: string;
  inStock: boolean;
  stockQuantity?: number;
  soldCount?: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface DeliveryAddress {
  city: string;
  street: string;
  house: string;
  apartment: string;
  entrance?: string;
  floor?: string;
  intercom?: string;
  comment?: string;
}

export interface CardPaymentInfo {
  cardNumber: string;
  cardHolder: string;
  expiryDate: string;
  cvv: string;
  cardType: 'mir' | 'visa' | 'mastercard' | 'other';
  savedCard?: boolean;
}

export type OrderStatus = 
  | 'accepted'        // Заказ принят
  | 'assembling'      // Сборка на складе/в магазине
  | 'picked_up'       // Передан курьеру
  | 'on_the_way'      // Курьер в пути
  | 'delivered';      // Доставлен

export interface CourierInfo {
  name: string;
  phone: string;
  rating: number;
  reviewsCount: number;
  vehicle: 'Электровелосипед' | 'Электросамокат' | 'Автомобиль';
  photo: string;
  completedDeliveries: number;
}

export interface OrderTrackingStage {
  status: OrderStatus;
  label: string;
  description: string;
  time: string;
  isCompleted: boolean;
  isCurrent: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  status: OrderStatus;
  estimatedDeliveryTime: string;
  estimatedMinutesLeft: number;
  address: DeliveryAddress;
  recipientName: string;
  recipientPhone: string;
  paymentMethod: {
    type: 'card';
    cardLast4: string;
    cardType: 'mir' | 'visa' | 'mastercard' | 'other';
  };
  courier: CourierInfo;
  stages: OrderTrackingStage[];
  notes?: string;
  ecoPackage: boolean;
  courierCoordinates?: { x: number; y: number }; // Percentage on map (0-100)
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  recommendedProductIds?: string[];
  suggestedPrompts?: string[];
  suggestedNavigation?: 'none' | 'tracking' | 'cart';
  isError?: boolean;
  retryPrompt?: string;
}

export interface WeeklyBucketSummary {
  weekStart: string; // ISO YYYY-MM-DD (Monday of week)
  weekLabel: string;
  ordersCount: number;
  unitsSold: number;
  revenue: number;
  averageOrderValue: number;
}

export interface WeeklyTopProductStat {
  productId: string;
  name: string;
  category: string;
  categoryLabel: string;
  unitsSold: number;
  revenue: number;
  stockQuantity: number;
  inStock: boolean;
}

export interface WeeklyCategoryStat {
  category: string;
  categoryLabel: string;
  unitsSold: number;
  revenue: number;
  sharePercent: number;
}

export interface WeeklyAnalyticsPayload {
  weeks: WeeklyBucketSummary[];
  selectedWeekStart: string;
  selectedWeekSummary: WeeklyBucketSummary;
  previousWeekSummary: WeeklyBucketSummary | null;
  topProducts: WeeklyTopProductStat[];
  categoryBreakdown: WeeklyCategoryStat[];
  lowStockCount: number;
  outOfStockCount: number;
}

export type RecipeTag = 'breakfast' | 'dinner' | 'healthy' | 'quick';

export type RecipeFilter = 'all' | 'cart_match' | RecipeTag;

export interface RecipeIngredientSpec {
  productId: string;
  amountLabel: string;
}

export interface Recipe {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  imageAlt: string;
  prepMinutes: number;
  servings: number;
  caloriesPerServing: number;
  tags: RecipeTag[];
  ingredients: RecipeIngredientSpec[];
  steps: string[];
}

