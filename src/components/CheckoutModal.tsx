import React, { useState } from 'react';
import { X, MapPin, Clock, User, Phone, CreditCard, ShieldCheck, ArrowRight, CheckCircle2, HardDrive } from 'lucide-react';
import { CartItem, DeliveryAddress, Order, CourierInfo, OrderStatus, OrderTrackingStage } from '../types';
import { CreditCardInput } from './CreditCardInput';
import { ThreeDSecureModal } from './ThreeDSecureModal';
import { detectCardType } from '../utils/formatters';
import { useCurrency } from '../context/CurrencyContext';
import { useGoogleDrive } from '../context/GoogleDriveContext';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  ecoPackage: boolean;
  onOrderCreated: (order: Order) => Promise<void> | void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  items,
  subtotal,
  deliveryFee,
  discount,
  total,
  ecoPackage,
  onOrderCreated,
}) => {
  const { formatPrice } = useCurrency();
  const { saveReceipt, isAuthenticated } = useGoogleDrive();
  const [autoSaveToDrive, setAutoSaveToDrive] = useState(true);

  // Address State
  const [city, setCity] = useState('Атырау');
  const [street, setStreet] = useState('просп. Сатпаева');
  const [house, setHouse] = useState('24');
  const [apartment, setApartment] = useState('42');
  const [entrance, setEntrance] = useState('1');
  const [floor, setFloor] = useState('5');
  const [intercom, setIntercom] = useState('42К');
  const [comment, setComment] = useState('Позвоните за 5 минут, пожалуйста');

  // Recipient State
  const [name, setName] = useState('Екатерина Соколова');
  const [phone, setPhone] = useState('+7 (701) 714-35-82');
  const [deliverySlot, setDeliverySlot] = useState<'express' | 'evening' | 'tomorrow'>('express');

  // Card Payment State
  const [cardNumber, setCardNumber] = useState('2200 4812 7934 9182');
  const [cardHolder, setCardHolder] = useState('EKATERINA SOKOLOVA');
  const [expiry, setExpiry] = useState('11/28');
  const [cvv, setCvv] = useState('742');
  const [saveCard, setSaveCard] = useState(true);

  // 3DS Modal State
  const [is3DSOpen, setIs3DSOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleStartPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!street || !house) {
      setFormError('Укажите улицу и номер дома для доставки');
      return;
    }
    if (!name || !phone) {
      setFormError('Укажите имя и контактный телефон получателя');
      return;
    }
    const cleanCard = cardNumber.replace(/\D/g, '');
    if (cleanCard.length < 16) {
      setFormError('Введите полный 16-значный номер карты');
      return;
    }
    if (expiry.length < 5) {
      setFormError('Введите срок действия карты (ММ/ГГ)');
      return;
    }
    if (cvv.length < 3) {
      setFormError('Введите 3-значный код CVV');
      return;
    }

    setFormError(null);
    setIs3DSOpen(true);
  };

  const handlePaymentSuccess = async () => {
    setIs3DSOpen(false);

    const now = new Date();
    const orderNumber = `GM-${Math.floor(1000 + Math.random() * 9000)}`;

    const deliveryTimeLabel =
      deliverySlot === 'express'
        ? 'через 20-30 мин'
        : deliverySlot === 'evening'
        ? 'Сегодня с 19:00 до 21:00'
        : 'Завтра с 09:00 до 11:00';

    const sampleCouriers: CourierInfo[] = [
      {
        name: 'Максим Белов',
        phone: '+7 (701) 430-88-21',
        rating: 4.97,
        reviewsCount: 382,
        vehicle: 'Электровелосипед',
        photo: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
        completedDeliveries: 1540
      },
      {
        name: 'Дмитрий Кузнецов',
        phone: '+7 (707) 321-77-99',
        rating: 4.94,
        reviewsCount: 290,
        vehicle: 'Электросамокат',
        photo: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
        completedDeliveries: 890
      }
    ];

    const randomCourier = sampleCouriers[Math.floor(Math.random() * sampleCouriers.length)];

    const initialStages: OrderTrackingStage[] = [
      {
        status: 'accepted',
        label: 'Заказ принят',
        description: 'Оплата картой подтверждена. Заказ передан в супермаркет',
        time: 'Только что',
        isCompleted: true,
        isCurrent: true,
      },
      {
        status: 'assembling',
        label: 'Сборка в магазине',
        description: 'Сборщик отбирает самые свежие продукты по вашему списку',
        time: 'Через ~3 мин',
        isCompleted: false,
        isCurrent: false,
      },
      {
        status: 'picked_up',
        label: 'Передан курьеру',
        description: 'Заказ укомплектован в термосумку с хладоэлементами',
        time: 'Через ~8 мин',
        isCompleted: false,
        isCurrent: false,
      },
      {
        status: 'on_the_way',
        label: 'Курьер в пути',
        description: `Курьер ${randomCourier.name} направляется по вашему адресу`,
        time: 'Через ~12 мин',
        isCompleted: false,
        isCurrent: false,
      },
      {
        status: 'delivered',
        label: 'Доставлен',
        description: 'Курьер передаст заказ вам лично в руки',
        time: deliveryTimeLabel,
        isCompleted: false,
        isCurrent: false,
      },
    ];

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber,
      createdAt: now.toISOString(),
      items: [...items],
      subtotal,
      deliveryFee,
      discount,
      total,
      status: 'accepted',
      estimatedDeliveryTime: deliveryTimeLabel,
      estimatedMinutesLeft: 25,
      address: {
        city,
        street,
        house,
        apartment,
        entrance,
        floor,
        intercom,
        comment,
      },
      recipientName: name,
      recipientPhone: phone,
      paymentMethod: {
        type: 'card',
        cardLast4: cardNumber.replace(/\D/g, '').slice(-4),
        cardType: detectCardType(cardNumber),
      },
      courier: randomCourier,
      stages: initialStages,
      ecoPackage,
      courierCoordinates: { x: 15, y: 80 },
    };

    try {
      await onOrderCreated(newOrder);

      // Save to Google Drive if authenticated and requested
      if (autoSaveToDrive && isAuthenticated) {
        saveReceipt(newOrder).catch((e) => {
          console.warn('Google Drive auto-save receipt warning:', e);
        });
      }

      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Не удалось завершить оформление заказа'
      );
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#143628]/45 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
        <div className="relative w-full max-w-2xl bg-[#FAF8F4] rounded-3xl shadow-2xl border border-[#E5DEC9] my-8 overflow-hidden max-h-[92vh] flex flex-col">
          {/* Header */}
          <div className="px-6 py-4 border-b border-[#E5DEC9] flex items-center justify-between shrink-0 bg-white">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#F3EDE2] border border-[#E5DEC9] text-[#143628] flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#143628]">
                  Оформление и оплата заказа
                </h2>
                <div className="text-xs text-[#6B746E]">Быстрая доставка свежих продуктов</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg text-[#5C665F] hover:bg-[#F3EDE2] hover:text-[#143628] flex items-center justify-center transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Content */}
          <form onSubmit={handleStartPayment} className="flex-1 overflow-y-auto p-6 space-y-6">
            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {formError}
              </div>
            )}

            {/* 1. Delivery Address Section */}
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#143628] uppercase tracking-wider mb-3">
                <MapPin className="w-4 h-4 text-[#D97706]" />
                <span>1. Адрес доставки</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mb-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C665F] mb-1">
                    Город доставки
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Атырау"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DEC9] text-xs font-medium text-[#1C241E] focus:outline-none focus:border-[#143628]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#5C665F] mb-1">
                    Улица, проспект или микрорайон
                  </label>
                  <input
                    type="text"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="просп. Сатпаева"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DEC9] text-xs text-[#1C241E] focus:outline-none focus:border-[#143628]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C665F] mb-1">
                    Дом / корпус
                  </label>
                  <input
                    type="text"
                    value={house}
                    onChange={(e) => setHouse(e.target.value)}
                    placeholder="24"
                    required
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DEC9] text-xs text-[#1C241E] focus:outline-none focus:border-[#143628]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C665F] mb-1">
                    Квартира / офис
                  </label>
                  <input
                    type="text"
                    value={apartment}
                    onChange={(e) => setApartment(e.target.value)}
                    placeholder="42"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DEC9] text-xs text-[#1C241E] focus:outline-none focus:border-[#143628]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C665F] mb-1">
                    Подъезд
                  </label>
                  <input
                    type="text"
                    value={entrance}
                    onChange={(e) => setEntrance(e.target.value)}
                    placeholder="1"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DEC9] text-xs text-[#1C241E] focus:outline-none focus:border-[#143628]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C665F] mb-1">
                    Этаж
                  </label>
                  <input
                    type="text"
                    value={floor}
                    onChange={(e) => setFloor(e.target.value)}
                    placeholder="5"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DEC9] text-xs text-[#1C241E] focus:outline-none focus:border-[#143628]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C665F] mb-1">
                    Домофон
                  </label>
                  <input
                    type="text"
                    value={intercom}
                    onChange={(e) => setIntercom(e.target.value)}
                    placeholder="42K"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DEC9] text-xs text-[#1C241E] focus:outline-none focus:border-[#143628]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#5C665F] mb-1">
                  Комментарий для курьера
                </label>
                <input
                  type="text"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Оставьте у двери / Не звонить в звонок, спит ребенок"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DEC9] text-xs text-[#1C241E] focus:outline-none focus:border-[#143628]"
                />
              </div>
            </div>

            {/* 2. Delivery Time Slot */}
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#143628] uppercase tracking-wider mb-2.5">
                <Clock className="w-4 h-4 text-[#D97706]" />
                <span>2. Время доставки</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeliverySlot('express')}
                  className={`p-3 rounded-2xl border text-left transition ${
                    deliverySlot === 'express'
                      ? 'border-[#143628] bg-[#F3EDE2] ring-1 ring-[#143628]/20'
                      : 'border-[#E5DEC9] hover:border-[#143628]/40 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-[#D97706]">Экспресс</span>
                    <span className="w-2 h-2 rounded-full bg-[#143628]" />
                  </div>
                  <div className="text-sm font-semibold text-[#1C241E] tabular-nums">20–30 минут</div>
                  <div className="text-[11px] text-[#6B746E] mt-0.5">Ближайший курьер</div>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliverySlot('evening')}
                  className={`p-3 rounded-2xl border text-left transition ${
                    deliverySlot === 'evening'
                      ? 'border-[#143628] bg-[#F3EDE2] ring-1 ring-[#143628]/20'
                      : 'border-[#E5DEC9] hover:border-[#143628]/40 bg-white'
                  }`}
                >
                  <div className="text-xs font-bold text-[#5C665F] mb-1">Сегодня вечер</div>
                  <div className="text-sm font-semibold text-[#1C241E] tabular-nums">19:00 — 21:00</div>
                  <div className="text-[11px] text-[#6B746E] mt-0.5">К ужину</div>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliverySlot('tomorrow')}
                  className={`p-3 rounded-2xl border text-left transition ${
                    deliverySlot === 'tomorrow'
                      ? 'border-[#143628] bg-[#F3EDE2] ring-1 ring-[#143628]/20'
                      : 'border-[#E5DEC9] hover:border-[#143628]/40 bg-white'
                  }`}
                >
                  <div className="text-xs font-bold text-[#5C665F] mb-1">Завтра утро</div>
                  <div className="text-sm font-semibold text-[#1C241E] tabular-nums">09:00 — 11:00</div>
                  <div className="text-[11px] text-[#6B746E] mt-0.5">К завтраку</div>
                </button>
              </div>
            </div>

            {/* 3. Recipient Details */}
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#143628] uppercase tracking-wider mb-3">
                <User className="w-4 h-4 text-[#D97706]" />
                <span>3. Получатель</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C665F] mb-1">
                    Имя получателя
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder="Екатерина"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DEC9] text-xs text-[#1C241E] focus:outline-none focus:border-[#143628]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#5C665F] mb-1">
                    Телефон для связи
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    placeholder="+7 (701) 000-00-00"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-[#E5DEC9] text-xs text-[#1C241E] focus:outline-none focus:border-[#143628]"
                  />
                </div>
              </div>
            </div>

            {/* 4. Payment by Card */}
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-[#143628] uppercase tracking-wider mb-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#D97706]" />
                  <span>4. Оплата банковской картой</span>
                </div>
                <span className="text-[11px] text-[#5C665F] font-semibold normal-case">
                  Visa / Mastercard / Kaspi
                </span>
              </div>

              <CreditCardInput
                cardNumber={cardNumber}
                setCardNumber={setCardNumber}
                cardHolder={cardHolder}
                setCardHolder={setCardHolder}
                expiry={expiry}
                setExpiry={setExpiry}
                cvv={cvv}
                setCvv={setCvv}
                saveCard={saveCard}
                setSaveCard={setSaveCard}
              />

              {isAuthenticated && (
                <label className="mt-3 flex items-center gap-2 p-2.5 rounded-xl bg-[#F3EDE2] border border-[#E5DEC9] cursor-pointer text-xs text-[#143628] select-none">
                  <input
                    type="checkbox"
                    checked={autoSaveToDrive}
                    onChange={(e) => setAutoSaveToDrive(e.target.checked)}
                    className="w-4 h-4 accent-[#143628] rounded border-[#DDD4C1]"
                  />
                  <HardDrive className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                  <span>Сохранить электронный чек на Google Диск после оплаты</span>
                </label>
              )}
            </div>

            {/* Bottom summary and submit button */}
            <div className="pt-4 border-t border-[#E5DEC9] space-y-3">
              <div className="bg-white rounded-2xl p-4 border border-[#E5DEC9] space-y-2 text-xs">
                <div className="flex justify-between text-[#5C665F]">
                  <span>Товаров ({items.reduce((s, i) => s + i.quantity, 0)} шт):</span>
                  <span className="tabular-nums font-medium text-[#1C241E]">{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#5C665F]">
                  <span>Доставка:</span>
                  <span className={`tabular-nums font-medium ${deliveryFee === 0 ? 'text-[#143628] font-semibold' : 'text-[#1C241E]'}`}>
                    {deliveryFee === 0 ? 'Бесплатно' : formatPrice(deliveryFee)}
                  </span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-[#D97706] font-semibold">
                    <span>Скидка по промокоду:</span>
                    <span className="tabular-nums">-{formatPrice(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-[#1C241E] pt-2 border-t border-[#E5DEC9]">
                  <span>Сумма к оплате:</span>
                  <span className="text-[#143628] tabular-nums">{formatPrice(total)}</span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-4 px-6 rounded-xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] font-semibold text-sm flex items-center justify-center gap-2.5 shadow-sm transition"
              >
                <ShieldCheck className="w-5 h-5" />
                <span className="tabular-nums">Оплатить картой {formatPrice(total)}</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* 3D-Secure SMS Modal */}
      <ThreeDSecureModal
        isOpen={is3DSOpen}
        onClose={() => setIs3DSOpen(false)}
        onSuccess={handlePaymentSuccess}
        amount={total}
        cardLast4={cardNumber.replace(/\D/g, '').slice(-4)}
        cardType={detectCardType(cardNumber)}
        phone={phone}
      />
    </>
  );
};
