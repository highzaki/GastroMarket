import React, { useState } from 'react';
import { X, Printer, CheckCircle, FileText, QrCode, HardDrive, ExternalLink, Loader2 } from 'lucide-react';
import { Order } from '../types';
import { useCurrency } from '../context/CurrencyContext';
import { useGoogleDrive } from '../context/GoogleDriveContext';

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  isOpen,
  onClose,
  order,
}) => {
  const { formatPrice } = useCurrency();
  const { saveReceipt, lastSavedFile } = useGoogleDrive();
  const [isSavingToDrive, setIsSavingToDrive] = useState(false);
  const [driveSavedLink, setDriveSavedLink] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSaveToDrive = async () => {
    setIsSavingToDrive(true);
    setDriveError(null);
    try {
      const file = await saveReceipt(order);
      setDriveSavedLink(file.webViewLink || null);
    } catch (err: any) {
      console.error(err);
      setDriveError(err?.message || 'Не удалось сохранить чек в Google Диск');
    } finally {
      setIsSavingToDrive(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold uppercase tracking-wider">Электронный кассовый чек</span>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg text-slate-400 hover:text-white flex items-center justify-center transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Paper receipt body */}
        <div className="p-6 overflow-y-auto bg-amber-50/20 font-mono text-xs text-slate-800 space-y-4">
          <div className="text-center pb-3 border-b border-dashed border-slate-300">
            <div className="font-bold text-sm tracking-widest uppercase">ТОО «ГАСТРОМАРКЕТ АТЫРАУ»</div>
            <div className="text-[11px] text-slate-500 mt-0.5">БИН 190840023714 • г. Атырау</div>
            <div className="text-[11px] text-slate-500">ОФД РК • Кассовый чек № {order.orderNumber}</div>
            <div className="text-[10px] text-slate-400 mt-1">
              {new Date(order.createdAt).toLocaleString('ru-RU')}
            </div>
          </div>

          {/* Items */}
          <div className="space-y-2 pb-3 border-b border-dashed border-slate-300">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex justify-between items-start text-[11px]">
                <div className="flex-1 pr-2">
                  <div className="font-medium text-slate-900">{item.product.name}</div>
                  <div className="text-slate-500 text-[10px]">
                    {item.quantity} шт × {formatPrice(item.product.price)} (НДС 20%)
                  </div>
                </div>
                <div className="font-bold whitespace-nowrap">
                  {formatPrice(item.product.price * item.quantity)}
                </div>
              </div>
            ))}

            <div className="flex justify-between items-center text-[11px] text-slate-600 pt-1">
              <span>Доставка курьером:</span>
              <span className="font-bold">
                {order.deliveryFee === 0 ? formatPrice(0) : formatPrice(order.deliveryFee)}
              </span>
            </div>

            {order.discount > 0 && (
              <div className="flex justify-between items-center text-[11px] text-emerald-700">
                <span>Скидка по промокоду:</span>
                <span className="font-bold">-{formatPrice(order.discount)}</span>
              </div>
            )}
          </div>

          {/* Totals */}
          <div className="space-y-1.5 pb-3 border-b border-dashed border-slate-300">
            <div className="flex justify-between text-sm font-bold text-slate-900">
              <span>ИТОГ:</span>
              <span>{formatPrice(order.total)}</span>
            </div>
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>В том числе НДС 20%:</span>
              <span>{formatPrice(Math.round(order.total * 0.2))}</span>
            </div>
            <div className="flex justify-between text-[11px] text-slate-600 pt-1">
              <span>Оплата безналичными:</span>
              <span className="font-semibold">{formatPrice(order.total)}</span>
            </div>
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>Карта:</span>
              <span>
                {order.paymentMethod.cardType.toUpperCase()} •••• {order.paymentMethod.cardLast4}
              </span>
            </div>
          </div>

          {/* Fiscal attributes and QR code */}
          <div className="text-center pt-2 space-y-2">
            <div className="inline-block p-2 bg-white rounded-xl border border-slate-200 shadow-2xs">
              {/* Scalable Vector QR Code visual */}
              <div className="w-28 h-28 bg-slate-900 p-2 rounded flex flex-col justify-between items-center">
                <div className="flex justify-between w-full">
                  <div className="w-6 h-6 border-4 border-white bg-slate-900" />
                  <div className="w-6 h-6 border-4 border-white bg-slate-900" />
                </div>
                <div className="w-12 h-6 flex flex-wrap gap-1 items-center justify-center">
                  <div className="w-2 h-2 bg-white" />
                  <div className="w-2 h-2 bg-white" />
                  <div className="w-2 h-2 bg-white" />
                </div>
                <div className="flex justify-between w-full">
                  <div className="w-6 h-6 border-4 border-white bg-slate-900" />
                  <div className="w-4 h-4 bg-white" />
                </div>
              </div>
            </div>
            <div className="text-[10px] text-slate-500 space-y-0.5">
              <div>ФН: 9960440301928472</div>
              <div>ФД: 004812 • ФП: 3829104821</div>
              <div className="text-emerald-700 font-semibold mt-1">Чек зарегистрирован в ОФД РК (Атырау)</div>
            </div>
          </div>

          {/* Google Drive Status Notification inside receipt */}
          {driveSavedLink && (
            <div className="p-2.5 bg-emerald-100 text-emerald-900 rounded-xl text-[11px] flex items-center justify-between font-sans">
              <div className="flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className="font-semibold">Чек сохранен на Google Диск!</span>
              </div>
              <a
                href={driveSavedLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-800 font-bold underline flex items-center gap-0.5 hover:text-emerald-950"
              >
                <span>Открыть</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {driveError && (
            <div className="p-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-[11px] font-sans">
              {driveError}
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="p-4 bg-white border-t border-slate-100 space-y-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSaveToDrive}
              disabled={isSavingToDrive}
              className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-50"
            >
              {isSavingToDrive ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  <span>Сохранение...</span>
                </>
              ) : (
                <>
                  <HardDrive className="w-4 h-4 text-emerald-600" />
                  <span>В Google Диск</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
            >
              <Printer className="w-4 h-4" />
              <span>Печать</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 rounded-xl text-slate-500 text-xs font-medium hover:bg-slate-100 transition"
          >
            Закрыть
          </button>
        </div>
      </div>
    </div>
  );
};
