import React, { createContext, useContext, useState, useEffect } from 'react';

export type Currency = 'RUB' | 'KZT' | 'USD';

export interface CurrencyConfig {
  code: Currency;
  label: string;
  symbol: string;
  rate: number; // multiplier from base currency (RUB)
  decimals: number;
  flag: string;
}

export const CURRENCIES: Record<Currency, CurrencyConfig> = {
  KZT: {
    code: 'KZT',
    label: 'Тенге',
    symbol: '₸',
    rate: 5.3,
    decimals: 0,
    flag: '🇰🇿',
  },
  USD: {
    code: 'USD',
    label: 'Доллары',
    symbol: '$',
    rate: 0.0108,
    decimals: 2,
    flag: '🇺🇸',
  },
  RUB: {
    code: 'RUB',
    label: 'Рубли',
    symbol: '₽',
    rate: 1,
    decimals: 0,
    flag: '🇷🇺',
  },
};

interface CurrencyContextType {
  currency: Currency;
  setCurrency: (curr: Currency) => void;
  formatPrice: (priceInRub: number) => string;
  convertPrice: (priceInRub: number) => number;
  currencyConfig: CurrencyConfig;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export const CurrencyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currency, setCurrencyState] = useState<Currency>(() => {
    try {
      const saved = localStorage.getItem('gm_currency') as Currency;
      if (saved && CURRENCIES[saved]) return saved;
    } catch {
      // ignore
    }
    return 'KZT'; // Default to KZT or RUB (user specifically asked: "Сделай мне кнопку для изменений цены на тенге и доллары")
  });

  const setCurrency = (curr: Currency) => {
    setCurrencyState(curr);
    try {
      localStorage.setItem('gm_currency', curr);
    } catch {
      // ignore
    }
  };

  const currencyConfig = CURRENCIES[currency];

  const convertPrice = (priceInRub: number): number => {
    return priceInRub * currencyConfig.rate;
  };

  const formatPrice = (priceInRub: number): string => {
    const converted = convertPrice(priceInRub);
    if (currency === 'USD') {
      return `$${converted.toFixed(2)}`;
    }
    if (currency === 'KZT') {
      const rounded = Math.round(converted);
      return `${new Intl.NumberFormat('ru-RU').format(rounded)} ₸`;
    }
    // Default RUB
    return `${new Intl.NumberFormat('ru-RU').format(Math.round(converted))} ₽`;
  };

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        setCurrency,
        formatPrice,
        convertPrice,
        currencyConfig,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = (): CurrencyContextType => {
  const context = useContext(CurrencyContext);
  if (!context) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
};
