import React, { useState, useEffect } from 'react';
import { ShieldCheck, Lock, Smartphone, CheckCircle2, ArrowRight, RefreshCw } from 'lucide-react';
import { useCurrency } from '../context/CurrencyContext';

interface ThreeDSecureModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  amount: number;
  cardLast4: string;
  cardType: string;
  phone: string;
}

export const ThreeDSecureModal: React.FC<ThreeDSecureModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  amount,
  cardLast4,
  cardType,
  phone,
}) => {
  const { formatPrice } = useCurrency();
  const [code, setCode] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [countdown, setCountdown] = useState(45);
  const [error, setError] = useState<string | null>(null);

  const mockCode = '7492';

  useEffect(() => {
    if (!isOpen) return;
    setCode('');
    setIsProcessing(false);
    setError(null);
    setCountdown(45);

    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!code || code.length < 4) {
      setError('Введите 4-значный проверочный код из SMS');
      return;
    }

    setIsProcessing(true);
    setError(null);

    // Simulate bank authorization response
    setTimeout(() => {
      setIsProcessing(false);
      onSuccess();
    }, 1200);
  };

  const handleAutoFill = () => {
    setCode(mockCode);
    setError(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden">
        {/* Bank Header Bar */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xs">
              3DS
            </div>
            <div>
              <div className="text-sm font-semibold tracking-wide">Банк-эквайер</div>
              <div className="text-[11px] text-slate-400">Протокол MirAccept / 3D-Secure 2.0</div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-950/80 px-2.5 py-1 rounded-full border border-emerald-800">
            <Lock className="w-3 h-3" />
            <span>Защищено</span>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6">
          <div className="text-center mb-5">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center mb-3">
              <Smartphone className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Подтверждение оплаты</h3>
            <p className="text-xs text-slate-500 mt-1">
              Код подтверждения отправлен на номер{' '}
              <span className="font-semibold text-slate-700">{phone || '+7 (•••) •••-••-90'}</span>
            </p>
          </div>

          {/* Payment summary box */}
          <div className="bg-slate-50 rounded-xl p-3.5 mb-5 border border-slate-200/80 space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Магазин:</span>
              <span className="font-medium text-slate-900">ГастроМаркет Онлайн</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Карта:</span>
              <span className="font-mono text-slate-900">
                {cardType.toUpperCase()} •••• {cardLast4 || '4242'}
              </span>
            </div>
            <div className="flex justify-between text-slate-600 pt-1 border-t border-slate-200 font-medium">
              <span className="text-slate-800 font-semibold">Сумма к списанию:</span>
              <span className="text-emerald-700 font-bold text-sm">{formatPrice(amount)}</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Одноразовый SMS-код
                </label>
                {/* Instant code preview helper for demo testing */}
                <button
                  type="button"
                  onClick={handleAutoFill}
                  className="text-[11px] text-emerald-600 hover:text-emerald-700 font-semibold underline"
                >
                  Вставить код: {mockCode}
                </button>
              </div>

              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="••••"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, ''));
                    setError(null);
                  }}
                  autoFocus
                  className="w-full text-center tracking-[0.5em] text-2xl font-mono py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 bg-white"
                />
              </div>

              {error && <p className="text-xs text-rose-500 mt-1.5">{error}</p>}
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>
                {countdown > 0 ? (
                  `Запросить повторно через ${countdown} сек`
                ) : (
                  <button
                    type="button"
                    onClick={() => setCountdown(45)}
                    className="text-emerald-600 font-medium hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Отправить код снова
                  </button>
                )}
              </span>
            </div>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isProcessing}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-50 transition"
              >
                Отмена
              </button>
              <button
                type="submit"
                disabled={isProcessing}
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition disabled:opacity-70"
              >
                {isProcessing ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Проверка...</span>
                  </>
                ) : (
                  <>
                    <span>Оплатить {formatPrice(amount)}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Footer info */}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>Платеж защищён сквозным шифрованием 3D-Secure 2.0</span>
        </div>
      </div>
    </div>
  );
};
