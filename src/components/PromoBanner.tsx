import React from 'react';
import { ArrowRight, Percent } from 'lucide-react';
import heroEditorialImg from '../assets/images/hero_gastro_editorial_1796659946570.jpg';
import { useCurrency } from '../context/CurrencyContext';

interface PromoBannerProps {
  onExploreCatalog?: () => void;
  onShowDiscounts?: () => void;
}

export const PromoBanner: React.FC<PromoBannerProps> = ({
  onExploreCatalog,
  onShowDiscounts,
}) => {
  const { formatPrice } = useCurrency();
  return (
    <section
      aria-label="Сезонное предложение ГастроМаркет"
      className="grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-3xl overflow-hidden border border-[#E5DEC9] bg-[#FAF8F4]"
    >
      {/* Editorial Copy Column */}
      <div className="lg:col-span-6 p-6 sm:p-9 lg:p-10 flex flex-col justify-between bg-[#F6F1E7]">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4D39] mb-3">
            <span>Сезонная лавка</span>
            <span aria-hidden="true">·</span>
            <span>Доставка за 15–30 минут</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#143628] leading-[1.12] tracking-tight text-balance">
            Свежие фермерские продукты к вашему столу
          </h1>

          <p className="text-sm sm:text-[15px] text-[#4A554E] leading-relaxed mt-3.5 max-w-lg">
            Отборные овощи и фрукты, ремесленный хлеб, сыры и охлаждённая кулинария в термосумках. Оплата картой по 3D-Secure и живое отслеживание курьера.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExploreCatalog}
              className="px-5 py-3 rounded-xl bg-[#143628] hover:bg-[#1D4D39] active:scale-[0.99] text-[#FAF8F4] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition whitespace-nowrap"
            >
              <span>Смотреть каталог</span>
              <ArrowRight className="w-4 h-4 text-[#E59220]" />
            </button>

            <button
              type="button"
              onClick={onShowDiscounts}
              className="px-4 py-3 rounded-xl bg-white hover:bg-[#FAF8F4] border border-[#DDD4C1] hover:border-[#143628]/40 text-[#143628] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition whitespace-nowrap"
            >
              <Percent className="w-3.5 h-3.5 text-[#D97706]" />
              <span>Товары со скидкой</span>
            </button>
          </div>
        </div>

        {/* Hairline Service Facts */}
        <div className="mt-7 pt-5 border-t border-[#E2D9C7] grid grid-cols-3 gap-4">
          <div>
            <div className="text-sm font-bold text-[#143628] tabular-nums">15–30 мин</div>
            <div className="text-[11px] text-[#5C665F] mt-0.5">Термосумки до двери</div>
          </div>
          <div>
            <div className="text-sm font-bold text-[#143628]">3D-Secure 2.0</div>
            <div className="text-[11px] text-[#5C665F] mt-0.5">Visa, Mastercard, Kaspi</div>
          </div>
          <div>
            <div className="text-sm font-bold text-[#143628]">Маршрут по Атырау</div>
            <div className="text-[11px] text-[#5C665F] mt-0.5">От точки А до точки Б</div>
          </div>
        </div>
      </div>

      {/* Editorial Photography Column */}
      <div className="lg:col-span-6 relative min-h-[240px] sm:min-h-[300px] lg:min-h-full bg-[#E5DEC9]">
        <img
          src={heroEditorialImg}
          alt="Свежий ремесленный хлеб на закваске, спелый инжир, томаты черри, авокадо и цитрусы на светлом каменном столе"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0E261C]/80 via-[#0E261C]/15 to-transparent pointer-events-none" />
        <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-2 text-[#FAF8F4]">
          <div>
            <div className="text-xs text-[#F3D59B] font-semibold">
              Утренний отбор · Бесплатно по Атырау от {formatPrice(1200)}
            </div>
            <div className="text-sm font-semibold mt-0.5">
              Промокод СВЕЖО даёт скидку 15% в корзине
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
