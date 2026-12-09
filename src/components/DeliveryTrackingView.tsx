import React, { useState, useEffect, useRef } from 'react';
import {
  PackageCheck,
  Bike,
  CheckCircle2,
  Clock,
  Phone,
  MessageSquare,
  FileText,
  MapPin,
  ChevronRight,
  ShieldCheck,
  Play,
  RotateCcw,
  Sparkles,
  ShoppingBag,
  ExternalLink,
  HardDrive,
  Loader2,
} from 'lucide-react';
import { Order, OrderStatus } from '../types';
import { LiveTelemetry, TrackingMap } from './TrackingMap';
import { CourierChatModal } from './CourierChatModal';
import { ReceiptModal } from './ReceiptModal';
import { useCurrency } from '../context/CurrencyContext';
import { useGoogleDrive } from '../context/GoogleDriveContext';
import { ProductArtwork } from './ProductArtwork';

interface DeliveryTrackingViewProps {
  orders: Order[];
  activeOrderId: string;
  onSelectOrder: (orderId: string) => void;
  onUpdateOrderStatus: (orderId: string, newStatus: OrderStatus) => void;
  onBackToCatalog: () => void;
}

export const DeliveryTrackingView: React.FC<DeliveryTrackingViewProps> = ({
  orders,
  activeOrderId,
  onSelectOrder,
  onUpdateOrderStatus,
  onBackToCatalog,
}) => {
  const { formatPrice } = useCurrency();
  const { saveReceipt, lastSavedFile } = useGoogleDrive();
  const [isSavingToDrive, setIsSavingToDrive] = useState(false);
  const [driveToast, setDriveToast] = useState<string | null>(null);

  const currentOrder = orders.find((o) => o.id === activeOrderId) || orders[0];

  const handleQuickDriveSave = async () => {
    if (!currentOrder) return;
    setIsSavingToDrive(true);
    setDriveToast(null);
    try {
      const file = await saveReceipt(currentOrder);
      setDriveToast(`Чек заказа ${currentOrder.orderNumber} сохранен на Google Диск!`);
      setTimeout(() => setDriveToast(null), 3500);
    } catch (e: any) {
      console.error(e);
      setDriveToast('Ошибка сохранения на Google Диск');
      setTimeout(() => setDriveToast(null), 3000);
    } finally {
      setIsSavingToDrive(false);
    }
  };

  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [phonePrompt, setPhonePrompt] = useState<string | null>(null);
  const [isAutoSimulating, setIsAutoSimulating] = useState(true);
  const [simulationSpeed, setSimulationSpeed] = useState<1 | 2 | 5>(1);
  const [liveTelemetry, setLiveTelemetry] = useState<LiveTelemetry | null>(null);

  const ATYRAU_ORIGINS = [
    { label: 'просп. Азаттык, 17 (Центр)', value: 'просп. Азаттык, 17' },
    { label: 'просп. Сатпаева, 19', value: 'просп. Сатпаева, 19' },
    { label: 'мкр. Авангард-3, 12', value: 'мкр. Авангард-3, 12' },
    { label: 'ул. Махамбета Утемисова, 116', value: 'ул. Махамбета Утемисова, 116' },
  ];

  const ATYRAU_DEST_PRESETS = [
    'просп. Сатпаева, 24',
    'мкр. Нурсая, 15',
    'ул. Махамбета Утемисова, 118',
    'мкр. Алмагуль, 8',
  ];

  const [pointAAddress, setPointAAddress] = useState<string>(ATYRAU_ORIGINS[0].value);
  const defaultPointB = currentOrder
    ? `${currentOrder.address.street}, ${currentOrder.address.house}`
    : 'просп. Сатпаева, 24';
  const [draftPointB, setDraftPointB] = useState<string>(defaultPointB);
  const [activePointB, setActivePointB] = useState<string>(defaultPointB);

  useEffect(() => {
    if (!currentOrder) return;
    const orderStreet = `${currentOrder.address.street}, ${currentOrder.address.house}`;
    setDraftPointB(orderStreet);
    setActivePointB(orderStreet);
  }, [currentOrder?.id, currentOrder?.address.street, currentOrder?.address.house]);

  // Status index helper
  const statusOrder: OrderStatus[] = [
    'accepted',
    'assembling',
    'picked_up',
    'on_the_way',
    'delivered',
  ];

  const currentStatusIndex = currentOrder
    ? statusOrder.indexOf(currentOrder.status)
    : 0;

  // Next step simulation handler
  const handleAdvanceStep = () => {
    if (!currentOrder) return;
    const nextIdx = (currentStatusIndex + 1) % statusOrder.length;
    onUpdateOrderStatus(currentOrder.id, statusOrder[nextIdx]);
  };

  const handleResetOrder = () => {
    if (!currentOrder) return;
    onUpdateOrderStatus(currentOrder.id, 'accepted');
    setIsAutoSimulating(true);
  };

  const onUpdateOrderStatusRef = useRef(onUpdateOrderStatus);
  onUpdateOrderStatusRef.current = onUpdateOrderStatus;

  // Pre-dispatch stage progression (accepted -> assembling -> picked_up),
  // after which TrackingMap drives continuous route movement -> on_the_way -> delivered.
  useEffect(() => {
    if (!isAutoSimulating || !currentOrder) return;
    if (currentOrder.status !== 'accepted' && currentOrder.status !== 'assembling') {
      return;
    }

    const orderId = currentOrder.id;
    const nextStatus: OrderStatus =
      currentOrder.status === 'accepted' ? 'assembling' : 'picked_up';
    const delayMs = Math.max(800, Math.round(2800 / simulationSpeed));
    const timer = setTimeout(() => {
      onUpdateOrderStatusRef.current(orderId, nextStatus);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [isAutoSimulating, simulationSpeed, currentOrder?.id, currentOrder?.status]);

  if (!currentOrder) {
    return (
      <div className="max-w-4xl mx-auto py-16 px-4 text-center">
        <div className="w-16 h-16 rounded-full bg-[#F3EDE2] border border-[#E5DEC9] text-[#6B746E] mx-auto flex items-center justify-center mb-4">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h2 className="font-serif text-2xl font-semibold text-[#143628]">
          У вас пока нет активных заказов
        </h2>
        <p className="text-sm text-[#5C665F] mt-2 max-w-md mx-auto">
          Соберите корзину из свежих продуктов, оплатите картой и отслеживайте курьера на живой карте.
        </p>
        <button
          type="button"
          onClick={onBackToCatalog}
          className="mt-6 px-6 py-3 rounded-xl bg-[#143628] text-[#FAF8F4] font-semibold text-sm hover:bg-[#1D4D39] transition"
        >
          Перейти в каталог продуктов
        </button>
      </div>
    );
  }

  const fullAddressStr = `Атырау, ${activePointB}${
    currentOrder.address.apartment ? `, кв. ${currentOrder.address.apartment}` : ''
  }`;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Banner / Order Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-3xl border border-[#E5DEC9]">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#F3EDE2] border border-[#E5DEC9] text-[#143628] flex items-center justify-center shrink-0">
            <Bike className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-serif text-xl font-semibold text-[#143628]">
                Заказ {currentOrder.orderNumber}
              </h1>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-lg border ${
                  currentOrder.status === 'delivered'
                    ? 'bg-[#F3EDE2] border-[#E5DEC9] text-[#143628]'
                    : 'bg-amber-50 border-amber-200 text-[#B45309]'
                }`}
              >
                {currentOrder.status === 'delivered'
                  ? 'Доставлен'
                  : currentOrder.status === 'on_the_way'
                  ? 'Курьер в пути'
                  : currentOrder.status === 'picked_up'
                  ? 'Передан курьеру'
                  : currentOrder.status === 'assembling'
                  ? 'Сборка заказа'
                  : 'Заказ принят'}
              </span>
            </div>
            <div className="text-xs text-[#6B746E] mt-0.5 tabular-nums">
              Оформлен {new Date(currentOrder.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Оплачено картой {currentOrder.paymentMethod.cardType.toUpperCase()} (•••• {currentOrder.paymentMethod.cardLast4})
            </div>
          </div>
        </div>

        {/* Order Selector (if more than 1 order) & Catalog return */}
        <div className="flex items-center gap-2 flex-wrap">
          {orders.length > 1 && (
            <select
              value={currentOrder.id}
              onChange={(e) => onSelectOrder(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[#E5DEC9] text-xs font-medium text-[#1C241E] bg-[#F3EDE2] focus:outline-none focus:border-[#143628]"
            >
              {orders.map((ord) => (
                <option key={ord.id} value={ord.id}>
                  {ord.orderNumber} ({ord.status === 'delivered' ? 'Доставлен' : 'В пути'})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setIsReceiptOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#FAF8F4] hover:bg-[#F3EDE2] border border-[#E5DEC9] text-[#1C241E] text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <FileText className="w-3.5 h-3.5 text-[#5C665F]" />
            <span>Кассовый чек</span>
          </button>

          <button
            type="button"
            onClick={handleQuickDriveSave}
            disabled={isSavingToDrive}
            className="px-3.5 py-2 rounded-xl bg-[#F3EDE2] hover:bg-[#EAE1D0] text-[#143628] text-xs font-semibold flex items-center gap-1.5 transition border border-[#E5DEC9] disabled:opacity-50"
            title="Сохранить кассовый чек на Google Диск"
          >
            {isSavingToDrive ? (
              <Loader2 className="w-3.5 h-3.5 text-[#143628] animate-spin" />
            ) : (
              <HardDrive className="w-3.5 h-3.5 text-[#D97706]" />
            )}
            <span>В Google Диск</span>
          </button>

          <button
            type="button"
            onClick={onBackToCatalog}
            className="px-3.5 py-2 rounded-xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>В каталог</span>
          </button>
        </div>
      </div>

      {/* Google Drive action notification */}
      {driveToast && (
        <div className="p-3 bg-[#143628] text-[#FAF8F4] text-xs font-medium rounded-2xl flex items-center justify-between shadow-lg border border-[#1D4D39]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#E59220] shrink-0" />
            <span>{driveToast}</span>
          </div>
          {lastSavedFile?.webViewLink && (
            <a
              href={lastSavedFile.webViewLink}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#E59220] hover:text-white font-bold underline flex items-center gap-1 text-[11px]"
            >
              <span>Открыть</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {/* Main Grid: Map & Live Tracking (Left) + Details & Courier (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Interactive Map & Step Progress */}
        <div className="lg:col-span-7 space-y-6">
          {/* Interactive Google Map */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#E5DEC9] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#143628] uppercase tracking-wider">
                <MapPin className="w-4 h-4 text-[#D97706]" />
                <span>г. Атырау · Маршрут от точки А до Б</span>
                {liveTelemetry?.isMoving && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 normal-case tracking-normal">
                    Live GPS
                  </span>
                )}
              </div>
              <div className="text-xs text-[#6B746E] tabular-nums">
                {currentOrder.status === 'delivered' ? (
                  <span className="font-bold text-[#143628]">Заказ доставлен</span>
                ) : liveTelemetry && (currentOrder.status === 'picked_up' || currentOrder.status === 'on_the_way') ? (
                  <>
                    До прибытия:{' '}
                    <span className="font-bold text-[#143628]">
                      {Math.floor(liveTelemetry.remainingSeconds / 60) > 0
                        ? `${Math.floor(liveTelemetry.remainingSeconds / 60)} мин ${String(
                            liveTelemetry.remainingSeconds % 60
                          ).padStart(2, '0')} сек`
                        : `${liveTelemetry.remainingSeconds} сек`}
                    </span>
                  </>
                ) : (
                  <>
                    Расчетное время:{' '}
                    <span className="font-bold text-[#143628]">{currentOrder.estimatedDeliveryTime}</span>
                  </>
                )}
              </div>
            </div>

            {/* Interactive A -> B Route Picker in Atyrau */}
            <div className="p-3 rounded-2xl bg-[#FAF8F4] border border-[#E5DEC9] space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#143628] mb-1">
                    <span className="w-4 h-4 rounded-full bg-[#143628] text-[#E59220] text-[10px] font-black inline-flex items-center justify-center">
                      А
                    </span>
                    <span>Откуда (г. Атырау):</span>
                  </label>
                  <select
                    value={pointAAddress}
                    onChange={(e) => setPointAAddress(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-[#E5DEC9] text-xs font-medium text-[#1C241E] focus:outline-none focus:border-[#143628]"
                  >
                    {ATYRAU_ORIGINS.map((orig) => (
                      <option key={orig.value} value={orig.value}>
                        {orig.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#143628] mb-1">
                    <span className="w-4 h-4 rounded-full bg-[#D97706] text-white text-[10px] font-black inline-flex items-center justify-center">
                      Б
                    </span>
                    <span>Куда (г. Атырау):</span>
                  </label>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (draftPointB.trim()) {
                        setActivePointB(draftPointB.trim());
                      }
                    }}
                    className="flex gap-1.5"
                  >
                    <input
                      type="text"
                      value={draftPointB}
                      onChange={(e) => setDraftPointB(e.target.value)}
                      placeholder="ул. / просп. в г. Атырау"
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white border border-[#E5DEC9] text-xs text-[#1C241E] focus:outline-none focus:border-[#143628]"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1.5 rounded-xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] text-[11px] font-semibold shrink-0 transition"
                    >
                      А → Б
                    </button>
                  </form>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[10px] text-[#6B746E] font-medium">Быстрые адреса (Б):</span>
                {ATYRAU_DEST_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setDraftPointB(preset);
                      setActivePointB(preset);
                    }}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border transition ${
                      activePointB === preset
                        ? 'bg-[#143628] text-[#FAF8F4] border-[#143628]'
                        : 'bg-white text-[#5C665F] border-[#E5DEC9] hover:border-[#143628]/40'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <TrackingMap
              orderId={currentOrder.id}
              status={currentOrder.status}
              originAddress={pointAAddress}
              address={fullAddressStr}
              courierName={currentOrder.courier.name}
              vehicle={currentOrder.courier.vehicle}
              courierRating={currentOrder.courier.rating}
              minutesLeft={currentOrder.status === 'delivered' ? 0 : currentOrder.estimatedMinutesLeft}
              isLiveSimActive={isAutoSimulating}
              simulationSpeed={simulationSpeed}
              onToggleLiveSim={() => setIsAutoSimulating((prev) => !prev)}
              onChangeSimulationSpeed={setSimulationSpeed}
              onUpdateOrderStatus={(nextStatus) => onUpdateOrderStatus(currentOrder.id, nextStatus)}
              onTelemetryChange={setLiveTelemetry}
            />

            {/* Simulation / Demo Controls Bar */}
            <div className="pt-2 border-t border-[#F0E9D8] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-[#5C665F]">
                <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                <span className="font-medium text-[#1C241E]">Управление маршрутом:</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center bg-[#F3EDE2] border border-[#E5DEC9] rounded-lg p-0.5 sm:hidden">
                  {([1, 2, 5] as const).map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      onClick={() => setSimulationSpeed(mult)}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold transition ${
                        simulationSpeed === mult
                          ? 'bg-[#143628] text-[#FAF8F4]'
                          : 'text-[#5C665F] hover:text-[#143628]'
                      }`}
                    >
                      {mult}×
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAdvanceStep}
                  className="px-3 py-1.5 rounded-lg bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] font-semibold text-xs flex items-center gap-1 transition"
                >
                  <span>Следующий статус</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsAutoSimulating((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-lg font-semibold text-xs flex items-center gap-1 transition border ${
                    isAutoSimulating && currentOrder.status !== 'delivered'
                      ? 'bg-[#D97706] text-white border-[#D97706]'
                      : 'bg-[#FAF8F4] hover:bg-[#F3EDE2] text-[#1C241E] border-[#E5DEC9]'
                  }`}
                >
                  <Play className="w-3 h-3" />
                  <span>
                    {isAutoSimulating && currentOrder.status !== 'delivered'
                      ? 'Пауза'
                      : 'Движение'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleResetOrder}
                  className="p-1.5 rounded-lg text-[#6B746E] hover:text-[#143628] hover:bg-[#F3EDE2] transition"
                  title="Сбросить статус в начало"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Stepper: 5 stages of grocery delivery */}
          <div className="bg-white rounded-3xl p-5 border border-[#E5DEC9]">
            <h3 className="font-serif text-base font-semibold text-[#143628] mb-4 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#D97706]" />
              <span>Статусы выполнения заказа</span>
            </h3>

            <div className="space-y-4">
              {currentOrder.stages.map((stage, idx) => {
                const isPassed = idx <= currentStatusIndex;
                const isCurrent = idx === currentStatusIndex;

                return (
                  <div key={stage.status} className="flex gap-4 items-start relative">
                    {/* Vertical connecting line */}
                    {idx < currentOrder.stages.length - 1 && (
                      <div
                        className={`absolute left-4 top-8 -bottom-2 w-0.5 transition-colors duration-500 ${
                          idx < currentStatusIndex ? 'bg-[#143628]' : 'bg-[#E5DEC9]'
                        }`}
                      />
                    )}

                    {/* Step Icon */}
                    <div
                      className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all ${
                        isPassed
                          ? 'bg-[#143628] text-[#FAF8F4] ring-4 ring-[#F3EDE2]'
                          : 'bg-[#F3EDE2] text-[#7A837C]'
                      }`}
                    >
                      {isPassed ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : (
                        <span className="text-xs font-bold tabular-nums">{idx + 1}</span>
                      )}
                    </div>

                    {/* Stage details */}
                    <div className="flex-1 pb-2">
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-bold text-[#1C241E] flex items-center gap-2">
                          <span>{stage.label}</span>
                          {isCurrent && (
                            <span className="w-2 h-2 rounded-full bg-[#D97706]" />
                          )}
                        </div>
                        <span className="text-[11px] text-[#6B746E] tabular-nums">
                          {isPassed ? stage.time : 'Ожидание'}
                        </span>
                      </div>
                      <p className="text-xs text-[#5C665F] mt-0.5 leading-relaxed">
                        {stage.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Courier Card & Order Breakdown */}
        <div className="lg:col-span-5 space-y-6">
          {/* Courier Card */}
          <div className="bg-white rounded-3xl p-5 border border-[#E5DEC9] space-y-4">
            <div className="text-xs font-bold text-[#143628] uppercase tracking-wider">
              Ваш курьер
            </div>

            <div className="flex items-center gap-3.5">
              <img
                src={currentOrder.courier.photo}
                alt={currentOrder.courier.name}
                className="w-14 h-14 rounded-2xl object-cover border-2 border-[#143628] shrink-0"
              />
              <div className="flex-1 min-w-0">
                <div className="font-bold text-[#1C241E] text-sm truncate">
                  {currentOrder.courier.name}
                </div>
                <div className="text-xs text-[#6B746E] flex items-center gap-1.5 mt-0.5 tabular-nums">
                  <span className="text-[#D97706] font-bold">★ {currentOrder.courier.rating}</span>
                  <span className="text-[#DDD4C1]">·</span>
                  <span>{currentOrder.courier.reviewsCount} отзывов</span>
                </div>
                <div className="text-[11px] text-[#143628] font-medium mt-1">
                  Транспорт: {currentOrder.courier.vehicle}
                </div>
              </div>
            </div>

            {/* Courier quick action buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPhonePrompt(`Звонок курьеру ${currentOrder.courier.name}: ${currentOrder.courier.phone}`)}
                className="py-2.5 px-3 rounded-xl bg-[#FAF8F4] hover:bg-[#F3EDE2] border border-[#E5DEC9] text-[#1C241E] text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <Phone className="w-3.5 h-3.5 text-[#143628]" />
                <span>Позвонить</span>
              </button>

              <button
                type="button"
                onClick={() => setIsChatOpen(true)}
                className="py-2.5 px-3 rounded-xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Чат с курьером</span>
              </button>
            </div>

            {phonePrompt && (
              <div className="p-2.5 rounded-xl bg-[#F3EDE2] border border-[#E5DEC9] text-[#143628] text-xs flex items-center justify-between">
                <span>{phonePrompt}</span>
                <button
                  type="button"
                  onClick={() => setPhonePrompt(null)}
                  className="text-[#6B746E] hover:text-[#143628] text-xs ml-2"
                >
                  ✕
                </button>
              </div>
            )}
          </div>

          {/* Delivery Address & Notes */}
          <div className="bg-white rounded-3xl p-5 border border-[#E5DEC9] space-y-3">
            <div className="text-xs font-bold text-[#143628] uppercase tracking-wider">
              Детали доставки
            </div>

            <div className="text-xs space-y-2 text-[#5C665F]">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-[#1C241E]">{fullAddressStr}</div>
                  <div className="text-[11px] text-[#6B746E] mt-0.5 tabular-nums">
                    Подъезд: {currentOrder.address.entrance || '1'} · Этаж: {currentOrder.address.floor || '1'} · Домофон: {currentOrder.address.intercom || '—'}
                  </div>
                </div>
              </div>

              {currentOrder.address.comment && (
                <div className="p-2.5 rounded-xl bg-[#FAF8F4] border border-[#E5DEC9] text-[#1C241E] text-[11px] italic">
                  «{currentOrder.address.comment}»
                </div>
              )}

              {currentOrder.ecoPackage && (
                <div className="flex items-center gap-1.5 text-[11px] text-[#143628] font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#143628]" />
                  <span>Упаковано в сертифицированный эко-крафт пакет</span>
                </div>
              )}
            </div>
          </div>

          {/* Order Items Breakdown */}
          <div className="bg-white rounded-3xl p-5 border border-[#E5DEC9] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#143628] uppercase tracking-wider tabular-nums">
                Состав заказа ({currentOrder.items.reduce((s, i) => s + i.quantity, 0)} шт)
              </span>
              <span className="text-xs font-bold text-[#143628] tabular-nums">
                {formatPrice(currentOrder.total)}
              </span>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-2.5 pr-1 divide-y divide-[#F0E9D8]">
              {currentOrder.items.map((item, idx) => (
                <div key={idx} className="flex items-center gap-3 pt-2 first:pt-0">
                  <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-[#F3EDE2] border border-[#E5DEC9]">
                    <ProductArtwork product={item.product} variant="thumb" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-medium text-[#1C241E] truncate">
                      {item.product.name}
                    </div>
                    <div className="text-[10px] text-[#6B746E] tabular-nums">
                      {item.quantity} шт × {formatPrice(item.product.price)}
                    </div>
                  </div>
                  <div className="text-xs font-bold text-[#143628] tabular-nums">
                    {formatPrice(item.product.price * item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            {/* Financial summary */}
            <div className="pt-3 border-t border-[#E5DEC9] space-y-1.5 text-xs text-[#5C665F]">
              <div className="flex justify-between">
                <span>Товары:</span>
                <span className="tabular-nums font-medium text-[#1C241E]">{formatPrice(currentOrder.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Доставка:</span>
                <span className={`tabular-nums ${currentOrder.deliveryFee === 0 ? 'text-[#143628] font-medium' : ''}`}>
                  {currentOrder.deliveryFee === 0 ? 'Бесплатно' : formatPrice(currentOrder.deliveryFee)}
                </span>
              </div>
              {currentOrder.discount > 0 && (
                <div className="flex justify-between text-[#D97706] font-medium">
                  <span>Скидка:</span>
                  <span className="tabular-nums">-{formatPrice(currentOrder.discount)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-[#1C241E] pt-1.5 border-t border-[#E5DEC9] text-sm">
                <span>Оплачено:</span>
                <span className="text-[#143628] tabular-nums">{formatPrice(currentOrder.total)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Courier Chat Modal */}
      <CourierChatModal
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        courier={currentOrder.courier}
      />

      {/* Fiscal Receipt Modal */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        order={currentOrder}
      />
    </div>
  );
};
