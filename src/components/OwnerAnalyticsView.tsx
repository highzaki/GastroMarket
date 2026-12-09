import React, { useState, useEffect, useCallback, useMemo } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  BarChart3,
  Download,
  RefreshCw,
  Search,
  Package,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Check,
  Plus,
  LogIn,
} from 'lucide-react';
import type { Product, WeeklyAnalyticsPayload } from '../types';
import { CATEGORIES } from '../data/catalogData';
import { useCurrency } from '../context/CurrencyContext';
import { fetchWeeklyAnalytics } from '../services/storeApi';
import { ProductArtwork } from './ProductArtwork';

interface OwnerAnalyticsViewProps {
  authUser: User | null;
  products: Product[];
  onSignInAccount: () => void;
  onBackToCatalog: () => void;
  onUpdateProductStock: (productId: string, stockQuantity: number) => Promise<void>;
}

const CATEGORY_LABEL_MAP = new Map<string, string>(
  CATEGORIES.map((c) => [c.id, c.label])
);

function formatDeltaPercent(current: number, previous: number | null): string | null {
  if (previous === null || previous === 0) return null;
  const diff = Math.round(((current - previous) / previous) * 100);
  return diff >= 0 ? `+${diff}%` : `${diff}%`;
}

export const OwnerAnalyticsView: React.FC<OwnerAnalyticsViewProps> = ({
  authUser,
  products,
  onSignInAccount,
  onBackToCatalog,
  onUpdateProductStock,
}) => {
  const { formatPrice, currency, currencyConfig } = useCurrency();

  const [analytics, setAnalytics] = useState<WeeklyAnalyticsPayload | null>(null);
  const [selectedWeekStart, setSelectedWeekStart] = useState<string | undefined>(undefined);
  const [chartMetric, setChartMetric] = useState<'revenue' | 'orders'>('revenue');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Inventory table filters and inline edit state
  const [stockSearch, setStockSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [draftQuantities, setDraftQuantities] = useState<Record<string, string>>({});
  const [savingProductId, setSavingProductId] = useState<string | null>(null);

  const loadAnalytics = useCallback(
    async (weekStart?: string) => {
      if (!authUser) return;
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const data = await fetchWeeklyAnalytics(weekStart);
        setAnalytics(data);
        setSelectedWeekStart(data.selectedWeekStart);
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Не удалось загрузить статистику.'
        );
      } finally {
        setIsLoading(false);
      }
    },
    [authUser]
  );

  useEffect(() => {
    if (authUser) {
      loadAnalytics(selectedWeekStart);
    } else {
      setAnalytics(null);
    }
  }, [authUser, selectedWeekStart, loadAnalytics]);

  const handleExportCsv = () => {
    if (!analytics) return;

    const convertPrice = (amountRub: number) => {
      const converted = amountRub * currencyConfig.rate;
      return currency === 'USD'
        ? converted.toFixed(2)
        : String(Math.round(converted));
    };

    const escapeCsv = (value: string | number) => {
      const str = String(value);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const rows: string[] = [
      [
        'Неделя',
        'ID товара',
        'Название товара',
        'Категория',
        'Продано за неделю (шт)',
        `Выручка (${currency})`,
        'Текущий остаток на складе',
        'Наличие',
      ]
        .map(escapeCsv)
        .join(';'),
    ];

    if (analytics.topProducts.length === 0) {
      rows.push(
        [
          analytics.selectedWeekSummary.weekLabel,
          '—',
          'Продаж за выбранную неделю нет',
          '—',
          0,
          0,
          '—',
          '—',
        ]
          .map(escapeCsv)
          .join(';')
      );
    } else {
      for (const item of analytics.topProducts) {
        rows.push(
          [
            analytics.selectedWeekSummary.weekLabel,
            item.productId,
            item.name,
            item.categoryLabel,
            item.unitsSold,
            convertPrice(item.revenue),
            item.stockQuantity,
            item.inStock ? 'В наличии' : 'Нет в наличии',
          ]
            .map(escapeCsv)
            .join(';')
        );
      }
    }

    rows.push('');
    rows.push(
      [
        'Итого за неделю',
        analytics.selectedWeekSummary.weekLabel,
        `Заказов: ${analytics.selectedWeekSummary.ordersCount}`,
        `Средний чек: ${convertPrice(analytics.selectedWeekSummary.averageOrderValue)} ${currency}`,
        analytics.selectedWeekSummary.unitsSold,
        convertPrice(analytics.selectedWeekSummary.revenue),
        '',
        '',
      ]
        .map(escapeCsv)
        .join(';')
    );

    const bom = '\uFEFF';
    const blob = new Blob([bom + rows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `gastromarket-sales-${analytics.selectedWeekStart}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSaveStock = async (product: Product, targetQty: number) => {
    const cleanQty = Math.max(0, Math.min(10000, Math.floor(targetQty)));
    setSavingProductId(product.id);
    try {
      await onUpdateProductStock(product.id, cleanQty);
      setDraftQuantities((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      await loadAnalytics(selectedWeekStart);
    } finally {
      setSavingProductId(null);
    }
  };

  const filteredInventory = useMemo(() => {
    return products.filter((p) => {
      const qty = p.stockQuantity ?? 0;
      if (stockFilter === 'low' && !(qty > 0 && qty <= 5)) return false;
      if (stockFilter === 'out' && !(qty <= 0 || !p.inStock)) return false;

      if (stockSearch.trim()) {
        const q = stockSearch.trim().toLowerCase();
        const catLabel = (CATEGORY_LABEL_MAP.get(p.category) ?? p.category).toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          catLabel.includes(q) ||
          p.origin.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [products, stockFilter, stockSearch]);

  const inventoryCounts = useMemo(() => {
    const low = products.filter((p) => {
      const qty = p.stockQuantity ?? 0;
      return qty > 0 && qty <= 5;
    }).length;
    const out = products.filter((p) => {
      const qty = p.stockQuantity ?? 0;
      return qty <= 0 || !p.inStock;
    }).length;
    return { all: products.length, low, out };
  }, [products]);

  if (!authUser) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="max-w-lg mx-auto bg-white border border-[#E5DEC9] rounded-2xl p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#F3EDE2] text-[#143628] border border-[#E5DEC9] flex items-center justify-center mx-auto mb-4">
            <BarChart3 className="w-6 h-6" />
          </div>
          <h1 className="font-serif text-2xl font-semibold text-[#143628]">
            Кабинет владельца магазина
          </h1>
          <p className="text-sm text-[#5C665F] mt-2 leading-relaxed">
            Войдите через Google-аккаунт, чтобы просматривать статистику продаж за каждую неделю, скачивать отчёты в CSV и управлять остатками товаров.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={onSignInAccount}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] text-sm font-semibold inline-flex items-center justify-center gap-2 transition whitespace-nowrap"
            >
              <LogIn className="w-4 h-4 text-[#E59220]" />
              <span>Войти через Google</span>
            </button>
            <button
              type="button"
              onClick={onBackToCatalog}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#F3EDE2] hover:bg-[#E5DEC9] text-[#143628] text-sm font-semibold transition whitespace-nowrap"
            >
              Вернуться в каталог
            </button>
          </div>
        </div>
      </div>
    );
  }

  const maxChartValue = analytics
    ? Math.max(
        1,
        ...analytics.weeks.map((w) =>
          chartMetric === 'revenue' ? w.revenue : w.ordersCount
        )
      )
    : 1;

  const revenueDelta = analytics
    ? formatDeltaPercent(
        analytics.selectedWeekSummary.revenue,
        analytics.previousWeekSummary?.revenue ?? null
      )
    : null;

  const ordersDelta = analytics
    ? formatDeltaPercent(
        analytics.selectedWeekSummary.ordersCount,
        analytics.previousWeekSummary?.ordersCount ?? null
      )
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E5DEC9]">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5C665F] hover:text-[#143628] transition mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Вернуться в каталог</span>
          </button>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#143628] tracking-tight">
            Еженедельная статистика и склад
          </h1>
          <div className="flex items-center gap-2 text-xs text-[#5C665F] flex-wrap">
            <span>Учёт продаж по календарным неделям</span>
            <span aria-hidden="true">·</span>
            <span>Валюта отчёта: {currencyConfig.label}</span>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          {analytics && (
            <select
              value={analytics.selectedWeekStart}
              onChange={(e) => setSelectedWeekStart(e.target.value)}
              aria-label="Выбор недели"
              className="h-10 px-3 rounded-xl bg-white border border-[#E5DEC9] text-xs font-semibold text-[#143628] focus:outline-none focus:border-[#143628]"
            >
              {analytics.weeks
                .slice()
                .reverse()
                .map((w, idx) => (
                  <option key={w.weekStart} value={w.weekStart}>
                    {idx === 0 ? `Текущая: ${w.weekLabel}` : w.weekLabel}
                  </option>
                ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => loadAnalytics(selectedWeekStart)}
            disabled={isLoading}
            className="h-10 px-3.5 rounded-xl bg-white hover:bg-[#F3EDE2] border border-[#E5DEC9] text-[#143628] text-xs font-semibold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Обновить</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!analytics}
            className="h-10 px-4 rounded-xl bg-[#143628] hover:bg-[#1D4D39] disabled:bg-[#E5DEC9] disabled:text-[#7A837C] text-[#FAF8F4] text-xs font-semibold inline-flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-[#E59220]" />
            <span>Скачать отчёт (CSV)</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between gap-4">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => loadAnalytics(selectedWeekStart)}
            className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-xs font-semibold hover:bg-rose-100 transition whitespace-nowrap shrink-0"
          >
            Повторить
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading && !analytics ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-28 bg-white border border-slate-200 rounded-2xl p-5 animate-pulse"
              />
            ))}
          </div>
          <div className="h-72 bg-white border border-slate-200 rounded-2xl p-6 animate-pulse" />
        </div>
      ) : analytics ? (
        <>
          {/* 4-Column KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5">
              <div className="text-xs font-medium text-[#5C665F]">
                Выручка за неделю
              </div>
              <div className="text-2xl font-extrabold text-[#143628] mt-1.5 tabular-nums">
                {formatPrice(analytics.selectedWeekSummary.revenue)}
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-xs text-[#5C665F] tabular-nums">
                {revenueDelta ? (
                  <>
                    {revenueDelta.startsWith('-') ? (
                      <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
                    ) : (
                      <TrendingUp className="w-3.5 h-3.5 text-[#1D4D39]" />
                    )}
                    <span
                      className={
                        revenueDelta.startsWith('-')
                          ? 'font-semibold text-rose-700'
                          : 'font-semibold text-[#143628]'
                      }
                    >
                      {revenueDelta}
                    </span>
                    <span>к прошлой неделе</span>
                  </>
                ) : (
                  <span>Неделя {analytics.selectedWeekSummary.weekLabel}</span>
                )}
              </div>
            </div>

            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5">
              <div className="text-xs font-medium text-[#5C665F]">
                Оформлено заказов
              </div>
              <div className="text-2xl font-extrabold text-[#143628] mt-1.5 tabular-nums">
                {analytics.selectedWeekSummary.ordersCount}
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs text-[#5C665F] tabular-nums">
                <span>
                  Средний чек:{' '}
                  <strong className="text-[#1C241E]">
                    {formatPrice(analytics.selectedWeekSummary.averageOrderValue)}
                  </strong>
                </span>
                {ordersDelta && (
                  <span className="text-[#7A837C]">({ordersDelta})</span>
                )}
              </div>
            </div>

            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5">
              <div className="text-xs font-medium text-[#5C665F]">
                Продано товаров
              </div>
              <div className="text-2xl font-extrabold text-[#143628] mt-1.5 tabular-nums">
                {analytics.selectedWeekSummary.unitsSold} шт.
              </div>
              <div className="mt-2 text-xs text-[#5C665F] tabular-nums">
                Активных категорий: {analytics.categoryBreakdown.length}
              </div>
            </div>

            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5">
              <div className="text-xs font-medium text-[#5C665F]">
                Состояние склада
              </div>
              <div className="text-2xl font-extrabold text-[#143628] mt-1.5 tabular-nums">
                {analytics.outOfStockCount > 0 ? (
                  <span className="text-rose-700">
                    {analytics.outOfStockCount} нет в наличии
                  </span>
                ) : (
                  <span className="text-[#143628]">Всё в наличии</span>
                )}
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-xs text-[#5C665F] tabular-nums">
                {analytics.lowStockCount > 0 && (
                  <AlertTriangle className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                )}
                <span>Заканчивается (≤5 шт.): {analytics.lowStockCount}</span>
              </div>
            </div>
          </div>

          {/* Weekly Bar Chart */}
          <div className="bg-white border border-[#E5DEC9] rounded-2xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#143628]">
                  Динамика продаж по неделям
                </h2>
                <p className="text-xs text-[#5C665F] mt-0.5">
                  Нажмите на столбец недели, чтобы просмотреть рейтинг товаров за этот период
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DEC9] rounded-xl self-start">
                <button
                  type="button"
                  onClick={() => setChartMetric('revenue')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    chartMetric === 'revenue'
                      ? 'bg-white text-[#143628] border border-[#DDD4C1]'
                      : 'text-[#5C665F] hover:text-[#143628]'
                  }`}
                >
                  Выручка
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric('orders')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    chartMetric === 'orders'
                      ? 'bg-white text-[#143628] border border-[#DDD4C1]'
                      : 'text-[#5C665F] hover:text-[#143628]'
                  }`}
                >
                  Заказы
                </button>
              </div>
            </div>

            <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-56 pt-6 border-b border-[#E5DEC9] pb-2">
              {analytics.weeks.slice(-6).map((week) => {
                const value =
                  chartMetric === 'revenue' ? week.revenue : week.ordersCount;
                const heightPercent =
                  value === 0 ? 4 : Math.max(10, Math.round((value / maxChartValue) * 100));
                const isSelected = week.weekStart === analytics.selectedWeekStart;

                return (
                  <button
                    key={week.weekStart}
                    type="button"
                    onClick={() => setSelectedWeekStart(week.weekStart)}
                    className="group flex flex-col items-center justify-end h-full focus:outline-none"
                  >
                    <span
                      className={`text-[11px] font-bold mb-1.5 tabular-nums transition-colors ${
                        isSelected
                          ? 'text-[#143628]'
                          : 'text-[#6B746E] group-hover:text-[#143628]'
                      }`}
                    >
                      {chartMetric === 'revenue'
                        ? formatPrice(week.revenue)
                        : `${week.ordersCount} зак.`}
                    </span>
                    <div className="w-full max-w-[68px] flex-1 flex items-end justify-center">
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full rounded-t-xl transition-all duration-200 ${
                          isSelected
                            ? 'bg-[#143628]'
                            : 'bg-[#E5DEC9] group-hover:bg-[#D97706]'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-6 gap-2 sm:gap-4 pt-2.5 text-center">
              {analytics.weeks.slice(-6).map((week) => {
                const isSelected = week.weekStart === analytics.selectedWeekStart;
                return (
                  <button
                    key={week.weekStart}
                    type="button"
                    onClick={() => setSelectedWeekStart(week.weekStart)}
                    className={`text-[11px] sm:text-xs tabular-nums truncate ${
                      isSelected
                        ? 'font-bold text-[#143628]'
                        : 'font-medium text-[#6B746E] hover:text-[#143628]'
                    }`}
                  >
                    {week.weekLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2-Column Rankings for Selected Week */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Top Products Table */}
            <div className="lg:col-span-2 bg-white border border-[#E5DEC9] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5DEC9] flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-semibold text-[#143628]">
                    Топ товаров за неделю
                  </h2>
                  <p className="text-xs text-[#6B746E]">
                    Период: {analytics.selectedWeekSummary.weekLabel}
                  </p>
                </div>
                <span className="text-xs font-semibold text-[#6B746E] tabular-nums">
                  {analytics.topProducts.length} поз.
                </span>
              </div>

              {analytics.topProducts.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#6B746E]">
                  За выбранную неделю продаж пока не зафиксировано.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5DEC9] bg-[#F6F1E7] text-[11px] font-semibold text-[#5C665F]">
                        <th className="py-2.5 px-4">Товар</th>
                        <th className="py-2.5 px-3">Категория</th>
                        <th className="py-2.5 px-3 text-right">Продано</th>
                        <th className="py-2.5 px-3 text-right">Выручка</th>
                        <th className="py-2.5 px-4 text-right">Остаток</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0E9D8] text-xs">
                      {analytics.topProducts.map((item) => (
                        <tr key={item.productId} className="hover:bg-[#FAF8F4] transition-colors">
                          <td className="py-2.5 px-4 font-semibold text-[#1C241E]">
                            {item.name}
                          </td>
                          <td className="py-2.5 px-3 text-[#6B746E]">
                            {item.categoryLabel}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#1C241E] tabular-nums">
                            {item.unitsSold} шт.
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-[#143628] tabular-nums">
                            {formatPrice(item.revenue)}
                          </td>
                          <td className="py-2.5 px-4 text-right tabular-nums">
                            {!item.inStock || item.stockQuantity <= 0 ? (
                              <span className="font-semibold text-rose-700">
                                Нет в наличии
                              </span>
                            ) : item.stockQuantity <= 5 ? (
                              <span className="font-semibold text-[#B45309]">
                                Мало ({item.stockQuantity})
                              </span>
                            ) : (
                              <span className="text-[#5C665F]">
                                {item.stockQuantity} шт.
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Category Breakdown */}
            <div className="bg-white border border-[#E5DEC9] rounded-2xl p-5 flex flex-col">
              <div className="mb-4">
                <h2 className="font-serif text-lg font-semibold text-[#143628]">
                  Продажи по категориям
                </h2>
                <p className="text-xs text-[#6B746E]">
                  Доля в выручке за {analytics.selectedWeekSummary.weekLabel}
                </p>
              </div>

              {analytics.categoryBreakdown.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-sm text-[#6B746E] py-8">
                  Нет данных за выбранную неделю
                </div>
              ) : (
                <div className="space-y-3.5">
                  {analytics.categoryBreakdown.map((cat) => (
                    <div key={cat.category} className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#1C241E] truncate">
                          {cat.categoryLabel}
                        </span>
                        <span className="font-bold text-[#143628] tabular-nums shrink-0">
                          {formatPrice(cat.revenue)} · {cat.sharePercent}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-[#F3EDE2] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#143628] rounded-full"
                          style={{ width: `${Math.max(4, cat.sharePercent)}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-[#6B746E] tabular-nums">
                        Продано: {cat.unitsSold} шт.
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Inventory & Restock Management Table */}
          <div className="bg-white border border-[#E5DEC9] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E5DEC9] flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Package className="w-5 h-5 text-[#143628] shrink-0" />
                <div>
                  <h2 className="font-serif text-lg font-semibold text-[#143628]">
                    Управление остатками товаров в базе
                  </h2>
                  <p className="text-xs text-[#6B746E]">
                    Остатки списываются автоматически при каждой покупке и пополняются здесь
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#7A837C] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={stockSearch}
                    onChange={(e) => setStockSearch(e.target.value)}
                    placeholder="Поиск товара..."
                    className="h-9 pl-8 pr-3 rounded-xl bg-[#F3EDE2] border border-[#E5DEC9] text-xs text-[#1C241E] placeholder:text-[#7A837C] focus:outline-none focus:border-[#143628] focus:bg-white w-full sm:w-52"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#F3EDE2] border border-[#E5DEC9] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setStockFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      stockFilter === 'all'
                        ? 'bg-[#143628] text-[#FAF8F4]'
                        : 'text-[#5C665F] hover:text-[#143628]'
                    }`}
                  >
                    Все ({inventoryCounts.all})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockFilter('low')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      stockFilter === 'low'
                        ? 'bg-[#143628] text-[#FAF8F4]'
                        : 'text-[#5C665F] hover:text-[#143628]'
                    }`}
                  >
                    Мало ({inventoryCounts.low})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockFilter('out')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      stockFilter === 'out'
                        ? 'bg-[#143628] text-[#FAF8F4]'
                        : 'text-[#5C665F] hover:text-[#143628]'
                    }`}
                  >
                    Закончились ({inventoryCounts.out})
                  </button>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#F6F1E7] z-10 border-b border-[#E5DEC9]">
                  <tr className="text-[11px] font-semibold text-[#5C665F]">
                    <th className="py-2.5 px-4">Товар</th>
                    <th className="py-2.5 px-3">Категория</th>
                    <th className="py-2.5 px-3 text-right">Цена</th>
                    <th className="py-2.5 px-3 text-right">Продано всего</th>
                    <th className="py-2.5 px-3">Статус</th>
                    <th className="py-2.5 px-4 text-right">Остаток и пополнение</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0E9D8] text-xs">
                  {filteredInventory.map((product) => {
                    const currentStock = product.stockQuantity ?? 0;
                    const soldTotal = product.soldCount ?? 0;
                    const draftValue = draftQuantities[product.id];
                    const hasDraft = draftValue !== undefined && Number(draftValue) !== currentStock;
                    const isSaving = savingProductId === product.id;

                    return (
                      <tr key={product.id} className="hover:bg-[#FAF8F4] transition-colors">
                        <td className="py-2.5 px-4">
                          <div className="flex items-center gap-2.5 min-w-[200px]">
                            <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#F3EDE2] border border-[#E5DEC9] shrink-0">
                              <ProductArtwork product={product} variant="thumb" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-[#1C241E] truncate max-w-[240px]">
                                {product.name}
                              </div>
                              <div className="text-[11px] text-[#6B746E]">
                                {product.weight} · {product.origin}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-[#5C665F] whitespace-nowrap">
                          {CATEGORY_LABEL_MAP.get(product.category) ?? product.category}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-[#1C241E] tabular-nums whitespace-nowrap">
                          {formatPrice(product.price)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-[#143628] tabular-nums whitespace-nowrap">
                          {soldTotal} шт.
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {!product.inStock || currentStock <= 0 ? (
                            <span className="font-semibold text-rose-700">
                              Нет в наличии
                            </span>
                          ) : currentStock <= 5 ? (
                            <span className="font-semibold text-[#B45309]">
                              Мало на складе
                            </span>
                          ) : (
                            <span className="font-semibold text-[#143628]">
                              В наличии
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={10000}
                              value={draftValue ?? String(currentStock)}
                              onChange={(e) =>
                                setDraftQuantities((prev) => ({
                                  ...prev,
                                  [product.id]: e.target.value,
                                }))
                              }
                              aria-label={`Остаток для ${product.name}`}
                              className="w-20 h-8 px-2 rounded-lg border border-[#E5DEC9] bg-white text-right font-semibold text-[#1C241E] tabular-nums focus:outline-none focus:border-[#143628]"
                            />

                            {hasDraft && (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() =>
                                  handleSaveStock(product, Number(draftValue))
                                }
                                title="Сохранить новый остаток"
                                className="h-8 px-2.5 rounded-lg bg-[#143628] hover:bg-[#1D4D39] text-[#FAF8F4] text-xs font-semibold inline-flex items-center gap-1 transition disabled:opacity-50 whitespace-nowrap"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>OK</span>
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                handleSaveStock(product, currentStock + 10)
                              }
                              title="Пополнить склад на 10 штук"
                              className="h-8 px-2.5 rounded-lg bg-[#F3EDE2] hover:bg-[#EAE1D0] border border-[#E5DEC9] text-[#143628] text-xs font-semibold inline-flex items-center gap-1 transition disabled:opacity-50 whitespace-nowrap"
                            >
                              <Plus className="w-3 h-3" />
                              <span>10</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};
