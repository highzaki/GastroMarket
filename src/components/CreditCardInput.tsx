import React, { useState } from 'react';
import { ShieldCheck, Lock, CreditCard as CardIcon, Eye, EyeOff, Sparkles } from 'lucide-react';
import { detectCardType, formatCardNumber, formatExpiry, validateLuhn } from '../utils/formatters';

interface CreditCardInputProps {
  cardNumber: string;
  setCardNumber: (val: string) => void;
  cardHolder: string;
  setCardHolder: (val: string) => void;
  expiry: string;
  setExpiry: (val: string) => void;
  cvv: string;
  setCvv: (val: string) => void;
  saveCard: boolean;
  setSaveCard: (val: boolean) => void;
}

export const CreditCardInput: React.FC<CreditCardInputProps> = ({
  cardNumber,
  setCardNumber,
  cardHolder,
  setCardHolder,
  expiry,
  setExpiry,
  cvv,
  setCvv,
  saveCard,
  setSaveCard,
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [showCvv, setShowCvv] = useState(false);

  const cardType = detectCardType(cardNumber);

  // Quick fill demo card for effortless testing
  const handleQuickFill = () => {
    setCardNumber('2200 4812 7934 9182');
    setCardHolder('ALEXANDRA IVANOVA');
    setExpiry('11/28');
    setCvv('742');
  };

  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCardNumber(e.target.value);
    setCardNumber(formatted);
  };

  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatExpiry(e.target.value);
    setExpiry(formatted);
  };

  const handleCvvChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
    setCvv(digits);
  };

  return (
    <div className="space-y-4">
      {/* Visual Interactive Credit Card */}
      <div className="relative w-full max-w-sm mx-auto h-48 rounded-2xl p-5 text-white shadow-xl transition-all duration-300 overflow-hidden bg-gradient-to-tr from-slate-900 via-slate-800 to-emerald-950 border border-emerald-500/30">
        {/* Holographic light reflection */}
        <div className="absolute -right-16 -top-16 w-48 h-48 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 w-48 h-48 bg-teal-500/10 rounded-full blur-2xl pointer-events-none" />

        {!isFlipped ? (
          /* Card Front */
          <div className="flex flex-col justify-between h-full relative z-10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {/* Chip */}
                <div className="w-10 h-7 bg-amber-200/90 rounded-md border border-amber-300 shadow-inner flex items-center justify-center p-0.5">
                  <div className="w-full h-full border border-amber-500/50 rounded-xs grid grid-cols-2 gap-0.5 opacity-60">
                    <div className="border-r border-amber-600/40" />
                    <div className="border-l border-amber-600/40" />
                  </div>
                </div>
                {/* Contactless waves */}
                <svg className="w-5 h-5 text-slate-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M8.5 16.5a5 5 0 0 1 0-7" strokeLinecap="round" />
                  <path d="M12 19a8.5 8.5 0 0 0 0-14" strokeLinecap="round" />
                  <path d="M15.5 21.5a12 12 0 0 0 0-19" strokeLinecap="round" />
                </svg>
              </div>

              {/* Card Network Logo Badge */}
              <div className="h-6 flex items-center font-bold tracking-wider text-sm px-2.5 py-1 rounded bg-slate-800/80 border border-slate-700">
                {cardType === 'mir' && <span className="text-emerald-400 font-extrabold">МИР</span>}
                {cardType === 'visa' && <span className="text-sky-400 font-extrabold italic">VISA</span>}
                {cardType === 'mastercard' && (
                  <div className="flex items-center -space-x-1.5">
                    <div className="w-3.5 h-3.5 rounded-full bg-red-500/90" />
                    <div className="w-3.5 h-3.5 rounded-full bg-amber-400/90" />
                  </div>
                )}
                {cardType === 'other' && <span className="text-slate-300 text-xs font-mono">CARD</span>}
              </div>
            </div>

            {/* Card Number display */}
            <div className="my-1">
              <div className="text-xs text-slate-400 font-mono tracking-widest uppercase mb-1">Номер карты</div>
              <div className="font-mono text-lg tracking-[0.2em] font-medium text-slate-100 truncate">
                {cardNumber || '•••• •••• •••• ••••'}
              </div>
            </div>

            <div className="flex items-end justify-between text-xs pt-1 border-t border-slate-700/60">
              <div>
                <span className="text-[10px] text-slate-400 block tracking-wider uppercase">Владелец</span>
                <span className="font-mono font-medium tracking-wider uppercase text-slate-200">
                  {cardHolder || 'CARDHOLDER NAME'}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block tracking-wider uppercase">Срок</span>
                <span className="font-mono font-medium text-slate-200">
                  {expiry || 'MM/YY'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Card Back */
          <div className="flex flex-col justify-between h-full relative z-10">
            <div className="w-full h-8 bg-slate-950 -mx-5 mt-2" />
            <div className="bg-slate-200 text-slate-900 rounded p-1 text-right font-mono text-xs pr-3">
              CVV: {showCvv ? cvv || '•••' : '•••'}
            </div>
            <div className="text-[10px] text-slate-400 text-center">
              Безопасный эквайринг с протоколом 3D-Secure
            </div>
          </div>
        )}
      </div>

      {/* Quick Fill Demo Helper Button */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleQuickFill}
          className="text-xs text-emerald-600 hover:text-emerald-700 font-medium flex items-center gap-1.5 transition"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Заполнить тестовой картой МИР
        </button>
      </div>

      {/* Form Fields */}
      <div className="space-y-3">
        {/* Card Number */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Номер банковской карты
          </label>
          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              placeholder="0000 0000 0000 0000"
              value={cardNumber}
              onChange={handleCardNumberChange}
              maxLength={19}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 font-mono text-sm bg-white"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
              <CardIcon className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Cardholder Name */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Имя и фамилия владельца (как на карте)
          </label>
          <input
            type="text"
            placeholder="IVAN IVANOV"
            value={cardHolder}
            onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 text-sm uppercase bg-white"
          />
        </div>

        {/* Expiry & CVV */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Срок действия
            </label>
            <input
              type="text"
              placeholder="ММ/ГГ"
              value={expiry}
              onChange={handleExpiryChange}
              maxLength={5}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 font-mono text-sm bg-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                Код CVV / CVC
              </label>
              <button
                type="button"
                onClick={() => setIsFlipped(!isFlipped)}
                className="text-[11px] text-emerald-600 hover:underline"
              >
                {isFlipped ? 'Перед' : 'Где код?'}
              </button>
            </div>
            <div className="relative">
              <input
                type={showCvv ? 'text' : 'password'}
                inputMode="numeric"
                placeholder="•••"
                value={cvv}
                onChange={handleCvvChange}
                maxLength={3}
                onFocus={() => setIsFlipped(true)}
                onBlur={() => setIsFlipped(false)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 font-mono text-sm bg-white"
              />
              <button
                type="button"
                onClick={() => setShowCvv(!showCvv)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showCvv ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Save Card Checkbox */}
        <label className="flex items-center gap-2.5 cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={saveCard}
            onChange={(e) => setSaveCard(e.target.checked)}
            className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
          />
          <span className="text-xs text-slate-600 select-none">
            Сохранить карту для быстрых покупок в 1 клик
          </span>
        </label>
      </div>

      {/* Security Trust Badges */}
      <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>PCI DSS Level 1</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-slate-400" />
          <span>SSL 256-бит шифрование</span>
        </div>
        <div className="font-semibold text-slate-600">3D-Secure 2.0</div>
      </div>
    </div>
  );
};
