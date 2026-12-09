import React from 'react';
import {
  ShoppingBag,
  Search,
  Bike,
  X,
  HardDrive,
  User as UserIcon,
  LogOut,
  BarChart3,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { useCurrency } from '../context/CurrencyContext';
import { useGoogleDrive } from '../context/GoogleDriveContext';
import { CurrencySwitcher } from './CurrencySwitcher';

interface HeaderProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  cartItemCount: number;
  cartTotal: number;
  onOpenCart: () => void;
  onOpenDrive: () => void;
  activeOrdersCount: number;
  currentView: 'catalog' | 'tracking' | 'analytics';
  onNavigateToTracking: () => void;
  onNavigateToCatalog: () => void;
  onNavigateToAnalytics: () => void;
  deliveryAddress: string;
  authUser: User | null;
  onSignInAccount: () => void;
  onSignOutAccount: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  setSearchQuery,
  cartItemCount,
  cartTotal,
  onOpenCart,
  onOpenDrive,
  activeOrdersCount,
  currentView,
  onNavigateToTracking,
  onNavigateToCatalog,
  onNavigateToAnalytics,
  authUser,
  onSignInAccount,
  onSignOutAccount,
}) => {
  const { formatPrice } = useCurrency();
  const { user, isAuthenticated } = useGoogleDrive();

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F4]/95 backdrop-blur-md border-b border-[#E5DEC9]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3 md:gap-5">
        {/* Zone 1: Clean Brand Wordmark */}
        <button
          type="button"
          onClick={onNavigateToCatalog}
          className="text-left cursor-pointer shrink-0 select-none group whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#143628] rounded-lg"
        >
          <span className="font-serif text-xl sm:text-2xl font-semibold tracking-tight text-[#143628]">
            Гастро<span className="italic text-[#D97706]">Маркет</span>
          </span>
        </button>

        {/* Zone 2: Live Search Bar */}
        <div className="flex-1 max-w-md relative">
          <Search className="w-4 h-4 text-[#6B746E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Найти авокадо, сыр, выпечку..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-10 pl-9 pr-8 rounded-xl bg-[#F3EDE2]/90 hover:bg-[#F3EDE2] focus:bg-white border border-[#E5DEC9]/80 focus:border-[#143628] text-xs sm:text-sm text-[#1C241E] placeholder:text-[#7A837C] transition outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Очистить поиск"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B746E] hover:text-[#143628] p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Zone 3: Actions & Navigation */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="md:hidden">
            <CurrencySwitcher variant="dropdown" />
          </div>

          {/* Account Sign-In / Profile */}
          {authUser ? (
            <button
              type="button"
              onClick={onSignOutAccount}
              className="h-10 px-2.5 sm:px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C241E] border border-[#E5DEC9] transition whitespace-nowrap shrink-0"
              title={`Аккаунт: ${authUser.displayName || authUser.email || 'Профиль'}. Нажмите, чтобы выйти`}
            >
              {authUser.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName || 'Профиль'}
                  className="w-4 h-4 rounded-full"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserIcon className="w-4 h-4 text-[#143628]" />
              )}
              <span className="hidden lg:inline max-w-[100px] truncate">
                {authUser.displayName?.split(' ')[0] || 'Профиль'}
              </span>
              <LogOut className="w-3.5 h-3.5 text-[#6B746E] hidden sm:inline" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInAccount}
              className="h-10 px-2.5 sm:px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C241E] border border-[#E5DEC9] transition whitespace-nowrap shrink-0"
              title="Войти через Google для сохранения корзины и заказов"
            >
              <UserIcon className="w-4 h-4 text-[#143628]" />
              <span className="hidden sm:inline">Войти</span>
            </button>
          )}

          {/* Google Drive Button */}
          <button
            type="button"
            onClick={onOpenDrive}
            className={`h-10 px-2.5 sm:px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
              isAuthenticated
                ? 'bg-[#E9F0EC] hover:bg-[#DCE7E0] text-[#143628] border-[#BBD0C4]'
                : 'bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C241E] border-[#E5DEC9]'
            }`}
            title="Синхронизация с Google Диском"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Google'}
                className="w-4 h-4 rounded-full"
                referrerPolicy="no-referrer"
              />
            ) : (
              <HardDrive className="w-4 h-4 text-[#143628]" />
            )}
            <span className="hidden xl:inline">Google Диск</span>
          </button>

          {/* Owner Weekly Analytics Button */}
          <button
            type="button"
            onClick={onNavigateToAnalytics}
            className={`h-10 px-2.5 sm:px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
              currentView === 'analytics'
                ? 'bg-[#143628] text-[#FAF8F4] border-[#143628]'
                : 'bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C241E] border-[#E5DEC9]'
            }`}
            title="Статистика продаж по неделям и управление складом"
          >
            <BarChart3
              className={`w-4 h-4 ${
                currentView === 'analytics' ? 'text-[#E59220]' : 'text-[#143628]'
              }`}
            />
            <span className="hidden sm:inline">Аналитика</span>
          </button>

          {/* Tracking Button */}
          <button
            type="button"
            onClick={onNavigateToTracking}
            className={`h-10 px-2.5 sm:px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition whitespace-nowrap shrink-0 ${
              currentView === 'tracking'
                ? 'bg-[#143628] text-[#FAF8F4] border-[#143628]'
                : 'bg-white hover:bg-[#F3EDE2] text-[#143628] border-[#DDD4C1]'
            }`}
          >
            <Bike
              className={`w-4 h-4 ${
                currentView === 'tracking' ? 'text-[#E59220]' : 'text-[#143628]'
              }`}
            />
            <span className="hidden sm:inline">Доставка</span>
            {activeOrdersCount > 0 && (
              <span
                className={`text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                  currentView === 'tracking'
                    ? 'bg-[#E59220] text-white'
                    : 'bg-[#F3EDE2] text-[#143628]'
                }`}
              >
                {activeOrdersCount}
              </span>
            )}
          </button>

          {/* Cart Primary Button */}
          <button
            type="button"
            onClick={onOpenCart}
            className="h-10 px-3 sm:px-4 rounded-xl bg-[#143628] hover:bg-[#1D4D39] active:scale-[0.98] text-[#FAF8F4] font-semibold text-xs sm:text-sm flex items-center gap-2 transition whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-4 h-4 text-[#E59220]" />
            <span className="hidden md:inline tabular-nums">
              {cartTotal > 0 ? formatPrice(cartTotal) : 'Корзина'}
            </span>
            {cartItemCount > 0 && (
              <span className="bg-[#D97706] text-white font-bold text-[11px] px-1.5 py-0.5 rounded-md min-w-5 text-center tabular-nums">
                {cartItemCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
