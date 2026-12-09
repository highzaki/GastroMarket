import { Currency } from '../context/CurrencyContext';

export const formatPrice = (price: number, currency: Currency = 'KZT'): string => {
  if (currency === 'USD') {
    return `$${(price * 0.0108).toFixed(2)}`;
  }
  if (currency === 'KZT') {
    return `${new Intl.NumberFormat('ru-RU').format(Math.round(price * 5.3))} ₸`;
  }
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(price);
};

export const detectCardType = (number: string): 'mir' | 'visa' | 'mastercard' | 'other' => {
  const cleaned = number.replace(/\D/g, '');
  if (/^220[0-4]/.test(cleaned) || /^22/.test(cleaned)) {
    return 'mir';
  }
  if (/^4/.test(cleaned)) {
    return 'visa';
  }
  if (/^5[1-5]/.test(cleaned) || /^2[2-7]/.test(cleaned)) {
    return 'mastercard';
  }
  return 'other';
};

export const formatCardNumber = (value: string): string => {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  const parts = [];
  for (let i = 0; i < digits.length; i += 4) {
    parts.push(digits.substring(i, i + 4));
  }
  return parts.join(' ');
};

export const formatExpiry = (value: string): string => {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 2) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
};

export const validateLuhn = (number: string): boolean => {
  const cleaned = number.replace(/\D/g, '');
  if (cleaned.length < 13) return false;
  let sum = 0;
  let shouldDouble = false;
  for (let i = cleaned.length - 1; i >= 0; i--) {
    let digit = parseInt(cleaned.charAt(i), 10);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
};
