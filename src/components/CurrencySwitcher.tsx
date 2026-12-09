import React, { useState, useRef, useEffect } from 'react';
import { useCurrency, Currency, CURRENCIES } from '../context/CurrencyContext';
import { ChevronDown, Check, Coins } from 'lucide-react';

interface CurrencySwitcherProps {
  variant?: 'segmented' | 'dropdown' | 'compact';
  className?: string;
}

export const CurrencySwitcher: React.FC<CurrencySwitcherProps> = ({
  variant = 'segmented',
  className = '',
}) => {
  const { currency, setCurrency, currencyConfig } = useCurrency();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currenciesList: Currency[] = ['KZT', 'USD', 'RUB'];

  if (variant === 'segmented') {
    return (
      <div
        className={`inline-flex items-center bg-[#F3EDE2] p-0.5 rounded-xl border border-[#E5DEC9] ${className}`}
        role="group"
        aria-label="Выбор валюты"
      >
        {currenciesList.map((code) => {
          const item = CURRENCIES[code];
          const isSelected = currency === code;

          return (
            <button
              key={code}
              type="button"
              onClick={() => setCurrency(code)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all duration-150 flex items-center gap-1.5 ${
                isSelected
                  ? 'bg-white text-[#143628] border border-[#DDD4C1]'
                  : 'text-[#5C665F] hover:text-[#143628] hover:bg-white/60'
              }`}
            >
              <span>{item.flag}</span>
              <span className="tabular-nums">{item.symbol}</span>
              <span className="hidden sm:inline font-medium text-[11px] text-[#6B746E]">
                {item.code}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  // Dropdown variant
  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-2.5 h-10 rounded-xl bg-[#F3EDE2] hover:bg-[#EAE1D2] text-[#1C241E] text-xs font-semibold transition border border-[#E5DEC9]"
        title="Сменить валюту (Тенге, Доллары, Рубли)"
      >
        <span>{currencyConfig.flag}</span>
        <span className="tabular-nums">{currencyConfig.symbol}</span>
        <span className="text-[11px] text-[#5C665F] font-medium">{currencyConfig.code}</span>
        <ChevronDown className="w-3.5 h-3.5 text-[#6B746E] ml-0.5" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-2xl shadow-xl border border-[#E5DEC9] py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-3 py-1 text-[11px] font-semibold text-[#6B746E]">
            Валюта цен
          </div>
          {currenciesList.map((code) => {
            const item = CURRENCIES[code];
            const isSelected = currency === code;

            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setCurrency(code);
                  setIsOpen(false);
                }}
                className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between transition ${
                  isSelected ? 'bg-[#F3EDE2] text-[#143628] font-bold' : 'text-[#2C3630] hover:bg-[#FAF8F4]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm">{item.flag}</span>
                  <div>
                    <div className="font-semibold">{item.label}</div>
                    <div className="text-[10px] text-[#6B746E]">{item.code} ({item.symbol})</div>
                  </div>
                </div>
                {isSelected && <Check className="w-4 h-4 text-[#143628]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
